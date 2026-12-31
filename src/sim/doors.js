// Hinged doors: collision, analogue opening, locks. Openness 0..1.
import { box, setYaw, F } from './space.js'; import { approach, damp } from '../core/math.js';
export const MAX_ANGLE = 1.66;
export class Door {
  constructor(d, i) { Object.assign(this, d); this.i = i; this.o = 0; this.want = 0; this.speed = 2.2; this.locked = !!d.lock; this.moved = 0; this.by = null; this.homeOpen = 0; const ax = d.axis === 'x' ? [1, 0] : [0, 1], nm = d.axis === 'x' ? [0, 1] : [1, 0]; this.ax = ax; this.nm = nm; this.leaves = (d.double ? [-1, 1] : [d.hinge || -1]).map(h => { const L = d.double ? d.w / 2 : d.w; const b = box(d.x, d.y, d.z, L, d.h, .07, 0, 'metal', F.SIGHT | F.SHOT | F.CAM, 'door'); b.door = this; return { h, L, hx: d.x + ax[0] * h * d.w / 2, hz: d.z + ax[1] * h * d.w / 2, b }; }); this.gate = box(d.x, d.y, d.z, d.w, d.h, .10, d.axis === 'x' ? 0 : Math.PI / 2, 'metal', F.MOVE, 'gate'); this.gate.gate = this; this.place(); }
  // leaf direction vector from the hinge for a given openness
  dir(l, o = this.o) { const a = o * MAX_ANGLE * (l.main === false ? 0 : 1); const c = Math.cos(a), s = Math.sin(a) * this.swing; return [-l.h * this.ax[0] * c + this.nm[0] * s, -l.h * this.ax[1] * c + this.nm[1] * s]; }
  place() { for (const l of this.leaves) { const d = this.dir(l), b = l.b; b.x = l.hx + d[0] * l.L / 2; b.z = l.hz + d[1] * l.L / 2; setYaw(b, Math.atan2(-d[1], d[0])); l.yaw = Math.atan2(-d[1], d[0]); } this.gate.off = this.o >= .5; }
  side(p) { return (p[0] - this.x) * this.nm[0] + (p[2] - this.z) * this.nm[1]; }
  dist(p) { const al = (p[0] - this.x) * this.ax[0] + (p[2] - this.z) * this.ax[1], ac = this.side(p); const e = Math.max(0, Math.abs(al) - this.w / 2 + .1); return Math.hypot(e, ac); }
  canOpen(p, card) { if (!this.locked) return true; if (this.lock === 'inside') return Math.sign(this.side(p)) === this.openFrom; if (this.lock === 'card') return card || this.side(p) < 0; return false; }
  update(dt) { const o = this.o; this.o = approach(this.o, this.want, dt * this.speed * (this.want > this.o ? .55 + .9 * Math.sin(Math.min(1, this.o * 1.1 + .15) * Math.PI) : 1)); if (this.o !== o) { this.moved = .35; this.place(); } else this.moved = Math.max(0, this.moved - dt); }
}
