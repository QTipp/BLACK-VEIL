// Turns simulation state into poses. No game rules here: it only reads public fields.
import { clamp, lerp, damp, smooth, wrapPi, v3, quat, m4, TAU, PI } from '../core/math.js'; import { Rig, Pose, B, UPPER, ARM_L, ARM_R } from '../anim/skeleton.js'; import * as HU from '../anim/human.js'; import { Character } from '../engine/character.js';
const HEADM = ['neck', 'head'].map(n => B[n]); const ARMS = [...ARM_L, ...ARM_R, B.fing2L, B.fing2R, B.idxL, B.idx2L, B.idxR, B.idx2R, B.thumb2L, B.thumb2R].filter(i => i !== undefined);
export class Actor {
  constructor(model, head) { this.ch = new Character(model); if (head) this.ch.wear(head); this.rig = new Rig(model.sk); this.aux = new Rig(model.sk); this.from = new Pose(); this.k = 1; this.dur = .2; this.key = ''; this.t = 0; }
  casters() { return this.ch.head ? [this.ch, this.ch.head] : [this.ch]; }
  // crossfades from whatever was on screen when the key changes
  pose(key, dt, dur, build) { const p = this.ch.pose; if (key !== this.key) { this.from.copy(p); this.k = this.key ? 0 : 1; this.dur = dur; this.key = key; } build(this.rig); this.k = Math.min(1, this.k + dt / Math.max(.001, this.dur)); p.copy(this.rig.p); if (this.k < 1) p.mix(this.from, 1 - smooth(0, 1, this.k)); }
  place(p, yaw, q = null) { const r = this.ch.root; r.p = p; r.yaw = yaw; r.q = q; this.ch.update(); }
}
// ------------------------------------------------------------------------------------------------ Ward
export class WardActor extends Actor {
  constructor(kit) { super(kit.models.ward); this.look = 0; this.visT = 0; this.nv = false; this.gun = null; this.hidden = false; this.y = null; }
  update(sim, dt, t, camYaw) {
    const P = sim.player, ch = this.ch; this.t += dt; if (P.nv !== this.nv) { this.nv = P.nv; this.visT = .62; } this.visT = Math.max(0, this.visT - dt); const rel = clamp(wrapPi(camYaw - P.yaw), -1.05, 1.05); this.look = damp(this.look, P.state === 'move' && !P.aim ? rel * (Math.abs(rel) > 1.0 ? .2 : .55) : 0, 5, dt); const look = this.look, c = P.c, sp = P.speed; const A = P.act, k = A && A.dur ? clamp(P.t / A.dur) : 0; let off = 0;
    const loco = (r, arms = true) => HU.locomote(r, { phase: P.phase, v: sp, stride: P.stride || 1, k: smooth(.02, .55, sp), crouch: c, run: smooth(2.5, 3.3, sp), dir: P.dir, t, look, arms });
    const still = sp < .14; const base = r => still ? (c > .5 ? HU.idleCrouch(r, { t, look }) : HU.idleStand(r, { t, look })) : loco(r);
    this.gun = null; switch (P.state) {
      case 'move': case 'throw': {
        if (P.aimK > .04 || P.state === 'throw') { this.pose('aim', dt, .18, r => { if (still && c > .5) { HU.locomote(r, { phase: .1, v: 0, stride: 1, k: 0, crouch: 1, run: 0, t, look: 0, arms: false }); } else if (still) HU.idleStand(r, { t }); else loco(r, false); if (still && c > .5 || !still) { HU.armDown(r, 'L', -.4 * c, .2, .5 + .4 * c); HU.armDown(r, 'R', -.4 * c, .2, .5 + .4 * c); } const a = this.aux; a.p.copy(r.p); if (P.state === 'throw') HU.throwArm(a, k); else if (P.tool === 'lure') { a.fk(); const S = a.wp[B.clavR]; a.ik('armR', [S[0] - .20, S[1] - .02, S[2] + .02], [-.8, -.4, -.5], quat.mul(quat.axis(0, 1, 0, 1.2), quat.axis(0, 0, 1, -1.1))); a.set('fingR', 0, 0, .9); } else { HU.aimArms(a, { pitch: this.pitch || 0, recoil: P.recoil, reload: P.reload, up: 1, lift: .075 }); HU.headTo(a, -(this.pitch || 0) * .5 - .35 * c, .06); } const w = P.state === 'throw' ? 1 : smooth(0, 1, P.aimK); r.p.mixMask(a.p, w, ARMS); r.p.mixMask(a.p, w, HEADM); r.p.trig = a.p.trig * w; if (P.tool === 'pistol' && P.state !== 'throw' && P.aimK > .45) this.gun = a.gun; }); }
        else this.pose(still ? (c > .5 ? 'kneel' : 'stand') : 'loco', dt, still ? .30 : .16, base); break; }
      case 'cover': this.pose('cover', dt, .22, r => HU.cover(r, { t, crouch: c, side: P.wallSide || 1, peek: Math.abs(P.peek), phase: P.phase, k: smooth(.05, .5, sp) })); off = P.peek; break;
      case 'ladder': this.pose('climb', dt, .2, r => HU.climb(r, P.phase)); break;
      case 'vault': this.pose('vault', dt, .10, r => HU.vault(r, k)); break;
      case 'drag': this.pose('drag', dt, .3, r => HU.dragger(r, { phase: P.phase, k: smooth(.05, .5, sp) })); break;
      case 'carry': this.pose('carry', dt, .3, r => HU.carrier(r, { phase: P.phase, v: sp, stride: P.stride || 1.3, k: smooth(.05, .6, sp), t })); break;
      case 'takedown': this.pose('tk', dt, .14, r => HU.tkAttacker(r, k, 'stand')); break;
      case 'pickup': if (A.carry && k > .5) this.pose('lift', dt, .5, r => HU.carrier(r, { phase: 0, v: 0, stride: 1.3, k: 0, t })); else this.pose('stoop', dt, .3, r => HU.dragger(r, { phase: 0, k: 0 })); break;
      case 'drop': this.pose('stoop', dt, .2, r => HU.dragger(r, { phase: 0, k: 0 })); break;
      case 'hide': if (A.keep) this.pose('stoop', dt, .25, r => HU.dragger(r, { phase: t * .8 % 1, k: .35 })); else this.pose('enter', dt, .25, r => HU.locomote(r, { phase: k * .8 % 1, v: .8, stride: 1, k: .7, t, arms: true })); break;
      case 'inside': this.pose('inside', dt, .2, r => HU.idleStand(r, { t })); break;
      case 'interact': case 'use': { const i = A.i, y = i ? i.p[1] - P.p[1] : 1; if (i && i.id === 'terminal') this.pose('type', dt, .3, r => HU.typing(r, t)); else if (y < .7) this.pose('low', dt, .2, r => { HU.idleCrouch(r, { t }); const s = Math.sin(k * PI); HU.reach(r, 'R', [-.08, y + .05, .55], null, s); }); else if (y < 1.05) this.pose('mid', dt, .2, r => { HU.idleStand(r, { t }); HU.spineBend(r, .30 * Math.sin(k * PI), -.1); HU.reach(r, 'R', [-.14, y + .06, .46], null, Math.sin(k * PI)); }); else this.pose('wall', dt, .2, r => HU.useWall(r, clamp(Math.sin(clamp(k * 1.05) * PI) * 1.6))); break; }
      case 'extract': this.pose('extract', dt, .3, r => { HU.idleStand(r, { t, look: .25 }); HU.visorTouch(r, smooth(0, .2, k)); }); break;
      case 'feed': this.pose('feed', dt, .3, r => HU.idleCrouch(r, { t })); break;
      case 'dead': { const kk = clamp(P.t / .95); this.pose(kk < 1 ? 'fall' : 'lie', dt, .15, r => kk < 1 ? HU.fall(r, kk, { back: true }) : HU.lying(r, { side: 1 })); break; }
      default: this.pose('stand', dt, .25, base);
    }
    if (this.visT > 0 && ['move', 'cover'].includes(P.state) && !P.aim) { const w = Math.sin(clamp(1 - this.visT / .62) * PI); this.aux.p.copy(ch.pose); HU.visorTouch(this.aux, w); ch.pose.mixMask(this.aux.p, 1, ARM_R); }
    ch.hidden = this.hidden || P.state === 'inside'; const p = P.p.slice(); if (this.y === null || Math.abs(this.y - p[1]) > .5) this.y = p[1]; this.y = damp(this.y, p[1], 16, dt); p[1] = this.y; if (off && P.cover) { const s = [P.cover.t[0] * Math.sign(P.peek), P.cover.t[1] * Math.sign(P.peek)]; const w = Math.abs(P.peek) * .20; p[0] += s[0] * w; p[2] += s[1] * w; } this.place(p, P.yaw);
    const G = this.gun; if (G) { const rq = quat.axis(0, 1, 0, P.yaw); this.gunM = m4.trs(v3.add(p, quat.rot(rq, G.p)), quat.mul(rq, G.q)); this.gunP = v3.add(p, quat.rot(rq, G.p)); this.gunQ = quat.mul(rq, G.q); } else this.gunM = null;
  }
}
// ------------------------------------------------------------------------------------------------ guards
export class GuardActor extends Actor {
  constructor(kit, g) { const head = kit.models[(kit.guardHeads || ['guard_head', 'guard_head2'])[g.head ?? (g.i % 2)]]; super(kit.models.guard, head); this.g = g; this.seed = g.i * 1.7; this.t = g.i * 3.1; this.y = null; this.aimW = 0; this.torchW = 0; this.torch = null; this.gunM = null; this.dead = 0; }
  update(sim, dt, ward) {
    const g = this.g, ch = this.ch, P = sim.player; this.t += dt; const t = this.t; let p = g.p.slice(), yaw = g.yaw, q = null; this.torch = null; this.gunM = null; ch.hidden = !!g.hidden;
    if (g.state === 'taken') { const k = clamp((g.tk?.t || 0) / 2.35); this.pose('tk', dt, .1, r => HU.tkVictim(r, k, 'stand')); }
    else if (g.carried) { if (g.carried === 'drag') { this.pose('limpdrag', dt, .3, r => HU.limpDrag(r, t)); p = P.p.slice(); yaw = P.yaw; } else { this.pose('limpcarry', dt, .35, r => HU.limpCarry(r, t)); const b = ward.ch.bone('clavR'); const rq = quat.axis(0, 1, 0, P.yaw); p = v3.add(b.p, quat.rot(rq, [-.06, .16, .02])); yaw = P.yaw + PI; } }
    else if (P.act?.g === g && P.state === 'pickup') { this.pose('lying', dt, .3, r => HU.lying(r, { side: g.i % 2 ? 1 : -1 })); }
    else if (g.down) { if (g.down === 'dead') { this.dead += dt; const kk = clamp((g.fallT ?? 9) / .85); const back = Math.cos(wrapPi((g.downYaw ?? g.yaw) - g.yaw)) < 0; this.pose(kk < 1 ? 'fall' : 'lying', dt, kk < 1 ? .08 : .22, r => kk < 1 ? HU.fall(r, kk, { back }) : back ? HU.lying(r, { side: g.i % 2 ? 1 : -1 }) : HU.fall(r, 1, { back })); } else this.pose('lying', dt, .55, r => HU.lying(r, { side: g.i % 2 ? 1 : -1 })); }
    else {
      const sp = g.speed; const mv = sp > .12; const act = g.act; this.aimW = damp(this.aimW, act === 'aim' || g.armed > .5 ? 1 : 0, 9, dt); this.torchW = damp(this.torchW, g.torch ? 1 : 0, 8, dt); const key = mv ? 'walk' : g.sitting ? 'sit' : act === 'talk' ? 'talk' : 'idle';
      this.pose(key, dt, .28, r => { if (key === 'walk') HU.locomote(r, { phase: g.phase, v: sp, stride: sp > 2.6 ? 2.4 : 1.42, k: smooth(.05, .7, sp), crouch: 0, run: smooth(2.4, 3.2, sp), dir: [0, 1], t, look: g.look * .8 }); else if (key === 'sit') HU.sit(r, { t }); else if (key === 'talk') HU.talk(r, { t, seed: this.seed, guard: 1 }); else HU.idleStand(r, { t: t + this.seed, look: g.look * .85, guard: 1 });
        if (this.torchW > .02 && this.aimW < .9 && !g.sitting) { const a = this.aux; a.p.copy(r.p); HU.torchArm(a, { up: g.hot || act === 'look' ? 1 : .55, yaw: g.look * .9, pitch: -.10 }); r.p.mixMask(a.p, this.torchW * (1 - this.aimW), ARM_R); }
        if (this.aimW > .02) { const a = this.aux; a.p.copy(r.p); HU.guardAim(a, { pitch: g.pitch, recoil: clamp(1 - (sim.time - (g.shotT ?? -9)) * 5), reload: 0 }); r.p.mixMask(a.p, this.aimW, ARMS); r.p.trig = this.aimW; if (this.aimW > .4) this._gun = a.gun; } else this._gun = null;
        if (g.radio > .08 && this.aimW < .8) { const a = this.aux; a.p.copy(r.p); HU.radio(a, clamp(g.radio * 1.6)); r.p.mixMask(a.p, 1, ARM_L); r.p.mixMask(a.p, 1, HEADM); } if (g.hitT < .35) HU.flinch(r, Math.sin(g.hitT / .35 * PI)); });
    }
    if (this.y === null || Math.abs(this.y - p[1]) > .5 || g.carried) this.y = p[1]; this.y = damp(this.y, p[1], 16, dt); p[1] = this.y; this.place(p, yaw, q);
    if (g.active && this.torchW > .3 && this.aimW < .6 && !g.sitting) { const b = ch.bone('handR'); const f = [Math.sin(g.headYaw), Math.cos(g.headYaw)]; const d = v3.norm([f[0], g.hot ? -.06 : -.13, f[1]]); const tq = quat.mul(quat.axis(0, 1, 0, g.headYaw), quat.axis(1, 0, 0, Math.asin(-d[1]))); const o = v3.add(b.p, quat.rot(b.q, [-.085, -.02, .0])); this.torch = { m: m4.trs(o, tq), p: v3.add(o, v3.mul(d, .11)), d }; }
    if (this._gun && !g.down && g.state !== 'taken') { const rq = quat.axis(0, 1, 0, yaw), G = this._gun; const gp = v3.add(p, quat.rot(rq, G.p)); this.gunM = m4.trs(gp, quat.mul(rq, G.q)); this.gunP = gp; const f = quat.rot(quat.mul(rq, G.q), [0, 0, 1]); if (g.torch) this.torch = { p: v3.add(gp, v3.mul(f, .16)), d: f, gun: true }; }
  }
}
