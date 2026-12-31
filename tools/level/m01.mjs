// MISSION 01 – builds the Prague relay station.
import { Kit, V, rng } from './kit.mjs';
import * as P from './props.mjs'; import { gear, titleRoof, room } from './scenes.mjs';
import { DOORS, ARCHES, CIRCUITS, CCTV, LADDER, TERMINAL, FUSE, EXTRACT, UP } from '../../src/missions/m01/layout.js';
const { WARM, AMBER, TUNG, COOL, decal, floorDecal } = P; const PI = Math.PI, H = PI / 2;

export function buildM01() {
  const k = new Kit('m01'); const door = id => DOORS.find(d => d.id === id), arch = id => ARCHES.find(d => d.id === id);
  const op = d => d.axis === 'x' ? [d.x - d.w / 2, d.x + d.w / 2, d.y, d.y + d.h] : [d.z - d.w / 2, d.z + d.w / 2, d.y, d.y + d.h];

  k.sky = { moonDir: [.70, .56, -.36], moonCol: [.19, .30, .50], gain: 6.0 };
  // ---- zones (priority order) -------------------------------------------------------------------
  const Z = (n, b, o) => k.zone(n, b, o);
  Z('lobby', [[.2, -.3, -7.0, 12.8, 3.4, -.2]], { indoor: 1 });
  Z('corridor', [[2.7, -.3, -15.2, 6.1, 3.4, -7.0]], { indoor: 1 });
  Z('locker', [[6.1, -.3, -15.2, 12.8, 3.4, -7.0]], { indoor: 1 });
  Z('hall', [[.2, -.3, -28.8, 12.8, 8.75, -15.2]], { indoor: 1 });
  Z('maint', [[-6, -.3, -33, .2, 3.42, -13.2], [.2, -.3, -15.2, 2.7, 3.42, -13.2]], { indoor: 1 });
  Z('server', [[.2, -.3, -38.2, 12.8, 4.3, -28.8]], { indoor: 1 });
  Z('booth', [[1, -.3, -42.5, 11, 4.3, -38.2]], { indoor: 1 });
  Z('office', [[1.65, 3.4, -7.0, 12.85, 6.6, 2.85]], { indoor: 1 });
  Z('upper', [[2.7, 3.4, -15.2, 6.1, 6.6, -7.0]], { indoor: 1 });
  Z('roofW', [[-6.6, 3.42, -33.6, .2, 12, -12.9], [.2, 3.42, -15.2, 2.7, 12, -12.9]]);
  Z('west', [[-19, -1, -13.4, 2.7, 7, 1.95]]);
  Z('yardC', [[-1, -1, -.4, 13, 8, 13.5]]);
  Z('yardW', [[-19, -1, 1.95, -1, 9, 13.5]]);
  Z('yardS', [[-24, -1, 13.5, 13, 9, 32]]);
  Z('yardE', [[13, -1, -2, 34, 9, 32]]);
  Z('alleyA', [[12.8, -1, -14, 21.5, 8, -2]]);
  Z('alleyB', [[12.8, -1, -28, 21.5, 8, -14]]);
  Z('terrace', [[12.8, -1, -45, 27, 8, -28]]);
  Z('roofs', [[-7, 3.4, -45, 14, 30, 4]]);
  Z('title', [[-620, -90, -240, -290, 160, 240]]); Z('room', [[-206, -1, -6, -194, 5, 6]], { indoor: 1 });
  Z('far', [[-1e4, -1e4, -1e4, 1e4, 1e4, 1e4]]);

  // ---- light groups --------------------------------------------------------------------------------
  const G = (n, c, o) => k.group(n, c, o);
  G('doorL', WARM); G('yardE', WARM); G('ladderL', WARM); G('lobby1', WARM); G('lobby2', WARM); G('corr1', WARM); G('corr2', WARM);
  G('lock1', WARM); G('lock2', WARM); G('hall1', WARM); G('hall2', WARM); G('hall3', WARM); G('hall4', WARM);
  G('mnt1', TUNG); G('mnt2', TUNG); G('mnt3', TUNG); G('mntC', COOL); G('fuse', WARM); G('alley1', TUNG); G('alley2', TUNG); G('alley3', TUNG); G('load', WARM);
  G('terr1', TUNG); G('terr2', TUNG); G('srvC', COOL); G('srvD', WARM); G('srvT', WARM); G('off1', WARM); G('off2', WARM); G('offD', TUNG); G('upp', WARM);
  G('fixW', WARM, { fixed: 1 }); G('fixC', COOL, { fixed: 1 }); G('fixB', [.38, .62, 1], { fixed: 1 }); G('scr', [.55, .75, 1], { fixed: 1 }); G('titL', WARM, { fixed: 1 }); G('rmLamp', TUNG); G('rmStreet', [1, .50, .16]); G('rmScr', [.62, .78, 1]);

  // ---- architecture helpers --------------------------------------------------------------------------
  const wx = (z, x0, x1, y0, y1, o = {}) => k.wall(x0, z, x1, z, y0, y1, o.t || .4, { ...o, openings: (o.op || []).map(a => [a[0] - x0, a[1] - x0, a[2], a[3]]) });
  const wz = (x, z0, z1, y0, y1, o = {}) => k.wall(x, z0, x, z1, y0, y1, o.t || .4, { ...o, openings: (o.op || []).map(a => [a[0] - z0, a[1] - z0, a[2], a[3]]) });
  const floor = (x0, z0, x1, z1, y, mat, o = {}) => { k.push({ mat, lm: 'tex', ...o }); k.panel([x0, y, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, (o.holes || []).map(h => [h[0] - x0, z1 - h[3], h[2] - x0, z1 - h[1]])); k.pop(); if (o.walk !== false) k.walk(x0, z0, x1, z1, y, y, null, o.surf || 'concrete'); };
  const ceil = (x0, z0, x1, z1, y, mat, o = {}) => { k.push({ mat, lm: 'tex', density: 9, ...o }); k.panel([x0, y, z0], [1, 0, 0], [0, 0, 1], x1 - x0, z1 - z0, (o.holes || []).map(h => [h[0] - x0, h[1] - z0, h[2] - x0, h[3] - z0])); k.pop(); };
  const slabBox = (x0, y0, z0, x1, y1, z1, mat, faces) => { k.push({ mat, lm: 'tex' }); k.box(x0, y0, z0, x1, y1, z1, faces); k.pop(); };
  const EXT = { matA: 'panel', matB: 'concrete' };

  k.set({ lm: 'tex', density: 17 });
  // ================= SHELL ================================================================================
  // --- south block, ground: lobby ---
  wx(-.2, 0, 13, 0, 3.2, { matA: 'panel', matB: 'concrete', op: [op(door('front'))], top: false });
  wz(.2, -7.2, -.4, 0, 3.2, { matA: 'panel', matB: 'concrete', sideB: false, top: false, ends: false });
  // west facade of the "04" block, one tall face so the numerals sit on clean concrete
  k.push({ mat: 'concrete', density: 20 }); k.panel([0, 0, -7.2], [0, 0, 1], [0, 1, 0], 7.2, 5.6); k.pop();
  slabBox(0, 3.2, -7.2, 1.5, 5.6, 0, 'concrete', 'zZ'); slabBox(0, 5.2, -7.2, 1.5, 5.6, 0, 'concrete', 'Y');
  wz(12.8, -7.2, -.4, 0, 3.2, { matA: 'concrete', matB: 'panel', top: false, ends: false });
  // --- middle block: corridor + locker room ---
  wx(-7.0, .4, 12.6, 0, 3.2, { op: [op(door('inner'))], matA: 'panel', matB: 'panel', top: false, ends: false });
  slabBox(0, 0, -7.22, 2.5, 5.6, -7.2, 'concrete', 'z');
  wz(2.7, -15.4, -7.2, 0, 7.1, { matA: 'panel', matB: 'concrete', op: [op(door('maintE'))], ends: false });
  wz(6.1, -15.0, -7.2, 0, 3.2, { matA: 'panel', matB: 'panel', op: [op(door('locker'))], top: false, ends: false });
  wz(12.8, -15.0, -7.2, 0, 7.1, { matA: 'concrete', matB: 'panel', op: [[-13.7, -8.5, 1.15, 2.95]], ends: false });
  // --- hall ---
  wx(-15.2, .2, 12.8, 0, 8.6, { matA: 'panel', matB: 'panel', op: [op(door('hallS')), op(arch('gantryS'))], ends: false });
  wz(.2, -28.8, -15.2, 0, 8.6, { matA: 'panel', matB: 'panel', op: [op(arch('hallW')), op(door('roof'))] });
  wz(12.8, -29, -15, 0, 8.6, { matA: 'concrete', matB: 'panel', op: [op(arch('roll')), [-27.9, -22.3, 4.3, 7.7], [-21.7, -16.1, 4.3, 7.7]], ends: false });
  wx(-28.8, .2, 12.8, 0, 8.6, { matA: 'panel', matB: 'panel', op: [op(door('serverS'))], ends: false });
  // --- maintenance annex ---
  wx(-13.2, -6.2, 2.5, 0, 3.6, { matA: 'panel', matB: 'concrete', op: [op(door('maintX'))], top: false, ends: 'a' });
  wz(-6, -33, -13.4, 0, 3.6, { matA: 'panel', matB: 'concrete', top: false, ends: false });
  wx(-33, -6.2, .4, 0, 3.6, { matA: 'concrete', matB: 'panel', top: false, ends: 'a' });
  wz(.2, -33.2, -29, 0, 4.2, { matA: 'panel', matB: 'panel', op: [op(door('serverW'))], top: false, ends: false });
  wz(.2, -38.4, -33.2, 0, 4.2, { matA: 'panel', matB: 'concrete', top: false, ends: false });
  // --- server room + booth ---
  wx(-38.2, 0, 13, 0, 4.2, { matA: 'concrete', matB: 'panel', op: [[2.6, 9.6, 1.25, 2.95]], top: false });
  wz(12.8, -38, -29, 0, 4.2, { matA: 'concrete', matB: 'panel', op: [op(door('exit'))], top: false, ends: false });
  k.push({ mat: 'panel', density: 9 }); k.panel([1.5, 0, -41.4], [1, 0, 0], [0, 1, 0], 9.2, 3.4); k.panel([1.5, 0, -38.4], [0, 0, -1], [0, 1, 0], 3, 3.4); k.panel([10.7, 0, -41.4], [0, 0, 1], [0, 1, 0], 3, 3.4); k.pop();
  // --- floors & ceilings ---
  floor(.4, -6.8, 12.6, -.4, 0, 'floorIn', { surf: 'concrete' }); floor(2.9, -15, 5.9, -7.2, 0, 'floorIn'); floor(6.3, -15, 12.6, -7.2, 0, 'tile', { surf: 'tile' });
  floor(.4, -28.6, 12.6, -15.4, 0, 'floorIn'); floor(-5.8, -32.8, 0, -13.4, 0, 'floorIn'); floor(0, -15, 2.5, -13.4, 0, 'floorIn'); floor(.4, -38, 12.6, -29, 0, 'floorIn', { holes: [[5, -37.2, 8, -30.4]] });
  floor(1.5, -41.4, 10.7, -38.4, 0, 'carpet', { walk: false });
  for (const d of [...DOORS, ...ARCHES]) { if (d.y > 0) continue; const w = d.w / 2; if (d.axis === 'x') { if (d.z > -.3) floor(d.x - w, -.4, d.x + w, 0, 0, 'floorIn'); else floor(d.x - w, d.z - .2, d.x + w, d.z + .2, 0, 'floorIn'); } else floor(d.x - .2, d.z - w, d.x + .2, d.z + w, 0, 'floorIn'); }
  const stairHole = [6.4, -6.8, 11.9, -5.5];
  ceil(.4, -6.8, 12.6, -.4, 3.2, 'panel', { holes: [stairHole] }); ceil(2.9, -15, 5.9, -7.2, 3.2, 'panel'); ceil(6.3, -15, 12.6, -7.2, 3.2, 'panel'); ceil(.4, -28.6, 12.6, -15.4, 8.6, 'steel', { density: 7 });
  ceil(-5.8, -32.8, 0, -13.4, 3.3, 'panel'); ceil(0, -15, 2.5, -13.4, 3.3, 'panel'); ceil(.4, -38, 12.6, -29, 4.2, 'panel'); ceil(1.5, -41.4, 10.7, -38.4, 3.4, 'plaster', { density: 6 });
  // --- upper level ---
  floor(1.8, -6.8, 12.7, 2.7, UP, 'carpet', { holes: [stairHole], surf: 'carpet' }); k.walks.pop(); // replaced by pieces around the stairwell
  for (const r of [[1.8, -5.5, 12.7, 2.7], [1.8, -6.8, 6.4, -5.5], [11.9, -6.8, 12.7, -5.5]]) k.walk(...r, UP, UP, null, 'carpet');
  floor(2.9, -15, 5.9, -7.2, UP, 'floorIn'); floor(3.9, -7.2, 4.9, -6.8, UP, 'floorIn'); floor(3.8, -15.4, 5, -15, UP, 'floorIn'); floor(0, -21.9, .4, -20.9, UP, 'floorIn');
  ceil(1.8, -6.8, 12.7, 2.7, 6.4, 'panel'); ceil(2.9, -15, 5.9, -7.2, 6.4, 'panel');
  // office envelope: overhanging glazed box
  const gy0 = 4.4, gy1 = 6.1;
  wx(2.85, 1.5, 13, 3.0, 7.1, { t: .3, matA: 'panel', matB: 'concrete', op: [[1.95, 12.6, gy0, gy1]], top: false, surf: 'concrete' });
  wz(1.65, 0, 2.7, 3.0, 7.1, { t: .3, matA: 'panel', matB: 'concrete', op: [[.35, 2.5, gy0, gy1]], top: false, ends: false }); wz(1.65, -7.2, 0, 3.6, 7.1, { t: .3, matA: 'panel', matB: 'concrete', top: false, ends: false });
  wz(12.85, -7.2, 2.7, 3.0, 7.1, { t: .3, matA: 'concrete', matB: 'panel', op: [[-5.4, 2.4, gy0, gy1]], top: false, ends: false });
  wx(-7.0, 1.8, 12.7, UP, 6.4, { matA: 'panel', matB: 'panel', op: [op(door('office'))], top: false, ends: false }); slabBox(1.5, 5.6, -7.22, 2.5, 7.1, -7.2, 'concrete', 'z');
  wz(6.1, -15, -7.2, UP, 6.4, { matA: 'panel', matB: 'panel', top: false, ends: false, sideA: false });
  k.push({ mat: 'concrete' }); k.panel([1.5, 3.0, 0], [1, 0, 0], [0, 0, 1], 11.5, 3.0); k.pop(); // soffit over the entrance
  k.push({ mat: 'concrete' }); k.panel([1.5, 3.0, -.02], [1, 0, 0], [0, 1, 0], 11.5, .2); k.pop();
  // roofs
  floor(1.5, -7.2, 13, 3.0, 7.0, 'roof', { walk: false, density: 6 }); floor(2.5, -15.2, 13, -7.2, 7.0, 'roof', { walk: false, density: 6 }); floor(0, -29, 13, -15, 8.75, 'roof', { walk: false, density: 5 }); floor(0, -38.4, 13, -29, 4.5, 'roof', { walk: false, density: 6 });
  slabBox(0, 8.6, -29, 13, 9.05, -15, 'concrete', 'xXzZ'); slabBox(0, 4.2, -38.4, 13, 4.85, -29.0, 'concrete', 'xXz'); slabBox(1.2, 3.2, -41.7, 11, 3.7, -38.4, 'concrete', 'xXzY'); slabBox(1.2, 0, -41.7, 11, 3.2, -38.4, 'concrete', 'xXz');
  floor(-6.2, -33.2, .0, -13.0, UP, 'roof', { surf: 'gravel', density: 13 }); floor(0, -15.0, 2.5, -13.0, UP, 'roof', { surf: 'gravel', density: 13 });
  for (const [a, b, c, d] of [[-6.2, -33.2, -6.05, -13], [-6.2, -33.2, 0, -33.05]]) slabBox(a, UP, b, c, UP + .22, d, 'concrete');
  slabBox(-6.05, UP, -13.15, -.75, UP + .22, -13, 'concrete'); slabBox(.05, UP, -13.15, 2.5, UP + .22, -13, 'concrete');
  // walk colliders under roofs (keeps sound/sight blocked between floors)
  for (const s of [[.4, 3.2, -6.8, 6.4, 3.6, -.4], [6.4, 3.2, -5.5, 12.6, 3.6, -.4], [11.9, 3.2, -6.8, 12.6, 3.6, -5.5], [2.9, 3.2, -15, 5.9, 3.6, -7.2], [6.3, 3.2, -15, 12.6, 3.6, -7.2], [-5.8, 3.3, -32.8, 0, 3.6, -13.4], [0, 3.3, -15, 2.5, 3.6, -13.4], [1.5, 3.0, 0, 13, 3.6, 3], [.4, 8.6, -28.6, 12.6, 8.75, -15.4], [.4, 4.2, -38, 12.6, 4.5, -29], [1.8, 6.4, -6.8, 12.7, 7, 2.7], [2.9, 6.4, -15, 5.9, 7, -7.2]]) k.collide((s[0] + s[3]) / 2, s[1], (s[2] + s[5]) / 2, s[3] - s[0], s[4] - s[1], s[5] - s[2], { surf: 'concrete', move: false, tag: 'slab' });
  k.collide(.75, 3.2, -3.6, 1.5, 2.4, 7.2, { surf: 'concrete' });

  k.set({ lm: 'vtx' });
  // ================= DOORS, FRAMES ===========================================================================
  for (const d of [...DOORS, arch('gantryS'), arch('hallW')]) {
    const t = .4, ry = d.axis === 'x' ? 0 : H; k.at(d.x, d.y, d.z, ry, () => {
      k.set({ mat: 'metalDark', tint: [.72, .72, .76] }); for (const s of [-1, 1]) { k.bbox(s * (d.w / 2 - .0 + .035), 0, 0, .09, d.h + .07, t + .05, .012, { sub: .8 }); } k.bbox(0, d.h - .01, 0, d.w + .16, .09, t + .05, .012, { sub: .8 });
      if (d.style === 'stripe' || d.style === 'num04' || d.style === 'push') for (const s of [1, -1]) k.at(0, 0, 0, s > 0 ? 0 : PI, () => { decal(k, 'stripesW', [-d.w / 2 - .19, .98, t / 2 + .002], [1, 0, 0], [0, 1, 0], .2, 1.5, { nv: 3 }); });
    });
  }
  const leaf = (name, w, h, o = {}) => k.object('door_' + name, () => { // hinge at x=0, leaf extends +X, front +Z
    k.set({ mat: 'metalDark', tint: o.tint || [1, 1, 1] }); const T = .055; k.bbox(w / 2, .012, 0, w - .012, h - .02, T, .006, { sub: .4 });
    for (const s of [1, -1]) k.at(w / 2, 0, 0, s > 0 ? 0 : PI, () => {
      const hx = (s > 0 ? 1 : -1) * (w / 2 - .09); // handle side
      k.push({ mat: 'galv', tint: [.62, .6, .55] }); if (o.push) { k.cyl([-w * .4, 1.02, T / 2 + .055], [w * .4, 1.02, T / 2 + .055], .018, .018, 8); for (const q of [-1, 1]) k.bbox(q * w * .4, .98, T / 2 + .03, .05, .08, .07, .008); }
      else if (o.pull) { k.tube([[hx, .85, T / 2], [hx, .85, T / 2 + .06], [hx, 1.25, T / 2 + .06], [hx, 1.25, T / 2]], .014, 8, { round: .03 }); }
      else { k.bbox(hx, .92, T / 2 + .006, .052, .24, .012, .004); k.tube([[hx, 1.06, T / 2 + .01], [hx, 1.06, T / 2 + .055], [hx - Math.sign(hx) * .12, 1.06, T / 2 + .055]], .0115, 8, { round: .02 }); k.cyl([hx, .965, T / 2 + .012], [hx, .965, T / 2 + .018], .011, .011, 10); } k.pop();
      if (o.glass) { k.push({ mat: 'metalDark', tint: [.5, .5, .55] }); k.bbox(o.gx * (s > 0 ? 1 : -1) || 0, h * .52, T / 2 + .003, .26, h * .34, .014, .005); k.pop(); k.push({ mat: 'emissive', tint: [1, .62, .28], emis: .34, group: -1 }); k.quad([-.1, h * .54, T / 2 + .0112], [.1, h * .54, T / 2 + .0112], [.1, h * .84, T / 2 + .0112], [-.1, h * .84, T / 2 + .0112], { n: [0, 0, 1] }); k.pop(); }
      if (o.num) decal(k, 'num04', [0, h * .7, T / 2 + .002], [1, 0, 0], [0, 1, 0], .62, .62, { nu: 2, nv: 2 }); if (o.stripes) decal(k, 'stripes', [0, .12, T / 2 + .002], [1, 0, 0], [0, 1, 0], w * .9, .14, { tint: [.75, .75, .8] }); if (o.sign) decal(k, o.sign, [0, h * .8, T / 2 + .003], [1, 0, 0], [0, 1, 0], .44, .11, { nu: 1, nv: 1 });
      k.push({ tint: [.8, .8, .84] }); k.bbox(0, .02, T / 2 + .002, w - .06, .22, .006, .002); k.pop();
      if (o.panel) { k.push({ tint: [.92, .92, .96] }); for (const yy of [.32, h * .56]) k.bbox(0, yy, T / 2 + .002, w - .24, h * .36, .012, .005, { sub: .4 }); k.pop(); }
    });
    k.push({ mat: 'steel' }); for (const y of [.22, h * .5, h - .25]) k.cyl([.0, y - .06, T / 2 + .01], [.0, y + .06, T / 2 + .01], .014, .014, 8); k.pop();
  });
  leaf('entrance', 1.0, 2.4, { pull: 1, panel: 1, tint: [1.15, 1.08, 1] }); leaf('num04', 1.1, 2.2, { num: 1, tint: [1, .98, .96] }); leaf('plain', 1.0, 2.2, { sign: 'signLocker' }); leaf('glazed', 1.1, 2.2, { glass: 1 }); leaf('stripe', 1.05, 2.2, { stripes: 1, glass: 1, tint: [.95, .95, 1] }); leaf('push', 1.1, 2.2, { push: 1, sign: 'signExit' });

  // ================= LAMPS ======================================================================================
  const wallTube = (g, x, y, z, yaw, o) => k.at(x, y, z, yaw, () => P.doorLamp(k, g, o)); const ceilTube = (g, x, y, z, yaw, o) => k.at(x, y, z, yaw, () => P.tubeLamp(k, g, o)); const cage = (g, x, y, z, yaw, o) => k.at(x, y, z, yaw, () => P.cageLamp(k, g, o));
  wallTube('doorL', 3.3, 2.74, 0, 0, { power: 9.5, len: 1.15 }); wallTube('yardE', 10.6, 2.7, 0, 0, { power: 6, len: .8 });
  wallTube('ladderL', 1.25, 2.95, -13.0, 0, { power: 4.6, len: .62 });
  ceilTube('lobby1', 3.6, 3.02, -3.4, 0, { power: 6, stem: .16, len: 1.4 }); ceilTube('lobby2', 9.2, 3.02, -2.6, 0, { power: 6, stem: .16, len: 1.4 });
  ceilTube('corr1', 4.4, 3.0, -9.1, 0, { power: 5.2, stem: .18, len: 1.3 }); ceilTube('corr2', 4.4, 3.0, -13.0, 0, { power: 5.2, stem: .18, len: 1.3 });
  k.at(8.3, 2.62, -7.2, PI, () => P.doorLamp(k, 'lock1', { power: 5, len: 1.2 })); k.at(10.9, 2.62, -7.2, PI, () => P.doorLamp(k, 'lock2', { power: 5, len: 1.0 }));
  wallTube('hall1', 2.1, 3.15, -15.4, PI, { power: 7, len: 1.1 }); wallTube('hall2', 8.0, 2.75, -15.4, PI, { power: 6.5, len: 1.0 }); wallTube('hall3', .4, 2.95, -25.6, H, { power: 7, len: 1.1 }); wallTube('hall4', 6.5, 2.72, -28.6, 0, { power: 7, len: 1.1 });
  cage('mnt1', -5.8, 2.55, -15.2, H); cage('mnt2', -5.8, 2.55, -22.2, H); cage('mnt3', -5.8, 2.55, -28.6, H); ceilTube('mntC', -3.9, 3.0, -25.4, H, { power: 2.6, color: COOL, emis: 6, stem: .25 });
  k.at(0, 0, 0, () => 0);
  cage('alley1', 13, 2.75, -6.4, H, { power: 4.2 }); cage('alley2', 13, 2.75, -13.4, H, { power: 4.2 }); cage('alley3', 13, 2.75, -20.4, H, { power: 4.2 }); wallTube('load', 13, 3.72, -25.4, H, { power: 9, len: 1.2 });
  cage('terr1', 13, 2.75, -31.4, H, { power: 4.2 }); cage('terr2', 13, 2.75, -37.2, H, { power: 4.2 });
  ceilTube('srvC', 6.5, 3.55, -33.6, 0, { power: 4.6, color: COOL, emis: 7, stem: .6, len: 1.4 }); wallTube('srvD', .4, 2.6, -30.9, H, { power: 4.6, len: .7 }); k.at(TERMINAL.x + .82, 2.42, TERMINAL.z, -H, () => P.doorLamp(k, 'srvT', { power: 5.5, len: .55 }));
  ceilTube('off1', 4.4, 6.22, -1.2, 0, { power: 6.5, stem: .16, len: 1.5 }); ceilTube('off2', 9.0, 6.22, -1.6, 0, { power: 6.5, stem: .16, len: 1.5 }); ceilTube('off2', 11.2, 6.22, -4.3, 0, { power: 3.5, stem: .16, len: 1.0 });
  ceilTube('upp', 4.4, 6.2, -11.0, 0, { power: 4.4, stem: .18, len: 1.1 });
  k.at(0, 0, 0, () => { ceilTube('fixW', 4.4, 3.2, -40, 0, { power: 4, stem: .18, len: 1.3, breakable: false }); ceilTube('fixW', 8.0, 3.2, -40, 0, { power: 4, stem: .18, len: 1.3, breakable: false }); });

  // ================= EXTERIOR GROUND ==================================================================================
  const YD = 13;
  floor(-1, 0, 13, 13.5, 0, 'slab', { density: YD + 3, surf: 'wet' }); floor(-19, 2.0, -1, 13.5, 0, 'slab', { density: YD + 1, surf: 'wet', holes: [[-19, 2, -10.6, 7.4]] }); floor(-10.6, -13, 2.5, 2.0, 0, 'slab', { density: YD, surf: 'wet', holes: [[0, -7.2, 2.5, 2.0], [-10.6, -13, -6.6, 2]] }); floor(-1, -.0, 0, 2.0, 0.0005, 'slab', { density: YD, walk: false });
  floor(-13, 13.5, 13, 28, 0, 'slab', { density: YD, surf: 'wet' }); floor(13, -2, 31, 28, 0, 'slab', { density: YD, surf: 'wet' }); floor(13, -14, 20.2, -2, 0, 'slab', { density: YD + 3, surf: 'wet' }); floor(13, -28, 20.2, -14, 0, 'slab', { density: YD + 3, surf: 'wet' }); floor(13, -43, 25, -28, 0, 'slab', { density: YD + 2, surf: 'wet' });
  // soil banks west
  const soil = (x0, z0, x1, z1, n, m, f) => { k.push({ mat: 'ground', lm: 'vtx' }); k.grid([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], n, m, { n: [0, 1, 0], disp: (p) => [p[0], f(p[0], p[2]), p[2]] }); k.pop(); };
  const hum = (x, z) => .06 + .05 * Math.sin(x * 1.7) * Math.cos(z * 1.3) + .03 * Math.sin(x * 4.1 + z * 3.3);
  soil(-19, 2, -10.6, 7.4, 18, 12, (x, z) => hum(x, z) + Math.max(0, -13.5 - x) * .12); soil(-19, -13, -6.6, 2, 26, 28, (x, z) => hum(x, z) + Math.max(0, -10 - x) * .18); soil(-30, 13.5, -13, 30, 26, 24, (x, z) => hum(x, z) + Math.max(0, -21 - x) * .25 + Math.max(0, z - 26) * .2 - .02); soil(-30, -40, -19, 13.5, 14, 40, (x, z) => 1.0 + hum(x, z) + (-19 - x) * .3); soil(-19, -45, -6.2, -13, 14, 30, (x, z) => hum(x, z) + Math.max(0, -10 - x) * .22); soil(-13, 28, 31, 34, 40, 6, (x, z) => hum(x, z) + (z - 28) * .1 - .05); soil(-7, -48, 13, -41.6, 14, 6, (x, z) => hum(x, z) - .1); soil(-7, -41.8, 1.2, -33.1, 8, 8, (x, z) => hum(x, z) - .02);
  k.walk(-19, 2, -10.6, 7.4, .06, .06, null, 'soil'); k.walk(-14, -13, -6.6, 2, .06, .06, null, 'soil'); k.walk(-21, 13.5, -13, 27, .06, .06, null, 'soil');
  // kerbs
  k.push({ mat: 'concrete' }); k.bbox(-13.0, 0, 20.7, .16, .1, 14.4, .02, { sub: 1 }); k.bbox(-6.6, 0, -5.5, .14, .1, 15, .02, { sub: 1 }); k.pop();
  // yard edge parapets and railings
  k.push({ mat: 'concrete' }); k.bbox(20.35, 0, -15, .3, .55, 26, .03, { sub: 1 }); k.bbox(31.1, 0, 13, .3, .4, 30.2, .03, { sub: 1 }); k.bbox(25.7, 0, -2.1, 11, .4, .3, .03, { sub: 1 }); k.bbox(25.1, 0, -35.5, .3, .55, 15, .03, { sub: 1 }); k.bbox(22.7, 0, -28.1, 5, .55, .3, .03, { sub: 1 }); k.bbox(19, 0, -43.1, 12.4, .55, .3, .03, { sub: 1 }); k.pop();
  k.collide(20.35, 0, -15, .3, .55, 26, { surf: 'concrete' }); k.collide(31.1, 0, 13, .3, .4, 30.2, { surf: 'concrete' }); k.collide(25.7, 0, -2.1, 11, .4, .3, { surf: 'concrete' }); k.collide(25.1, 0, -35.5, .3, .55, 15, { surf: 'concrete' }); k.collide(22.7, 0, -28.1, 5, .55, .3, { surf: 'concrete' }); k.collide(19, 0, -43.1, 12.4, .55, .3, { surf: 'concrete' });
  const rl = { r: .02, step: 1.8, h: .62, tint: [.8, .8, .9], bars: [1, .5] }; P.railing(k, [[20.35, .55, -28], [20.35, .55, -2]], rl); P.railing(k, [[31.1, .4, 28], [31.1, .4, -2]], { ...rl, h: .75 }); P.railing(k, [[31.1, .4, -2.1], [20.4, .4, -2.1]], { ...rl, h: .75 }); P.railing(k, [[25.1, .55, -43], [25.1, .55, -28.2]], rl); P.railing(k, [[25.1, .55, -28.1], [20.4, .55, -28.1]], rl); P.railing(k, [[13, .55, -43.1], [21.4, .55, -43.1]], rl);
  k.collide(28.5, 0, -20, .2, 3, 60, { sight: false, shot: false, cam: false, move: true, tag: 'bound' });

  // ================= YARD DRESSING (ref 07) =============================================================================
  // low wall Ward hides behind
  k.push({ mat: 'concrete', lm: 'tex', density: 26 }); k.box(-19, 0, 7.22, -7.3, .8, 7.58, 'xXzZ'); k.pop(); k.push({ mat: 'concrete', tint: [1.05, 1.05, 1.05] }); k.bbox(-13.15, .8, 7.4, 11.76, .09, .44, .018, { sub: .5 }); k.pop(); k.collide(-13.15, 0, 7.4, 11.7, .89, .4, { surf: 'concrete', vault: true, tag: 'lowwall' });
  for (let i = 0; i < 6; i++) decal(k, i % 2 ? 'stain1' : 'stain2', [-8.3 - i * 1.9, .42, 7.58], [1, 0, 0], [0, 1, 0], .9, .76, { nu: 3, nv: 3 }); decal(k, 'moss', [-9.4, .12, 7.582], [1, 0, 0], [0, 1, 0], 4.0, .25, { nu: 6 }); decal(k, 'moss', [-13.6, .12, 7.582], [1, 0, 0], [0, 1, 0], 4.2, .25, { nu: 6 });
  // fence line with open gate, leading to the ladder
  k.at(-3.35, 0, 2.0, () => P.chainFence(k, 6.2, 2.5)); k.at(-13.3, 0, 2.0, () => P.chainFence(k, 11.2, 2.5, { barb: 1 })); k.at(-7.62, 0, 1.45, H + .25, () => P.chainFence(k, 1.12, 2.35)); // gate leaf
  k.at(-19, 0, 14.5, H, () => P.chainFence(k, 25, 2.6, { barb: 1, collide: false })); k.collide(-19.1, 0, -3, .3, 3, 21, { sight: false, shot: false, cam: false }); k.at(-19, 0, -6.4, H, () => P.chainFence(k, 16, 2.6, { barb: 1, collide: false }));
  k.at(9, 0, 28, () => P.chainFence(k, 44, 2.6, { barb: 1 })); k.at(-17.6, 0, 28, 0, () => P.chainFence(k, 9.2, 2.6, { barb: 1 })); k.collide(-21.1, 0, 20.5, .3, 3, 15, { sight: false, shot: false, cam: false }); k.collide(-16.2, 0, 13.4, 5.8, 3, .3, { sight: false, shot: false, cam: false, tag: 'bound' });
  k.at(-6.75, 0, -11.2, H, () => P.chainFence(k, 3.6, 2.5)); k.collide(-14, 0, -5.5, .3, 3, 15, { sight: false, shot: false, cam: false }); k.collide(-10.4, 0, -13.1, 7.4, 3, .3, { sight: false, shot: false, cam: false });
  // crates by the corner
  P.crateStack(k, [[.62, 0, .58, .02, 1.18, .62, .66], [1.52, 0, .5, -.05, .5, .74, .5], [.55, .62, .55, -.03, 1.12, .55, .6], [.6, 1.17, .52, .06, .78, .42, .5]], 11);
  k.at(-.85, 0, .7, .35, () => P.woodPallet(k, 1.2, .9));
  // barriers, covered pallet, crates across the yard
  k.at(4.1, 0, 7.6, -1.12, () => P.jersey(k, 3.0, { seed: .1 })); k.at(9.8, 0, 9.4, -.25, () => P.jersey(k, 3.0, { seed: .6 })); k.at(16.2, 0, 3.6, H, () => P.jersey(k, 3.0, { seed: .33 }));
  k.at(1.9, 0, 11.4, -.62, () => P.tarpLoad(k, 1.95, 1.3, 1.5, 3)); k.at(13.2, 0, 11.6, .3, () => P.tarpLoad(k, 2.1, 1.35, 1.5, 9));
  P.crateStack(k, [[7.4, 0, .62, 0, 1.2, .62, .66], [8.55, 0, .6, .03, .9, .62, .62], [7.7, .62, .6, -.04, 1.15, .55, .6], [15.2, 0, 7.6, .4, 1.3, .7, .8], [15.4, .7, 7.6, .32, 1.0, .5, .6], [16.6, 0, 8.4, .1, .9, .62, .7], [21.4, 0, 6.2, .02, 2.4, 1.1, 1.3], [23.7, 0, 6.1, -.06, 1.6, 1.0, 1.2], [21.8, 1.1, 6.2, .08, 1.5, .8, 1.0], [25.6, 0, 11, 1.5, 2.2, 1.1, 1.2]], 23);
  // plant blocks at the back of the yard (low masses in 07)
  const blockhouse = (x, z, w, h, d, o = {}) => { slabBox(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, 'concrete', 'xXzZY'); k.collide(x, 0, z, w, h, d, { surf: 'concrete' }); k.push({ mat: 'concrete' }); k.bbox(x, h, z, w + .16, .1, d + .16, .02, { sub: .8 }); k.pop(); };
  k.set({ density: 11 }); blockhouse(17.2, -.55, 2.0, 2.0, 1.7); blockhouse(23.2, .2, 4.2, 2.5, 3.0); blockhouse(28.2, .1, 2.4, 1.5, 2.2); k.set({ density: 17 });
  k.at(23.2, 0, 1.7, () => { k.push({ mat: 'metalDark' }); k.bbox(0, .02, .03, 1.0, 2.05, .06, .01); k.pop(); k.at(-1.3, 1.3, 0, () => P.vent(k, .8, .5)); k.at(1.4, 0, 0, () => P.junctionBox(k, .4, .6)); });
  const bol = (x, z, yaw = 0) => k.at(x, 0, z, yaw, () => { P.bollardLight(k, 'fixW'); k.collide(0, 0, 0, .16, .6, .16, {}); }); bol(12.6, 14.6, 2.4); bol(20.0, 14.2, -2.2); bol(19.3, 1.4, -1.2); bol(29.8, 6, -H); bol(29.8, 16, -H);
  // drains and markings
  k.at(6.8, 0, 9.05, () => 0); k.at(8.5, 0, 10.25, () => P.drain(k, 17, .36)); k.at(16.75, 0, -15, H, () => P.drain(k, 24, .36));
  const line = (x0, z0, x1, z1, w = .11) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0); const n = Math.ceil(L / 3); for (let i = 0; i < n; i++) { const t = (i + .5) / n; floorDecal(k, 'line', x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, L / n, w, a, { nu: 4, nv: 1 }); } };
  line(-2.4, 5.2, 28, 5.2); line(13.8, 5.2, 13.8, -.8); line(-2.4, 5.2, -2.4, 12.8); line(18.9, -2, 18.9, -27.6); line(14.6, 15, 14.6, 27); line(19.4, 15, 19.4, 27); line(24.2, 15, 24.2, 27);
  for (const [x, z, s, y] of [[-3, 10.5, 2.4, .4], [7, 4, 2.6, 1.8], [18, 12, 3, 3], [16.5, -9, 2.2, 1], [17.6, -23.5, 2.4, 2.2], [22, 21, 3, .7]]) floorDecal(k, 'oil', x, 0, z, s, s, y); for (const [x, z, s, y] of [[-8.0, 8.9, 2.4, .5], [-6.2, 7.1, 2.0, 2.2], [-10.8, 9.6, 2.6, 4], [-12.2, 12.4, 2.6, 1.2], [-7.7, 3.2, 2.0, 3], [-4.6, -1.8, 2.2, .2], [-5.4, -7, 2.2, 5], [-9, 14.8, 3, 2]]) floorDecal(k, 'leafA', x, 0, z, s, s, y);
  // building face details
  decal(k, 'num04', [0, 3.62, -2.75], [0, 0, 1], [0, 1, 0], 3.1, 2.35, { nu: 6, nv: 5, emis: .045 });
  for (const [z, w, h, n] of [[-6.4, 1.1, 3.2, 'stain1'], [-4.6, 1.2, 3.8, 'stain2'], [-1.6, 1.0, 3.3, 'stain3'], [-.5, .8, 2.8, 'stain1']]) decal(k, n, [0, 5.55 - h / 2, z], [0, 0, 1], [0, 1, 0], w, h, { nu: 3, nv: 6 });
  for (const [x, w, h, n] of [[5.4, 1.1, 2.6, 'stain2'], [6.6, 1.0, 2.8, 'stain3'], [9.3, 1.2, 2.7, 'stain1'], [11.8, 1.1, 2.7, 'stain2'], [.4, .8, 2.7, 'stain3']]) decal(k, n, [x, 2.95 - h / 2, 0], [1, 0, 0], [0, 1, 0], w, h, { nu: 3, nv: 5 });
  for (let i = 0; i < 7; i++) decal(k, ['stain1', 'stain3', 'stain2'][i % 3], [2.4 + i * 1.62, 3.72, 3.0], [1, 0, 0], [0, 1, 0], 1.0, 1.3, { nu: 3, nv: 3 }); for (let i = 0; i < 4; i++) decal(k, ['stain2', 'stain1'][i % 2], [2.5 + i * 2.9, 6.62, 3.0], [1, 0, 0], [0, 1, 0], 1.1, .95, { nu: 3, nv: 3 });
  decal(k, 'grime', [2.6, .3, .0], [1, 0, 0], [0, 1, 0], 5, .6, { nu: 6 }); decal(k, 'grime', [9.5, .3, .0], [1, 0, 0], [0, 1, 0], 7, .6, { nu: 6 }); decal(k, 'grime', [0, .3, -3.6], [0, 0, 1], [0, 1, 0], 7, .6, { nu: 6 });
  P.junctionBox; k.at(5.1, .95, 0, () => P.junctionBox(k, .26, .36, { led: [.3, 1, .4] })); k.push(); P.conduit(k, [[5.1, 1.3, .03], [5.1, 2.95, .03]]); P.conduit(k, [[5.2, 1.3, .03], [5.2, 2.6, .03], [11.8, 2.6, .03]]); k.pop(); k.at(4.75, 1.05, 0, () => P.cardReader(k));
  k.at(6.35, 2.0, 0, () => P.sign(k, 'signRelay', 1.1, .275));
  // glass box glazing, roof rail, roof plant
  k.at(7.275, gy0, 2.85, () => P.windowBand(k, 10.65, gy1 - gy0, 9)); k.at(1.65, gy0, 1.425, H, () => P.windowBand(k, 2.15, gy1 - gy0, 2)); k.at(12.85, gy0, -1.5, H, () => P.windowBand(k, 7.8, gy1 - gy0, 6));
  P.railing(k, [[1.6, 7.0, -7], [1.6, 7.0, 2.9], [12.9, 7.0, 2.9], [12.9, 7.0, -15]], { h: .95, step: 1.6, tint: [.7, .7, .8], collide: false }); P.railing(k, [[.1, 5.6, -7.1], [.1, 5.6, -.1], [1.4, 5.6, -.1]], { h: .8, step: 1.5, tint: [.7, .7, .8], collide: false });
  k.at(4.2, 7.0, -3.4, () => P.acUnit(k)); k.at(6.2, 7, -5.4, H, () => P.acUnit(k, 1.6, 1.1, 1)); k.at(9.6, 7, -12, .1, () => P.acUnit(k, 2, 1.2, 1.2)); k.at(4, 8.75, -20, () => P.acUnit(k, 2.2, 1.2, 1.3)); k.at(9, 8.75, -24, H, () => P.acUnit(k, 2.2, 1.2, 1.3)); k.at(7, 4.5, -34, () => P.acUnit(k, 1.8, 1, 1.1)); k.at(3, 4.5, -31.5, () => P.acUnit(k, 1.4, 1, 1));
  // lattice mast beside the building
  k.at(14.15, 0, -3.5, () => { k.push({ mat: 'concrete' }); k.bbox(0, 0, 0, 1.75, .35, 1.75, .03, { sub: .6 }); k.pop(); k.at(0, .35, 0, () => P.mast(k, 24, 1.3, .55, { solid: 1, r: .05 })); }); k.collide(14.15, 0, -3.5, 1.5, 3, 1.5, { surf: 'metal' });
  k.push({ mat: 'dish', tint: [.8, .82, .85] }); for (const [x, y, z, yaw, r] of [[14.15, 10.2, -2.75, 0, .5], [14.75, 12.6, -3.5, 1.2, .4], [13.7, 15, -3, -.6, .45]]) k.at(x, y, z, yaw, () => { k.rx(H); k.lathe([[0, 0], [r * .5, .04], [r, .16], [r, .24], [0, .2]], 14); }); k.pop();

  // ================= WEST STRIP / NOOK ===================================================================================
  k.at(LADDER.x, 0, LADDER.z, () => P.ladder(k, UP + .1, { over: 1.0 })); decal(k, 'stain1', [-1.7, 2.1, -13.0], [1, 0, 0], [0, 1, 0], 1.1, 2.9, { nu: 3, nv: 5 }); decal(k, 'stain2', [1.9, 2.2, -13.0], [1, 0, 0], [0, 1, 0], 1.0, 2.7, { nu: 3, nv: 5 }); decal(k, 'stain3', [-2.9, 2.0, -13.0], [1, 0, 0], [0, 1, 0], 1.1, 3.0, { nu: 3, nv: 5 }); decal(k, 'grime', [-1.5, .3, -13], [1, 0, 0], [0, 1, 0], 7.6, .6, { nu: 6 });
  { const b = CIRCUITS.yard.box; k.at(2.5, b.y - .3, b.z, b.yaw, () => { P.junctionBox(k, .5, .75, { sign: 'warnHV', led: AMBER }); }); P.conduit(k, [[2.47, 1.6, b.z], [2.47, 5, b.z]], .018); P.conduit(k, [[2.47, 1.6, b.z + .12], [2.47, 3.3, b.z + .12], [2.47, 3.3, -7.3]], .014); }
  k.at(1.6, 0, -8.0, 0, () => P.crate(k, 1.2, .6, .66)); k.at(1.65, .6, -8.02, .08, () => P.crate(k, 1.0, .5, .58)); k.at(.9, 0, -12.3, .2, () => P.crate(k, .8, .55, .6)); k.at(-5.9, 0, -9.0, H, () => P.woodPallet(k)); k.at(-3.0, 1.75, -12.98, () => P.sign(k, 'signMaint', .56, .14));
  P.pipe(k, [[2.38, .25, -7.4], [2.38, .25, -12.85]], .06, { flange: 1.8 }); P.pipe(k, [[-5.75, 3.2, -12.88], [2.35, 3.2, -12.88], [2.35, .5, -12.88]], .05);
  // vegetation
  k.at(-9.6, 0, 5.4, () => P.tree(k, 7.2, 4, { lean: [.12, 1, .1], rad: .2, dense: 3 })); k.at(-13.2, 0, 4.4, () => P.tree(k, 6.2, 9, { lean: [-.1, 1, .1], rad: .15 })); k.at(-12.8, .2, -3, () => P.tree(k, 6.8, 21, { rad: .17 })); k.at(-17.4, 0, 18.5, () => P.tree(k, 7.6, 33, { lean: [.15, 1, -.05], rad: .2 })); k.at(-19.9, 0, 24.4, () => P.tree(k, 7, 57, { rad: .18 })); k.at(-15.2, 0, 25.6, () => P.tree(k, 6.4, 71, { lean: [-.1, 1, -.2], rad: .15 })); k.at(-10.6, 0, -9.6, () => P.tree(k, 6, 83, { rad: .14 }));
  const rb = rng(77); for (const [x, z, w, h] of [[-11.5, 6.4, 2, 1.1], [-13.8, 6.2, 2.2, 1.2], [-16.4, 5.6, 2.4, 1.5], [-9.6, .8, 1.8, 1.0], [-8.6, -2.2, 1.9, 1.1], [-9.8, -5.6, 2.2, 1.3], [-8.2, -8.2, 1.7, 1.0], [-12.4, -8, 2.6, 1.6], [-14.6, 14.8, 2, 1.2], [-14.2, 17.2, 1.7, .9], [-18.8, 15.4, 2.4, 1.5], [-20.4, 20.8, 2.6, 1.6], [-14.4, 27, 2.2, 1.1], [-18, 27.4, 2.6, 1.4], [-12.2, .2, 2.4, 1.3], [-16.6, -1, 3, 2]]) k.at(x, 0, z, rb() * 6, () => P.bush(k, w, h, Math.floor(rb() * 1e4), 24));
  for (let i = 0; i < 95; i++) { const r = rb(); const p = r < .3 ? [rb.range(-12, -7.4), rb.range(7.65, 7.85)] : r < .45 ? [rb.range(-7.4, -6.7), rb.range(7.0, 7.7)] : r < .65 ? [rb.range(-6.9, -6.5), rb.range(-12.8, 1.8)] : r < .8 ? [-13 + rb.range(-.3, .15), rb.range(14, 27)] : [rb.range(-18.5, -7), rb.range(-12, 6.8)]; k.at(p[0], .0, p[1], () => P.grassTuft(k, rb.range(.4, .8), rb.range(.16, .36), i)); }

  for (let i = 0; i < 6; i++) { const a = i * .5, h = a * .6545; if (h > .3) k.collide(6.4 + a + .25, 0, -6.15, .5, h - .02, 1.25, { surf: 'metal', sight: false, shot: false, cam: false, cover: false, tag: 'under' }); if (h > .3) k.collide(10.76, 0, -22.4 + a + .25, 1.3, h - .02, .5, { surf: 'metal', sight: false, shot: false, cam: false, cover: false, tag: 'under' }); }
  // ================= ROOF ROUTE ============================================================================================
  P.railing(k, [[-6.1, UP, -13.1], [-6.1, UP, -33.1], [-.1, UP, -33.1]], { h: 1.05, step: 1.8, mat: 'yellow', tint: [.8, .8, .8] }); P.railing(k, [[-6.1, UP, -13.08], [-.75, UP, -13.08]], { h: 1.05, step: 1.7, mat: 'yellow', tint: [.8, .8, .8] }); P.railing(k, [[.05, UP, -13.08], [2.45, UP, -13.08]], { h: 1.05, step: 1.2, mat: 'yellow', tint: [.8, .8, .8] });
  k.at(-3.6, UP, -17.5, () => P.acUnit(k, 2.0, 1.1, 1.2)); k.at(-1.6, UP, -24.6, H, () => P.acUnit(k, 1.8, 1.1, 1.1)); k.at(-4.4, UP, -28.4, () => P.acUnit(k, 1.6, 1.0, 1.0)); P.duct(k, [-5.2, UP + .42, -20], [-5.2, UP + .42, -31.5], .3); k.collide(-5.2, UP, -25.75, .65, .75, 11.6, { surf: 'metal' }); P.pipe(k, [[-.25, UP + .16, -14], [-.25, UP + .16, -20.6]], .06); P.cableTray(k, [-2.6, UP + .12, -13.6], [-2.6, UP + .12, -23], .35);
  k.at(-3.2, UP, -31, () => P.crate(k, 1.1, .6, .65)); wallTube('fixW', 0, UP + 2.35, -21.4, -H, { power: 1.6, len: .5, breakable: false });

  // ================= ALLEY (ref 15) ==========================================================================================
  P.gratingFloor(k, 13.02, -28, 14.65, -8.2, UP - .06); P.iBeam(k, [14.6, UP - .2, -8.2], [14.6, UP - .2, -28]); for (let z = -8.4; z > -28.2; z -= 3.9) { P.iBeam(k, [13, UP - .2, z], [14.6, UP - .2, z], .2, .12); k.push({ mat: 'steel' }); k.cyl([13.02, UP - 1.3, z], [14.4, UP - .25, z], .035, .035, 6); k.pop(); } P.railing(k, [[14.62, UP - .04, -8.2], [14.62, UP - .04, -28]], { mat: 'yellow', step: 1.9, tint: [.85, .85, .85], collide: false, kick: 1 });
  P.pipe(k, [[13.2, 3.28, -7.6], [13.2, 3.28, -23.2]], .055); P.pipe(k, [[13.38, 3.32, -7.6], [13.38, 3.32, -23.2]], .035); P.conduit(k, [[13.03, 2.95, -4], [13.03, 2.95, -23.2]], .014);
  P.crateStack(k, [[13.7, 0, -9.8, H, 1.2, .62, .7], [13.72, .62, -9.75, H + .06, 1.1, .55, .62], [13.68, 0, -10.95, H, .9, .62, .66], [19.6, 0, -12.4, H, 1.3, .7, .8], [19.55, .7, -12.4, H + .1, 1.1, .6, .7], [19.62, 0, -13.8, H, 1.1, .6, .75], [13.75, 0, -17.2, H, 1.3, .7, .8], [19.5, 0, -20.6, H + .05, 1.5, .8, .9], [19.5, 0, -6.2, H, 1.2, .62, .7]], 41); k.at(13.75, 0, -18.7, H, () => P.woodPallet(k)); for (const z of [-11.3, -15.7, -22.6]) k.at(13, 0, z, H, () => { k.push({ mat: 'concrete' }); k.bbox(0, 0, .16, .5, 3.5, .32, .02, { sub: .7 }); k.pop(); decal(k, 'stripes', [0, .72, .322], [0, 1, 0], [-1, 0, 0], 1.3, .46, { nu: 3 }); k.collide(0, 0, .16, .5, 3.4, .32, { surf: 'concrete' }); });
  for (const [z, n, w, h] of [[-8.6, 'stain1', 1.1, 3], [-12.2, 'stain3', 1.1, 3.1], [-16.6, 'stain2', 1.2, 3], [-19.2, 'stain1', 1, 3], [-30, 'stain3', 1.2, 3.4], [-35, 'stain2', 1.2, 3.4]]) decal(k, n, [13, 3.3 - h / 2, z], [0, 0, -1], [0, 1, 0], w, h, { nu: 3, nv: 5 }); decal(k, 'grime', [13, .3, -7], [0, 0, -1], [0, 1, 0], 13, .6, { nu: 8 }); decal(k, 'grime', [13, .3, -19], [0, 0, -1], [0, 1, 0], 7, .6, { nu: 6 }); k.at(13, 1.2, -5.4, H, () => P.junctionBox(k, .3, .4, { led: [.3, 1, .4] })); k.at(13, 2.05, -22.0, H, () => P.sign(k, 'signLoad', .7, .175)); decal(k, 'num04', [13, 5.9, -11], [0, 0, -1], [0, 1, 0], 1.7, 1.7, { nu: 4, nv: 4 });
  // locker room windows, hall windows, roll door
  k.at(12.8, 1.15, -11.1, H, () => P.windowBand(k, 5.2, 1.8, 3, 1, { f: .07, d: .16 })); k.at(12.52, 2.0, -11.1, H, () => P.blinds(k, 5.2, .95)); for (const zc of [-25.1, -18.9]) k.at(12.8, 4.3, zc, H, () => P.windowBand(k, 5.6, 3.4, 5, 3, { f: .06, d: .2 }));
  k.at(12.8, 0, -25.4, H, () => P.rollDoor(k, 4.2, 3.4, 2.95)); for (const s of [-1, 1]) k.at(13.4, 0, -25.4 + s * 2.45, () => { k.push({ mat: 'yellow' }); k.cyl([0, 0, 0], [0, .95, 0], .075, .075, 12, { sub: .4 }); k.pop(); k.collide(0, 0, 0, .16, .95, .16, {}); });

  // ================= TERRACE + EXTRACTION =====================================================================================
  P.crateStack(k, [[14.0, 0, -29.4, 0, 1.3, .7, .8], [14.05, .7, -29.4, .05, 1.1, .55, .7], [18.4, 0, -33.6, .7, 1.4, .8, .9], [19.9, 0, -34.1, .45, 1.1, .62, .7], [18.6, .8, -33.6, .8, 1.0, .5, .62], [24.2, 0, -31.2, H, 1.6, .9, 1.0], [14.0, 0, -40.8, 0, 1.4, .8, .9], [15.3, 0, -41.0, .1, 1.0, .6, .8], [22.0, 0, -36.6, 1.2, 1.3, .75, .8]], 53); k.at(17.2, 0, -39.4, .5, () => P.jersey(k, 2.4, { seed: .8 })); k.at(23.9, 0, -29.3, .1, () => P.tarpLoad(k, 1.7, 1.2, 1.3, 14));
  bol(24.6, -33.6, -H); bol(20.8, -42.6, PI); bol(16, -42.6, PI); k.at(13.1, 0, -39, H, () => P.cabinet(k, 1.0, 1.5, .5, { seed: 4 }));
  k.at(EXTRACT.x, 0, -43.1, () => { k.push({ mat: 'steel' }); k.bbox(-.45, .55, 0, .07, 1.5, .07, .01); k.bbox(.45, .55, 0, .07, 1.5, .07, .01); k.bbox(0, 2.0, -.0, 1.05, .08, .08, .01); k.cyl([0, 2.0, 0], [0, 2.0, -.9], .035, .035, 8); k.pop(); k.push({ mat: 'fabric', tint: [.6, .6, .55] }); k.tube([[0, 1.95, -.75], [0, .5, -.8], [.05, -3, -.85], [0, -8, -.9]], .014, 6); k.lathe([[.14, .0], [.14, .22], [.1, .24], [.1, .0]].map(p => [p[0], p[1]]), 12); k.pop(); });

  // ================= INTERIORS ====================================================================================================
  // --- lobby: check-in desk, stairs up to the office ---
  k.at(8.8, 0, -3.1, () => { k.push({ mat: 'metalDark', tint: [1.1, 1.05, 1] }); k.bbox(0, 0, .3, 2.6, 1.08, .12, .015, { sub: .5 }); k.bbox(0, 1.06, .16, 2.75, .05, .5, .012, { sub: .5 }); k.set({ mat: 'cabinet', tint: [.7, .7, .74] }); k.bbox(0, .7, -.1, 2.6, .04, .72, .01, { sub: .5 }); for (const s of [-1, 1]) k.bbox(s * 1.27, 0, -.05, .05, .74, .8, .01); k.pop(); k.at(-.5, .74, -.12, PI, () => { P.monitor(k, .5, .3, 'scrLog'); k.at(0, 0, .28, () => P.keyboard(k)); }); k.at(.55, .74, -.1, PI, () => P.radioUnit(k)); k.at(.95, .74, -.2, () => P.mug(k, [.3, .32, .36])); k.at(-.95, 1.11, .15, () => P.binders(k, 3, 5)); }); k.collide(8.8, 0, -3.0, 2.75, 1.1, .85, { surf: 'metal', tag: 'desk', vault: true }); k.at(8.6, 0, -4.1, .5, () => P.officeChair(k));
  k.at(6.4, 0, -6.15, -H, () => P.stairs(k, 20, .18, .275, 1.2, { rail: [-1] })); k.walk(6.4, -6.8, 11.9, -5.5, 0, UP, 'x', 'metal'); k.collide(9.6, 0, -5.52, 3.9, 1.0, .06, { surf: 'metal', sight: false, shot: false, cam: false }); k.collide(10.6, 0, -5.52, 2.4, 2.4, .06, { surf: 'metal', sight: false, shot: false, cam: false });
  P.railing(k, [[6.35, UP, -5.45], [11.9, UP, -5.45]], { step: 1.4, kick: 1 }); P.railing(k, [[6.35, UP, -6.75], [6.35, UP, -5.45]], { step: 1.3, kick: 1 });
  k.at(.62, 0, -2.2, H, () => { P.bench(k, 1.9); }); k.at(.4, 1.5, -4.4, H, () => P.sign(k, 'signNoEntry', .56, .21)); k.at(.7, 0, -5.9, H, () => P.cabinet(k, .8, 1.9, .45, { seed: 12, panel: false })); k.at(1.6, 0, -.75, PI, () => P.crate(k, .9, .55, .55)); decal(k, 'grime', [6.5, .25, -.4], [-1, 0, 0], [0, 1, 0], 11, .5, { nu: 8 }); P.pipe(k, [[.6, 2.95, -.7], [6.1, 2.95, -.7]], .045); P.pipe(k, [[.6, 3.05, -.95], [6.1, 3.05, -.95]], .035); k.at(2.0, 1.5, -6.8, 0, () => P.alarmPanel(k)); decal(k, 'paper3', [1.2, 1.55, -6.8], [1, 0, 0], [0, 1, 0], .42, .3, { nu: 1, nv: 1 }); k.at(3.45, 1.7, -6.8, () => P.sign(k, 'signMaint', .46, .115)); k.at(12.6, .2, -1.6, -H, () => P.vent(k, .9, .5));
  k.at(11.6, 0, -.8, PI, () => P.lockerBody(k)); k.at(12.1, 0, -.8, PI, () => P.lockerBody(k));
  // --- corridor (ref 12) ---
  P.pipe(k, [[3.12, 2.9, -7.25], [3.12, 2.9, -14.95]], .07); P.pipe(k, [[3.12, 2.68, -7.25], [3.12, 2.68, -14.95]], .05); P.pipe(k, [[3.35, 3.0, -7.25], [3.35, 3.0, -14.95]], .04); P.pipe(k, [[3.08, 0, -8.1], [3.08, 2.6, -8.1]], .06); P.cableTray(k, [5.35, 2.86, -7.3], [5.35, 2.86, -14.9], .42); k.at(5.62, 0, -12.7, -H, () => P.cabinet(k, .8, 1.95, .46, { seed: 31, sign: 'warnHV' })); k.at(3.14, 0, -10.6, H, () => P.cabinet(k, .7, 1.7, .4, { seed: 32 })); decal(k, 'grime', [2.9, .25, -11], [0, 0, -1], [0, 1, 0], 7.4, .5, { nu: 6 }); decal(k, 'grime', [5.9, .25, -12.8], [0, 0, 1], [0, 1, 0], 4, .5, { nu: 5 }); k.at(5.9, 1.4, -9.6, -H, () => P.sign(k, 'signLocker', .4, .1)); k.at(3.0, 1.55, -15.0, () => P.sign(k, 'signServer', .5, .125)); k.at(5.45, 1.35, -7.2, PI, () => P.junctionBox(k, .2, .3)); decal(k, 'stain2', [2.9, 1.9, -9.3], [0, 0, -1], [0, 1, 0], .9, 2.2, { nu: 2, nv: 4 }); decal(k, 'arrow', [2.9, 1.5, -12.4], [0, 0, -1], [0, 1, 0], .5, .5, { nu: 1, nv: 1 });
  // --- locker room (ref 14) ---
  for (let i = 0; i < 11; i++) { const x = 12.3 - i * .5; if (i === 6) { k.at(x, 0, -7.48, PI, () => P.lockerBody(k, .46, 2, .52, true)); continue; } k.at(x, 0, -7.48, PI, () => P.lockerBody(k)); } k.collide(9.8, 0, -7.48, 5.6, 2, .54, { surf: 'metal', tag: 'lockers' }); k.marker('openLocker', [9.3, 0, -7.48]); for (let i = 0; i < 6; i++) k.at(6.6, 0, -11.9 - i * .5, H, () => P.lockerBody(k)); k.collide(6.6, 0, -13.15, .54, 2, 3.1, { surf: 'metal', tag: 'lockers' });
  k.at(10.4, 0, -10.6, () => P.bench(k, 2.4)); k.at(10.0, .465, -10.6, .1, () => P.duffel(k)); k.at(11.1, 0, -10.6, () => P.towel(k)); k.at(9.4, .465, -10.55, () => P.bottle(k)); k.at(11.6, 0, -13.6, () => P.bench(k, 1.5)); k.at(11.2, 0, -14.7, () => { k.push({ mat: 'cabinet', tint: [1.4, 1.45, 1.5] }); k.bbox(0, .72, 0, 1.6, .06, .5, .015); k.set({ mat: 'plain', tint: [.42, .44, .46] }); for (const s of [-.38, .38]) k.bbox(s, .7, .02, .5, .12, .36, .03); k.set({ mat: 'brushed' }); for (const s of [-.38, .38]) k.tube([[s, .78, -.18], [s, .98, -.18], [s, .98, -.02]], .012, 6, { round: .04 }); k.pop(); k.collide(0, 0, 0, 1.6, .8, .5, { tag: 'sink' }); }); k.push({ mat: 'glass', tint: [.8, .85, .9], shadow: false }); k.at(11.2, 1.25, -14.97, () => k.quad([-.7, 0, 0], [.7, 0, 0], [.7, .8, 0], [-.7, .8, 0], { n: [0, 0, 1] })); k.pop(); P.pipe(k, [[6.5, 2.98, -14.7], [12.4, 2.98, -14.7]], .06); P.pipe(k, [[6.5, 2.85, -14.5], [12.4, 2.85, -14.5]], .035); P.duct(k, [8.1, 2.85, -14.9], [8.1, 2.85, -8.2], .2); k.at(9.4, 0, -11.9, H, () => P.drain(k, 4.6, .24)); decal(k, 'grime', [9.5, .25, -15.0], [1, 0, 0], [0, 1, 0], 6, .5, { nu: 5 });
  // --- hall (ref 10, 13, 18) ---
  for (const z of [-17.6, -21, -24.4, -27.8]) { P.iBeam(k, [.4, 8.1, z], [12.6, 8.1, z], .55, .22); k.push({ mat: 'steel' }); for (let i = 0; i < 8; i++) { const x = .9 + i * 1.5; k.cyl([x, 7.85, z], [x + .75, 7.3, z], .03, .03, 5, { caps: false }); k.cyl([x + .75, 7.3, z], [x + 1.5, 7.85, z], .03, .03, 5, { caps: false }); } k.cyl([.4, 7.3, z], [12.6, 7.3, z], .045, .045, 6, { caps: false, sub: 1.5 }); k.pop(); }
  for (const x of [3.4, 9.6]) P.iBeam(k, [x, 8.42, -15.4], [x, 8.42, -28.6], .24, .14);
  const column = (x, z, h) => { slabBox(x - .3, 0, z - .3, x + .3, h, z + .3, 'concrete', 'xXzZ'); k.collide(x, 0, z, .6, h, .6, { surf: 'concrete', wall: true }); k.push({ mat: 'metalDark' }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.bbox(x + a * .29, 0, z + b * .29, .05, 1.2, .05, .006, { sub: .6 }); k.pop(); decal(k, 'stain1', [x, h * .5, z + .301], [1, 0, 0], [0, 1, 0], .55, 2.6, { nu: 2, nv: 4 }); };
  column(2.35, -20.3, 8.6); column(2.35, -24.2, 8.6); column(8.9, -23.2, 8.6);
  // gantry
  P.gratingFloor(k, .4, -28.6, 2.05, -15.4, UP); P.gratingFloor(k, 2.05, -17.0, 12.6, -15.4, UP); k.walk(.4, -28.6, 2.05, -15.4, UP, UP, null, 'grate'); k.walk(2.05, -17.0, 12.6, -15.4, UP, UP, null, 'grate'); P.iBeam(k, [2.02, UP - .16, -28.6], [2.02, UP - .16, -17]); P.iBeam(k, [2.02, UP - .16, -17.02], [12.6, UP - .16, -17.02]); for (let z = -18.4; z > -28.6; z -= 2.6) P.iBeam(k, [.4, UP - .16, z], [2.0, UP - .16, z], .2, .12); for (let x = 3.6; x < 12.5; x += 2.6) P.iBeam(k, [x, UP - .16, -15.4], [x, UP - .16, -17], .2, .12); P.railing(k, [[2.03, UP, -28.55], [2.03, UP, -17.03], [10.1, UP, -17.03]], { step: 1.7, kick: 1 }); P.railing(k, [[11.42, UP, -17.03], [12.58, UP, -17.03]], { step: 1.1, kick: 1 });
  k.at(10.76, 0, -22.4, PI, () => P.stairs(k, 20, .18, .27, 1.25)); k.walk(10.1, -22.4, 11.42, -17.0, 0, UP, 'zr', 'grate'); k.collide(10.08, 0, -19.4, .06, 3.2, 4.4, { sight: false, shot: false, cam: false, surf: 'metal' }); k.collide(11.44, 0, -19.4, .06, 3.2, 4.4, { sight: false, shot: false, cam: false, surf: 'metal' });
  k.at(5.6, 0, -19.6, H, () => P.cabinetRow(k, 4, { seed: 3, d: .66 })); k.at(6.28, 0, -19.6, -H, () => { for (let i = 0; i < 4; i++) k.at((i - 1.5) * .9, 0, 0, () => P.cabinet(k, .894, 2, .66, { seed: 40 + i * 3, collide: false, vents: i % 2 })); k.collide(0, 0, 0, 3.6, 2, .7, { tag: 'cabinet' }); }); k.at(8.9, 0, -20.6, -H, () => P.cabinetRow(k, 3, { seed: 14, h: 2.1 })); k.at(.76, 0, -23.8, H, () => P.cabinetRow(k, 3, { seed: 21, h: 1.9, d: .6 }));
  k.at(4.55, 0, -25.6, 0, () => P.generator(k, 'hall3')); P.hangingCables(k, [2.1, 7.9, -17.8], [6.4, 7.6, -19.4], 7, 2.1, 5); P.hangingCables(k, [6.4, 7.6, -19.4], [9.4, 7.9, -21], 5, 1.4, 8); k.push({ mat: 'rubber' }); for (const x of [5.6, 5.9, 6.2]) k.tube([[x, 2.0, -18.6], [x, 7.6, -18.6 + (x - 5.9)]], .05, 8); k.pop(); P.cableTray(k, [2.6, 4.9, -15.65], [12.3, 4.9, -15.65], .4); P.duct(k, [11.6, 6.9, -28.4], [11.6, 6.9, -15.6], .32); P.pipe(k, [[.62, 6.4, -15.6], [.62, 6.4, -28.4]], .09); P.pipe(k, [[.62, 6.7, -15.6], [.62, 6.7, -28.4]], .06);
  P.crateStack(k, [[11.9, 0, -16.1, 0, 1.2, .7, .8], [11.9, .7, -16.1, .05, 1.0, .55, .7], [8.0, 0, -27.95, 0, 1.2, .65, .75], [8.1, .65, -27.95, .04, 1.1, .6, .7], [9.4, 0, -28.0, .02, 1.0, .62, .7], [11.7, 0, -28.0, 0, 1.3, .75, .8], [11.7, .75, -28.0, .06, 1.1, .6, .7], [3.2, 0, -16.0, 0, 1.1, .6, .7]], 67); k.at(2.95, 0, -28.05, () => P.cabinet(k, .9, 1.2, .6, { seed: 77, panel: false })); { const b = CIRCUITS.hall.box; k.at(.4, b.y - .3, b.z, b.yaw, () => P.junctionBox(k, .5, .75, { sign: 'warnHV', led: AMBER })); } { const b = CIRCUITS.alley.box; k.at(12.6, b.y - .3, b.z, b.yaw, () => P.junctionBox(k, .5, .75, { sign: 'warnBolt', led: AMBER })); }
  k.at(12.6, 1.3, -21.4, -H, () => P.alarmPanel(k)); k.at(7.5, 1.05, -28.6, 0, () => P.cardReader(k)); k.at(5.3, 1.6, -28.6, () => P.sign(k, 'signServer', .5, .125)); k.at(.4, 1.7, -17.0, H, () => P.sign(k, 'signMaint', .5, .125)); decal(k, 'num02', [2.35, 1.95, -20.0 + .001], [1, 0, 0], [0, 1, 0], .5, .5, { nu: 1, nv: 1, lift: .006 }); decal(k, 'num04', [7.0, 5.6, -28.6], [1, 0, 0], [0, 1, 0], 2.1, 2.1, { nu: 4, nv: 4 });
  k.at(8.2, 0, -22.35, 0, () => 0); k.at(7.5, 0, -22.2, 0, () => P.drain(k, 9.4, .36)); const hl = (a, b, c, d) => line(a, b, c, d, .1); hl(7.4, -23.4, 12.4, -23.4); hl(7.4, -27.2, 12.4, -27.2); hl(7.4, -23.4, 7.4, -27.2); hl(2.9, -17.3, 9.9, -17.3); for (const [x, z, s, y] of [[4.4, -24.2, 2.2, 1], [9.6, -25.4, 2.6, 2], [7.6, -17.8, 1.8, 4]]) floorDecal(k, 'oil', x, 0, z, s, s, y); for (const [x, y, z, n, w, h, ax] of [[4.6, 4.3, -28.6, 'stain1', 1.2, 4.4, 1], [10.4, 4.2, -28.6, 'stain3', 1.2, 4.6, 1], [6.4, 6.6, -15.4, 'stain2', 1.2, 3, -1], [10.5, 6.8, -15.4, 'stain1', 1.2, 3, -1]]) decal(k, n, [x, y, z], [ax, 0, 0], [0, 1, 0], w, h, { nu: 3, nv: 6 });
  // --- maintenance passage (ref 25/02) ---
  k.at(FUSE.x, 0, FUSE.z, FUSE.yaw, () => P.fuseCage(k, 'fuse')); k.at(-5.48, 0, -21.0, H, () => P.cabinetRow(k, 2, { seed: 5, w: .8, h: 1.95 })); k.at(-5.48, 0, -24.9, H, () => P.cabinetRow(k, 4, { seed: 8, w: .8, h: 1.95 })); k.at(-5.48, 0, -30.9, H, () => P.cabinetRow(k, 2, { seed: 15, w: .8, h: 1.95 }));
  for (const z of [-16.4, -21.6, -25.6, -29.4]) column(-2.1, z, 3.3); P.duct(k, [-1.0, 2.88, -13.6], [-1.0, 2.88, -32.6], .3); P.duct(k, [-1.55, 2.98, -13.6], [-1.55, 2.98, -32.6], .16); for (const [x, y, r] of [[-.28, .5, .09], [-.28, .82, .06], [-.28, 1.1, .045]]) P.pipe(k, [[x, y, -19.6], [x, y, -29.6]], r); k.collide(-.28, 0, -24.6, .5, 1.2, 10, { tag: 'pipes', surf: 'metal' }); P.cableTray(k, [-5.35, 2.95, -13.6], [-5.35, 2.95, -32.6], .5); P.cableTray(k, [-2.75, 2.98, -13.6], [-2.75, 2.98, -32.6], .34); for (const z of [-14.6, -17.6, -20.6, -23.6, -26.6, -29.6, -32]) { k.push({ mat: 'steel' }); k.bbox(-2.95, 3.08, z, 5.6, .06, .06, .006, { sub: 1 }); k.pop(); }
  k.at(-3.7, 0, -23, H, () => P.drain(k, 18.6, .34)); line(-2.75, -14, -2.75, -32.4, .1); P.crateStack(k, [[-1.3, 0, -18.7, H, 1.1, .62, .7], [-1.3, .62, -18.7, H + .06, 1.0, .5, .62], [-.75, 0, -31.9, .1, 1.0, .6, .8], [-3.2, 0, -32.35, 0, 1.2, .65, .7], [1.6, 0, -14.55, 0, 1.2, .62, .65]], 71); k.at(-5.8, 1.1, -13.95, H, () => P.junctionBox(k, .28, .4, { led: [.6, 1, .2] })); k.at(-5.8, 1.35, -14.95, H, () => P.junctionBox(k, .2, .28)); P.conduit(k, [[-5.77, 1.5, -13.95], [-5.77, 2.9, -13.95]]); P.conduit(k, [[-5.77, 1.63, -14.95], [-5.77, 2.9, -14.95]]); decal(k, 'grime', [-5.8, .25, -23], [0, 0, -1], [0, 1, 0], 18, .5, { nu: 10 }); decal(k, 'stain1', [-5.8, 1.7, -19.6], [0, 0, -1], [0, 1, 0], .8, 2.4, { nu: 2, nv: 4 }); k.at(0, 1.65, -29.9, -H, () => P.sign(k, 'signServer', .5, .125)); k.at(0, 1.45, -16.6, -H, () => P.alarmPanel(k)); k.at(-.36, 0, -16.2, -H, () => P.cabinet(k, .8, 1.8, .5, { seed: 91, panel: false })); k.at(2.2, 1.2, -14.98, 0, () => P.junctionBox(k, .3, .42, { sign: 'warnHV' }));
  k.at(-.36, 0, -30.0 + 2.2, -H, () => 0);
  // --- server room (ref 25/03) ---
  for (let i = 0; i < 7; i++) { if (i !== 1) k.at(3.35, 0, -31.0 - i * .84 - (i > 1 ? .3 : 0), H, () => P.rack(k, .82, 2.35, .98, { seed: 100 + i, collide: false })); } k.collide(3.35, 0, -31.0, .98, 2.35, .84, { tag: 'rack' }); k.collide(3.35, 0, -34.66, .98, 2.35, 4.2, { tag: 'rack' }); for (let i = 0; i < 4; i++) k.at(9.9, 0, -30.6 - i * .84, -H, () => P.rack(k, .82, 2.35, .98, { seed: 140 + i, amber: .4, collide: false })); k.collide(9.9, 0, -31.86, .98, 2.35, 3.36, { tag: 'rack' });
  for (let i = 0; i < 2; i++) k.at(9.9, 0, -36.3 - i * .84, -H, () => P.rack(k, .82, 2.35, .98, { seed: 160 + i, amber: .3, collide: false })); k.collide(9.9, 0, -36.72, .98, 2.35, 1.68, { tag: 'rack' }); for (let i = 0; i < 3; i++) k.at(.95, 0, -33.6 - i * .84, H, () => P.rack(k, .82, 2.35, .98, { seed: 180 + i, collide: false })); k.collide(.95, 0, -34.44, .98, 2.35, 2.6, { tag: 'rack' });
  P.gratingFloor(k, 5, -37.2, 8, -30.4, .0); k.push({ mat: 'plain', tint: [.02, .02, .024] }); k.grid([5, -.25, -30.4], [8, -.25, -30.4], [8, -.25, -37.2], [5, -.25, -37.2], 4, 8, { n: [0, 1, 0] }); k.set({ mat: 'steel' }); for (const x of [5, 8]) k.box(x - .04, -.02, -37.2, x + .04, .012, -30.4, 'YxX'); for (const z of [-37.2, -30.4]) k.box(5, -.02, z - .04, 8, .012, z + .04, 'YzZ'); k.set({ mat: 'rubber' }); for (let i = 0; i < 6; i++) k.tube([[5.3 + i * .42, -.16, -30.5], [5.4 + i * .42 + (i % 2) * .2, -.15, -34], [5.3 + i * .42, -.17, -37.1]], .04, 6); k.pop(); k.walk(5, -37.2, 8, -30.4, 0, 0, null, 'grate');
  column(10.45, -34.6, 4.2); k.at(TERMINAL.x, 0, TERMINAL.z, TERMINAL.yaw, () => P.terminal(k, 'srvT')); k.at(6.1, 1.25, -38.2, () => P.windowBand(k, 7, 1.7, 5, 1, { f: .06, d: .16 })); k.at(3.2, .35, -38.0, () => P.vent(k, .8, .4)); k.at(8.9, .35, -38.0, () => P.vent(k, .8, .4)); P.duct(k, [11.4, 3.7, -29.2], [11.4, 3.7, -37.8], .3); P.duct(k, [10.6, 3.85, -29.2], [10.6, 3.85, -37.8], .2); P.cableTray(k, [3.4, 3.1, -29.2], [3.4, 3.1, -37.8], .55); P.cableTray(k, [9.9, 3.1, -29.2], [9.9, 3.1, -37.8], .55); P.cableTray(k, [3.4, 3.35, -31.2], [9.9, 3.35, -31.2], .45); k.at(5.4, 1.05, -29.0, PI, () => P.cardReader(k)); k.at(12.6, 2.35, -33.0, -H, () => P.sign(k, 'signExit', .56, .14)); k.at(12.6, 1.4, -30.6, -H, () => P.alarmPanel(k)); P.crateStack(k, [[12.0, 0, -29.7, 0, 1.0, .6, .8], [12.05, 0, -37.3, H, 1.1, .65, .8], [1.0, 0, -37.4, 0, 1.1, .62, .7]], 81); for (const z of [-31.5, -36]) k.at(4.0, 0, z, () => 0);
  k.light('fixB', { type: 'rect', p: [3.95, 1.3, -33.6], ax: [0, 0, 3.0], ay: [0, .9, 0], dir: [1, 0, 0], power: 1.3 }); k.light('fixB', { type: 'rect', p: [9.3, 1.3, -31.8], ax: [0, 0, 1.6], ay: [0, .9, 0], dir: [-1, 0, 0], power: .9 });
  // booth beyond the window
  k.at(5.6, 0, -39.2, PI, () => { k.push({ mat: 'cabinet', tint: [.6, .6, .64] }); k.bbox(0, .72, 0, 4.6, .05, .8, .01, { sub: .8 }); for (const x of [-2.2, 0, 2.2]) k.bbox(x, 0, 0, .06, .72, .7, .01); k.pop(); for (let i = 0; i < 4; i++) k.at(-1.5 + i * .72, .77, -.15, (i - 1.5) * -.08, () => P.monitor(k, .62, .36, i % 2 ? 'scrPlan' : 'scrCCTV', { emis: 2 })); k.at(1.9, .77, .1, () => P.deskLamp(k, 'fixW', { power: 1 })); k.at(-.3, 0, .75, .4, () => P.officeChair(k, { collide: false })); k.at(1.2, 0, .8, -.3, () => P.officeChair(k, { collide: false })); }); k.at(2.6, 0, -41.0, () => P.cabinetRow(k, 2, { seed: 3 })); k.at(8.6, 0, -41.0, () => P.cabinetRow(k, 3, { seed: 6 })); k.light('scr', { type: 'rect', p: [5.6, 1.15, -39.05], ax: [1.4, 0, 0], ay: [0, .18, 0], dir: [0, .1, -1], power: .8 });
  // --- security office (ref 25/01) ---
  k.at(8.6, UP, 1.95, 0, () => { // desk run under the south glazing, operator faces south-east
    k.push({ mat: 'cabinet', tint: [.62, .6, .58] }); k.bbox(0, .72, 0, 6.6, .05, .95, .012, { sub: .6 }); k.set({ mat: 'metalDark' }); for (const x of [-3.2, -1.1, 1.1, 3.2]) k.bbox(x, 0, .05, .06, .72, .82, .01); k.bbox(0, .1, .42, 6.5, .6, .03, .006, { sub: .9 }); k.pop(); k.at(-2.4, 0, -.05, PI, () => P.drawerUnit(k)); k.at(2.2, 0, -.05, PI, () => P.drawerUnit(k)); k.collide(0, 0, .02, 6.6, .77, .95, { surf: 'metal', tag: 'desk', vault: false });
    k.at(-.35, .77, .12, PI, () => P.monitor(k, .86, .42, 'scrCCTV', { emis: 2.1 })); k.at(-1.15, .77, .1, PI - .35, () => P.monitor(k, .56, .36, 'scrPlan', { emis: 1.9 })); k.at(-.4, .77, -.24, PI, () => P.keyboard(k)); k.at(1.55, .77, .05, PI + .5, () => P.deskLamp(k, 'offD', { power: 2 })); k.at(.95, .77, -.12, () => P.mug(k)); k.at(.55, .77, .1, PI, () => P.radioUnit(k)); k.at(2.1, .77, .18, PI, () => P.binders(k, 5, 3)); k.at(-2.2, .77, .1, PI + .1, () => P.radioUnit(k)); k.push({ mat: 'plain', tint: [.55, .53, .48] }); k.at(.62, .77, -.28, .3, () => k.bbox(0, 0, 0, .21, .012, .29, .003)); k.at(1.25, .77, -.28, -.2, () => k.bbox(0, 0, 0, .21, .006, .29, .002)); k.pop(); decal(k, 'paper2', [1.25, .777, -.28], [1, 0, 0], [0, 0, -1], .2, .28, { nu: 1, nv: 1 }); });
  k.marker('intel1', [10.6, UP + .79, 1.72]); k.light('scr', { type: 'rect', p: [8.25, UP + 1.0, 1.95], ax: [.6, 0, 0], ay: [0, .2, 0], dir: [0, .1, -1], power: .7 }); k.at(8.2, UP, .95, 2.7, () => P.officeChair(k)); k.at(10.9, UP, .7, 1.9, () => P.officeChair(k));
  k.at(2.15, UP, -3.2, H, () => P.cabinetRow(k, 3, { seed: 51, h: 1.9, d: .5 })); k.at(2.1, UP, -5.9, H, () => P.drawerUnit(k, .5, 1.3, .55, 4)); k.at(12.2, UP, -2.6, -H, () => { k.push({ mat: 'cabinet', tint: [.62, .6, .58] }); k.bbox(0, .72, 0, 2.6, .05, .7, .01, { sub: .6 }); for (const s of [-1, 1]) k.bbox(s * 1.25, 0, 0, .05, .72, .66, .01); k.pop(); k.at(-.6, .77, -.05, () => P.monitor(k, .5, .32, 'scrLog', { emis: 1.6 })); k.at(.2, .77, -.1, () => P.binders(k, 6, 9)); k.at(.9, .77, 0, .2, () => P.radioUnit(k)); k.collide(0, 0, 0, 2.6, .77, .7, { tag: 'desk' }); });
  k.at(5.7, UP, -2.6, .15, () => { k.push({ mat: 'cabinet', tint: [.6, .58, .56] }); k.bbox(0, .72, 0, 1.9, .05, 1.0, .012, { sub: .5 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.bbox(a * .85, 0, b * .42, .05, .72, .05, .008); k.pop(); decal(k, 'blueprint', [-.2, .771, .05], [1, 0, 0], [0, 0, -1], 1.0, .7, { nu: 2, nv: 2 }); k.at(.62, .77, -.2, () => P.mug(k, [.3, .35, .4])); k.at(.55, .77, .22, .5, () => P.binders(k, 1, 4)); k.collide(0, 0, 0, 1.9, .77, 1, { tag: 'table', vault: true }); }); k.at(6.6, UP, -3.9, .8, () => P.officeChair(k)); k.at(1.8, UP + 1.3, -1.6, H, () => P.sign(k, 'blueprint', 1.2, .84)); k.at(9.0, UP + 1.45, -6.8, 0, () => P.sign(k, 'signSecurity', .7, .175)); P.duct(k, [2.4, 6.08, -6.5], [2.4, 6.08, 2.3], .17); P.cableTray(k, [12.1, 6.1, -6.5], [12.1, 6.1, 2.3], .4); k.at(3.4, UP + 1.35, -6.8, () => P.junctionBox(k, .3, .42, { led: [.3, 1, .4] })); k.at(3.0, UP, 2.1, 0, () => P.crate(k, .9, .5, .55)); k.marker('cctvTerminal', [8.25, UP + .8, 1.9]);
  // --- upper corridor ---
  P.pipe(k, [[3.1, 6.1, -7.3], [3.1, 6.1, -14.9]], .06); P.cableTray(k, [5.45, 6.08, -7.3], [5.45, 6.08, -14.9], .4); k.at(5.66, UP, -12.6, -H, () => P.cabinet(k, .8, 1.8, .44, { seed: 61 })); k.at(3.12, UP, -9.6, H, () => P.cabinet(k, .8, 1.1, .4, { seed: 62, panel: false })); decal(k, 'grime', [2.9, UP + .25, -11], [0, 0, -1], [0, 1, 0], 7.4, .5, { nu: 6 }); k.at(5.9, UP + 1.4, -9.8, -H, () => P.sign(k, 'signSecurity', .5, .125)); decal(k, 'num07', [2.9, UP + 1.6, -13.4], [0, 0, -1], [0, 1, 0], .6, .6, { nu: 1, nv: 1 });
  // switches
  for (const c of Object.values(CIRCUITS)) if (c.sw) { const n = [Math.sin(c.sw.yaw), Math.cos(c.sw.yaw)]; k.at(c.sw.x - n[0] * .02, c.sw.y, c.sw.z - n[1] * .02, c.sw.yaw, () => P.lightSwitch(k)); }
  for (const c of CCTV) k.at(c.x, c.y, c.z - 0, c.yaw, () => P.cctvMount(k));

  // ================= MID-GROUND: rest of the relay complex, dish, masts =============================================================
  const litBlock = (x, y, z, w, h, d, o = {}) => { slabBox(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, 'concrete', 'xXzZ'); slabBox(x - w / 2, y + h - .02, z - d / 2, x + w / 2, y + h, z + d / 2, 'roof', 'Y'); const r = rng(Math.round(x * 13 + z * 7 + 999)); k.push({ mat: 'concrete' }); k.bbox(x, y + h, z, w + .3, .45, d + .3, .03, { sub: 3 }); k.pop(); for (const f of o.win || []) { const [face, u0, u1, v0, v1, n] = f; const L = (u1 - u0) / n; for (let i = 0; i < n; i++) { const lit = r() < (o.lit ?? .7); const a = u0 + i * L + L * .06, b = u0 + (i + 1) * L - L * .06; k.push(lit ? { mat: 'emissive', tint: V.mul([1, .6, .25], r.range(.7, 1.1)), emis: r.range(.5, 1.5), group: -1, shadow: false } : { mat: 'plain', tint: [.02, .025, .035] }); const zf = z + d / 2 + .03, xf = x - w / 2 - .03; if (face === 'Z') k.quad([x + a, y + v0, zf], [x + b, y + v0, zf], [x + b, y + v1, zf], [x + a, y + v1, zf], { n: [0, 0, 1] }); else k.quad([xf, y + v0, z + a], [xf, y + v0, z + b], [xf, y + v1, z + b], [xf, y + v1, z + a], { n: [-1, 0, 0] }); k.pop(); } } };
  k.set({ density: 3 });
  litBlock(68, -9, -12, 30, 10.5, 30, { win: [['x', -14, 14, 7.0, 8.6, 14], ['x', -14, 14, 3.4, 5.0, 14], ['Z', -14, 14, 7.0, 8.6, 14]] }); k.set({ density: 17 });
  k.at(68, 1.5, -12, () => { k.push({ mat: 'concrete' }); k.lathe([[7.4, 0], [7.4, 2.6], [7.0, 2.9], [0, 2.9]], 32); k.pop(); k.push({ mat: 'emissive', tint: [1, .62, .27], emis: 1.4, group: -1, shadow: false }); for (let i = 0; i < 26; i++) { if (i % 5 === 3) continue; const a = i / 26 * PI * 2, b = (i + .72) / 26 * PI * 2, r = 7.43; k.quad([Math.cos(b) * r, .9, Math.sin(b) * r], [Math.cos(a) * r, .9, Math.sin(a) * r], [Math.cos(a) * r, 2.0, Math.sin(a) * r], [Math.cos(b) * r, 2.0, Math.sin(b) * r]); } k.pop(); k.at(0, 2.9, 0, () => P.dishMount(k, 11.5)); }); k.marker('dish', [68, 15.9, -12]);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + .2; k.light('fixW', { type: 'spot', p: [68 + Math.cos(a) * 6.4, 4.7, -12 + Math.sin(a) * 6.4], dir: V.norm([-Math.cos(a) * .5, 1, -Math.sin(a) * .5]), r: .25, power: 95, cos0: .8, cos1: .1, range: 26 }); }
  k.set({ density: 3 }); litBlock(44, -9, -34, 16, 12, 13, { win: [['x', -5.5, 5.5, 7.6, 9.4, 6], ['Z', -7, 7, 7.6, 9.4, 8]] }); litBlock(50, -10, 12, 13, 7, 11, { win: [['x', -4.6, 4.6, 3.6, 5.2, 5]], lit: .5 }); litBlock(88, -10, -44, 24, 14, 16, { win: [['x', -7, 7, 9, 11, 7], ['Z', -11, 11, 9, 11, 9]] }); litBlock(30, -7, -52, 14, 9, 11, { win: [['Z', -6, 6, 5, 6.8, 6], ['x', -4.6, 4.6, 5, 6.8, 5]] }); litBlock(38, -9, -8, 9, 6.6, 8, { win: [['x', -3.2, 3.2, 3.5, 5, 4]], lit: .6 }); k.set({ density: 17 });
  for (const [x, y, z, h, w] of [[53, -8, -36, 36, 2.6], [98, -9, 2, 46, 3], [40, -8, -62, 34, 2.4], [84, -8, 26, 34, 2.4]]) k.at(x, y, z, .4, () => P.mast(k, h, w, w * .32, { r: .12 }));
  // slope below the site
  k.push({ mat: 'ground', tint: [.5, .55, .6] }); k.grid([14, 0, 60], [150, 0, 60], [150, 0, -90], [14, 0, -90], 34, 34, { n: [0, 1, 0], disp: p => { const e = Math.max(0, Math.min(1, (p[0] - 24) / 40)); return [p[0], -1.2 - e * 9 - Math.max(0, p[0] - 90) * .2 + Math.sin(p[0] * .2) * .6 + Math.cos(p[2] * .17) * .7, p[2]]; } }); k.grid([-90, 0, 90], [40, 0, 90], [40, 0, 33.5], [-90, 0, 33.5], 26, 12, { n: [0, 1, 0], disp: p => [p[0], .4 + (p[2] - 33) * .12 + Math.sin(p[0] * .3) * .5, p[2]] }); k.grid([-100, 0, 40], [-29.8, 0, 40], [-29.8, 0, -90], [-100, 0, -90], 16, 26, { n: [0, 1, 0], disp: p => [p[0], 4.3 + (-29.8 - p[0]) * .22 + Math.sin(p[2] * .3) * .7, p[2]] }); k.pop();
  const rt = rng(4242); k.push({ mat: 'leaves' }); const blob = (x, y, z, s) => { for (let i = 0; i < 9; i++) { const a = rt() * 6.28, hh = rt(); const c = [x + Math.cos(a) * s * .5 * (1 - hh * .7), y + hh * s * 1.5 + s * .3, z + Math.sin(a) * s * .5 * (1 - hh * .7)], u = [Math.cos(a + 1.57), 0, Math.sin(a + 1.57)], ss = s * (1.05 - hh * .5); k.push({ tint: V.mul([.5, .56, .62], rt.range(.5, 1)) }); const q = rt.int(0, 1) * .5, w = rt.int(0, 1) * .5; k.quad(V.add(c, [-u[0] * ss / 2, -ss / 2, -u[2] * ss / 2]), V.add(c, [u[0] * ss / 2, -ss / 2, u[2] * ss / 2]), V.add(c, [u[0] * ss / 2, ss / 2, u[2] * ss / 2]), V.add(c, [-u[0] * ss / 2, ss / 2, -u[2] * ss / 2]), { uv: [[q, w + .5], [q + .5, w + .5], [q + .5, w], [q, w]] }); k.pop(); } };
  for (let i = 0; i < 70; i++) { const s = rt.range(3, 5.5); const m = i % 5; const p = m < 2 ? [rt.range(-60, -24), rt.range(-60, 34)] : m === 2 ? [rt.range(-40, 36), rt.range(35, 60)] : [rt.range(26, 60), rt.range(-60, 50)]; if (p[0] > 34 && Math.abs(p[1] + 12) < 24) continue; const y = p[0] < -29 ? 4 + (-29.8 - p[0]) * .22 : p[1] > 34 ? .5 + (p[1] - 33) * .12 : p[0] > 24 ? -1.2 - Math.min(1, (p[0] - 24) / 40) * 9 : .8; blob(p[0], y - .5, p[1], s); } k.pop();

  // ================= DYNAMIC OBJECTS ===================================================================================================
  k.object('dish', () => P.dishReflector(k, 10.5)); k.object('cctv', () => P.cctvHead(k)); k.object('cctvLed', () => P.cctvLed(k)); k.object('lockerDoor', () => { k.at(.22, 0, -.009, () => P.lockerDoor(k, .46, 2.0, 0)); k.at(.22, 0, -.009, PI, () => P.lockerDoor(k, .46, 2.0, -.018)); });
  k.object('screenOn', () => P.terminalScreen(k, true)); k.object('screenOff', () => P.terminalScreen(k, false)); k.object('beacon', () => { k.push({ mat: 'emissive', tint: [1, .1, .06], emis: 14, group: -1 }); k.sphere([0, 0, 0], .3, 8, 6); k.pop(); }); k.object('intel', () => { k.push({ mat: 'plain', tint: [.62, .52, .36] }); k.bbox(0, 0, 0, .24, .014, .32, .003); k.set({ tint: [.8, .78, .72] }); k.at(.012, .013, .008, .06, () => k.bbox(0, 0, 0, .21, .004, .29, .001)); k.pop(); decal(k, 'paper1', [.012, .0175, .008], [1, 0, 0], [0, 0, -1], .2, .28, { nu: 1, nv: 1 }); }); k.object('keycard', () => { k.push({ mat: 'plain', tint: [.75, .78, .8] }); k.bbox(0, 0, 0, .086, .004, .054, .001); k.set({ tint: [1, .45, .05] }); k.box(-.043, .0041, -.018, .043, .0045, -.006, 'Y'); k.pop(); });
  titleRoof(k); room(k); gear(k);
  k.marker('openLockerDoor', [9.3 - .23, 0, -7.74]);
  return k;
}
