// Prop library. Local space: origin at floor centre, front faces +Z, metres.
import { V, rng } from './kit.mjs';
import { DECALS, ATLAS } from './decals.mjs';
const PI = Math.PI, TAU = PI * 2;
export const WARM = [1, .56, .2], AMBER = [1, .5, .13], TUNG = [1, .66, .34], COOL = [.62, .8, 1], RED = [1, .08, .05], GREEN = [.25, 1, .45];

// ---- decal helper: rectangle on plane (o + u*w, v*h), lifted slightly --------------------
export function decal(k, name, o, u, v, w, h, opt = {}) {
  const d = DECALS[name]; const n = V.cross(u, v); const P = (a, b) => V.add(V.add(o, V.mul(n, opt.lift ?? .004)), V.add(V.mul(u, (a - .5) * w), V.mul(v, (b - .5) * h)));
  const e = .5 / ATLAS; let u0 = d.x / ATLAS + e, u1 = (d.x + d.w) / ATLAS - e, v0 = d.y / ATLAS + e, v1 = (d.y + d.h) / ATLAS - e; if (opt.flip) [u0, u1] = [u1, u0];
  k.push({ mat: 'decal', lm: 'vtx', tint: opt.tint || [1, 1, 1], shadow: false, emis: opt.emis || 0, group: opt.group ?? -1 });
  const nu = opt.nu || Math.max(1, Math.min(6, Math.round(w / .6))), nv = opt.nv || Math.max(1, Math.min(6, Math.round(h / .6)));
  k.grid(P(0, 0), P(1, 0), P(1, 1), P(0, 1), nu, nv, { n, uv: [[u0, v1], [u1, v0]] });
  k.pop();
}
const FL = { u: [1, 0, 0], v: [0, 0, -1] }; // floor decal axes
export const floorDecal = (k, name, x, y, z, w, h, yaw = 0, opt) => k.at(x, y, z, yaw, () => decal(k, name, [0, 0, 0], FL.u, FL.v, w, h, { lift: .006, ...opt }));

// ---- lamps ------------------------------------------------------------------------------------
// fluorescent batten. local: hangs at origin, shines down (-Y), long axis X
export function tubeLamp(k, g, o = {}) {
  const L = o.len || 1.2, col = o.color || WARM; const gi = k.groupId(g);
  k.push({ mat: 'metalDark', tint: [.8, .8, .82] });
  k.bbox(0, .0, 0, L + .1, .05, .13, .012, { sub: .6 });
  k.poly([[-L / 2 - .05, 0, .065], [-L / 2 - .05, 0, -.065], [-L / 2 - .05, -.05, -.05], [-L / 2 - .05, -.05, .05]].reverse()); k.poly([[L / 2 + .05, 0, .065], [L / 2 + .05, 0, -.065], [L / 2 + .05, -.05, -.05], [L / 2 + .05, -.05, .05]]);
  k.pop();
  k.push({ mat: 'emissive', tint: col, emis: o.emis ?? 9, group: gi, shadow: false });
  k.cyl([-L / 2, -.022, 0], [L / 2, -.022, 0], .02, .02, 8, { caps: false, rings: 3 });
  k.set({ emis: (o.emis ?? 9) * .16 }); k.quad([-L / 2 - .04, -.002, -.06], [L / 2 + .04, -.002, -.06], [L / 2 + .04, -.002, .06], [-L / 2 - .04, -.002, .06], { n: [0, -1, 0] });
  k.pop();
  if (o.stem) { k.push({ mat: 'steel' }); for (const s of [-.35, .35]) k.cyl([L * s, .05, 0], [L * s, .05 + o.stem, 0], .008, .008, 5, { caps: false }); k.pop(); }
  k.light(g, { type: 'rect', p: [0, -.06, 0], ax: [L / 2, 0, 0], ay: [0, 0, .04], dir: [0, -1, 0], power: o.power ?? 5, omni: .25, breakable: o.breakable !== false, lamp: true });
}
// wall-mounted angled batten above doors: mounted on wall plane z=0, facing +Z and down
export function doorLamp(k, g, o = {}) { k.push(); k.push({ mat: 'metalDark' }); k.bbox(0, -.02, .05, .3, .07, .1, .01); k.pop(); k.move(0, 0, .13); k.rx(-(o.tilt ?? .5)); tubeLamp(k, g, { len: o.len || .9, ...o }); k.pop(); }
// caged bulkhead lamp on a wall bracket, wall plane z=0
export function cageLamp(k, g, o = {}) {
  const gi = k.groupId(g), col = o.color || TUNG;
  k.push({ mat: 'steel', tint: [1.1, 1.1, 1.1] });
  k.bbox(0, .02, .04, .12, .2, .06, .012); k.tube([[0, .16, .06], [0, .19, .16], [0, .12, .2]], .014, 6, { round: .05 });
  k.at(0, 0, .2, () => { k.lathe([[.0, .13], [.055, .13], [.075, .09], [.075, .06], [.065, .05]].reverse().map(p => p), 12); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a), s = Math.sin(a); k.tube([[c * .066, .055, s * .066], [c * .07, -.05, s * .07], [c * .03, -.115, s * .03], [0, -.12, 0]], .0045, 4); } k.push(); for (const y of [.0, -.055]) { const p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * TAU; p.push([Math.cos(a) * .071, y, Math.sin(a) * .071]); } k.tube(p, .004, 4); } k.pop(); });
  k.pop();
  k.push({ mat: 'emissive', tint: col, emis: o.emis ?? 10, group: gi, shadow: false }); k.sphere([0, -.02, .2], .05, 10, 7, 1.35); k.pop();
  k.light(g, { type: 'sphere', p: [0, -.02, .2], r: .06, power: o.power ?? 3.2, breakable: o.breakable !== false, lamp: true });
}
export function floodLight(k, g, o = {}) { // on a pole or wall, aims along +Z, tilted down
  const gi = k.groupId(g), col = o.color || COOL; k.push(); k.rx(o.tilt ?? .5); k.push({ mat: 'metalDark' }); k.bbox(0, -.12, -.06, .36, .26, .12, .02); for (let i = -3; i <= 3; i++) k.box(i * .045 - .004, -.1, -.16, i * .045 + .004, .12, -.115); k.pop();
  k.push({ mat: 'emissive', tint: col, emis: o.emis ?? 12, group: gi, shadow: false }); k.quad([-.15, -.1, .003], [.15, -.1, .003], [.15, .12, .003], [-.15, .12, .003], { n: [0, 0, 1] }); k.pop();
  k.light(g, { type: 'spot', p: [0, 0, .06], dir: [0, 0, 1], r: .1, power: o.power ?? 30, cos0: o.cos0 ?? .82, cos1: o.cos1 ?? .45, breakable: o.breakable !== false, lamp: true }); k.pop();
}

// ---- military transport crate ----------------------------------------------------------------
export function crate(k, w = 1.1, h = .55, d = .62, o = {}) {
  const r = o.rng || rng(Math.round(w * 977 + h * 331 + d * 77)); const t = o.tint || [1, 1, 1];
  k.push({ mat: 'crate', tint: t, uvo: [r(), r()] });
  const lid = h * .3, b = .022, N = { faces: 'xXYzZ' };
  k.bbox(0, .03, 0, w, h - lid - .035, d, b, { sub: .5, faces: 'xXzZ' }); k.bbox(0, h - lid + .005, 0, w + .012, lid - .005, d + .012, b, { sub: .5, faces: 'xXYzZ' });
  k.set({ tint: V.mul(t, .72) });
  k.bbox(0, h - lid - .012, 0, w + .03, .03, d + .03, .008, { sub: 9 });  // seam band
  k.box(-w / 2 + .05, 0, -d / 2 + .04, w / 2 - .05, .05, d / 2 - .04, 'xXzZ');
  k.set({ tint: V.mul(t, .92) });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.bbox(sx * (w / 2 - .035), .035, sz * (d / 2 + .004), .06, h - lid - .055, .02, .006, { sub: 9, faces: sz > 0 ? 'xXZ' : 'xXz' }); k.bbox(sx * (w / 2 - .035), h - lid + .02, sz * (d / 2 + .008), .06, lid - .035, .02, .006, { sub: 9, faces: sz > 0 ? 'xXZ' : 'xXz' }); }
  const ribs = Math.max(1, Math.round(w / .38)); for (let i = 1; i < ribs; i++) { const x = -w / 2 + w * i / ribs; for (const sz of [-1, 1]) k.bbox(x, .045, sz * (d / 2 + .003), .035, h - lid - .075, .018, .005, { sub: 9, faces: sz > 0 ? 'xXZ' : 'xXz' }); k.bbox(x, h - .012, 0, .04, .02, d - .08, .005, { sub: 9, faces: 'xXY' }); }
  for (const sx of [-1, 1]) k.bbox(sx * w * .28, h - .01, 0, .05, .018, d * .8, .006, { sub: 9, faces: 'xXYzZ' });
  // latches and handles
  k.set({ mat: 'galv', tint: [.62, .62, .64] });
  const nl = w > .7 ? 2 : 1; for (let i = 0; i < nl; i++) { const x = nl === 2 ? (i ? 1 : -1) * w * .3 : 0; for (const sz of [1, -1]) k.at(x, h - lid, sz * (d / 2 + .02), sz > 0 ? 0 : PI, () => { k.bbox(0, -.075, .004, .075, .13, .016, .005, { faces: 'xXYyZ' }); k.bbox(0, -.05, .014, .045, .075, .014, .005, { faces: 'xXYyZ' }); }); }
  k.set({ mat: 'rubber', tint: [1, 1, 1] });
  for (const sx of [-1, 1]) k.at(sx * (w / 2 + .012), h * .42, 0, sx > 0 ? PI / 2 : -PI / 2, () => { k.bbox(0, -.045, .002, .2, .09, .012, .004, { faces: 'xXYyZ' }); k.tube([[-.075, .02, .008], [-.066, 0, .035], [.066, 0, .035], [.075, .02, .008]], .009, 5); });
  k.pop();
  if (o.label !== false) decal(k, r() > .5 ? 'label1' : 'label3', [w * .12, (h - lid) * .5, d / 2 + .0], [1, 0, 0], [0, 1, 0], .13, .09, { lift: .006, nu: 1, nv: 1 });
  if (o.collide !== false) k.collide(0, 0, 0, w, h, d, { surf: 'metal', vault: h <= 1.15, tag: 'crate' });
}
export function crateStack(k, spec, seed = 1) { // [[x,y,z,yaw,w,h,d],...]
  const r = rng(seed); for (const [x, y, z, yaw, w, h, d] of spec) k.at(x, y, z, yaw, () => crate(k, w, h, d, { rng: r, tint: V.mul([1, 1, 1], r.range(.82, 1.12)) }));
}
export function woodPallet(k, w = 1.2, d = 1.0) { k.push({ mat: 'wood', uvo: [.3, .7] }); for (let i = 0; i < 6; i++) k.bbox(-w / 2 + (i + .5) * w / 6, .11, 0, w / 6 - .03, .025, d, .004, { sub: .7 }); for (const x of [-1, 0, 1]) { for (const z of [-1, 0, 1]) k.bbox(x * (w / 2 - .06), .025, z * (d / 2 - .06), .1, .085, .1, .004); k.bbox(x * (w / 2 - .06), 0, 0, .1, .025, d, .004); } k.pop(); }
export function tarpLoad(k, w = 1.9, h = 1.15, d = 1.4, seed = 3) {
  const r = rng(seed), ph = [r() * 9, r() * 9, r() * 9]; woodPallet(k, w * .96, d * .96); if (w > 1.5) k.at(0, 0, 0, () => 0);
  const y0 = .14; const wob = (a, b, s) => Math.sin(a * 5.1 + ph[0] + Math.sin(b * 3.3 + ph[1])) * .5 + Math.sin(b * 7.7 + a * 2.3 + ph[2]) * .3 + Math.sin(a * 13 + b * 9) * .12;
  k.push({ mat: 'tarp', tint: [1, 1, 1] }); const N = 12;
  const side = (ax, az, bx, bz) => k.grid([ax, y0, az], [bx, y0, bz], [bx * .94, h, bz * .94], [ax * .94, h, az * .94], N, 8, { disp: (p, s, t, n) => { const fold = Math.sin(s * 34 + ph[0] + Math.sin(t * 3) * .8) * .016 * (1.1 - t); const sag = wob(s * 3, t * 2) * .03; const e = Math.min(s, 1 - s) * 8; const rnd = e < 1 ? -(1 - e) * (1 - e) * .05 : 0; const top = t > .86 ? -Math.pow((t - .86) / .14, 2) * .05 : 0; return V.add(p, V.add(V.mul(n, fold + sag + rnd + top), [0, t > .86 ? 0 : 0, 0])); } });
  const X = w / 2, Z = d / 2; side(-X, Z, X, Z); side(X, Z, X, -Z); side(X, -Z, -X, -Z); side(-X, -Z, -X, Z);
  k.grid([-X * .94, h, Z * .94], [X * .94, h, Z * .94], [X * .94, h, -Z * .94], [-X * .94, h, -Z * .94], 14, 10, { disp: (p, s, t) => { const e = Math.min(s, 1 - s, t, 1 - t) * 7; const rr = e < 1 ? -(1 - e) * (1 - e) * .05 : 0; return [p[0], p[1] + wob(s * 4, t * 3) * .025 + rr, p[2]]; } });
  k.set({ mat: 'fabric', tint: [1.5, 1.1, .35] }); // straps
  for (const sx of [-.28, .28]) { const x = w * sx; k.tube([[x, y0, Z + .035], [x, h * .9, Z * .97 + .02], [x, h + .02, Z * .86], [x, h + .02, -Z * .86], [x, h * .9, -Z * .97 - .02], [x, y0, -Z - .035]], .018, 5, { round: .08 }); }
  k.set({ mat: 'galv', tint: [.6, .6, .6] }); for (const sx of [-.28, .28]) k.bbox(w * sx, h * .5, Z + .035, .07, .13, .04, .008);
  k.pop(); k.collide(0, 0, 0, w * .98, h, d * .98, { surf: 'fabric', tag: 'tarp' });
}
export function jersey(k, L = 3, o = {}) {
  const H = o.h || .95; const pr = [[-.3, 0], [.3, 0], [.3, .1], [.17, .32], [.1, H], [-.1, H], [-.17, .32], [-.3, .1]];
  k.push({ mat: 'concrete', uvs: .8, uvo: [o.seed || .2, .1] }); k.at(-L / 2, 0, 0, PI / 2, () => k.push());
  k.pop(); // profile along X
  const n = pr.length; for (let i = 0; i < n; i++) { const a = pr[i], b = pr[(i + 1) % n]; if (i === 0) continue; const nn = V.norm([0, a[0] - b[0], b[1] - a[1]].map((q, j) => j === 0 ? 0 : (j === 1 ? -(b[0] - a[0]) : (b[1] - a[1])))); k.grid([-L / 2, a[1], a[0]], [L / 2, a[1], a[0]].slice(), [L / 2, b[1], b[0]], [-L / 2, b[1], b[0]], Math.ceil(L / .4), 1, { n: V.norm([0, -(b[0] - a[0]), b[1] - a[1]]) }); }
  for (const s of [-1, 1]) { const pts = pr.map(p => [s * L / 2, p[1], p[0]]); k.poly(s > 0 ? pts.reverse() : pts, { n: [s, 0, 0] }); }
  k.pop(); const e = Math.hypot(.13, .22), sl = V.norm([0, .22, -.13]);
  if (o.stripes !== false) for (const s of [1, -1]) k.at(0, 0, 0, s > 0 ? 0 : PI, () => { for (let i = 0; i < Math.round(L / 1.5); i++) decal(k, 'stripes', [-L / 2 + (i + .5) * L / Math.round(L / 1.5), .215, .234], [1, 0, 0], sl, L / Math.round(L / 1.5), e * .82, { lift: .004 }); });
  k.collide(0, 0, 0, L, H, .5, { surf: 'concrete', vault: true, tag: 'barrier' });
}
// ---- fences, rails, ladders --------------------------------------------------------------------
export function chainFence(k, L, h = 2.5, o = {}) {
  k.push({ mat: 'steel', tint: [.95, .95, 1] }); const n = Math.max(1, Math.round(L / 2.6));
  for (let i = 0; i <= n; i++) { if (o.skipPost === i) continue; const x = -L / 2 + L * i / n; k.cyl([x, 0, 0], [x, h + .04, 0], .032, .032, 8, { capA: false }); k.sphere([x, h + .05, 0], .04, 8, 4); if (o.barb) k.tube([[x, h, 0], [x, h + .32, -.26]], .014, 5); }
  k.cyl([-L / 2, h, 0], [L / 2, h, 0], .021, .021, 6, { caps: false, sub: 1.2 }); k.cyl([-L / 2, .08, 0], [L / 2, .08, 0], .016, .016, 5, { caps: false, sub: 1.2 });
  if (o.barb) for (let j = 0; j < 3; j++) { const y = h + .1 + j * .1, z = -.09 - j * .08; k.cyl([-L / 2, y, z], [L / 2, y, z], .005, .005, 3, { caps: false, sub: 2 }); }
  k.pop(); k.push({ mat: 'chain', shadow: true }); k.grid([-L / 2, .06, 0], [L / 2, .06, 0], [L / 2, h, 0], [-L / 2, h, 0], Math.ceil(L / .9), 3, { n: [0, 0, 1] }); k.pop();
  if (o.collide !== false) k.collide(0, 0, 0, L, h, .08, { surf: 'metal', sight: false, shot: false, tag: 'fence', cam: false, cover: false });
}
export function railing(k, pts, o = {}) { // handrail along polyline [x,y,z]
  const H = o.h || 1.05, r = o.r || .021; k.push({ mat: o.mat || 'steel', tint: o.tint || [1, 1, 1] });
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], L = V.len(V.sub(b, a)), n = Math.max(1, Math.round(L / (o.step || 1.5)));
    for (let j = (i ? 1 : 0); j <= n; j++) { const p = V.lerp(a, b, j / n); k.cyl(p, [p[0], p[1] + H, p[2]], r, r, 6, { caps: false }); if (o.feet !== false) k.bbox(p[0], p[1], p[2], .09, .012, .09, .003); }
    for (const f of o.bars || [1, .52]) k.cyl([a[0], a[1] + H * f, a[2]], [b[0], b[1] + H * f, b[2]], r, r, 6, { sub: 1 });
    if (o.kick) { const d = V.norm(V.sub(b, a)); const q = [-d[2] * .004, 0, d[0] * .004]; k.quad(V.add(a, q), V.add(b, q), V.add([b[0], b[1] + .1, b[2]], q), V.add([a[0], a[1] + .1, a[2]], q)); k.quad(b, a, [a[0], a[1] + .1, a[2]], [b[0], b[1] + .1, b[2]]); }
    if (o.collide !== false) { const c = V.lerp(a, b, .5); const flat = Math.hypot(b[0] - a[0], b[2] - a[2]); k.collide(c[0], Math.min(a[1], b[1]), c[2], flat, H + Math.abs(b[1] - a[1]), .08, { yaw: Math.atan2(-(b[2] - a[2]), b[0] - a[0]), sight: false, shot: false, cam: false, cover: false, tag: 'rail', surf: 'metal' }); }
  }
  k.pop();
}
export function ladder(k, h, o = {}) { // against wall plane z=0, climbs +Y, rungs along X
  k.push({ mat: 'yellow', tint: o.tint || [1, 1, 1] }); const w = .46, zz = .17, top = h + (o.over ?? 1.0);
  for (const s of [-1, 1]) { k.bbox(s * w / 2, .0, zz, .05, top, .022, .005, { sub: .6 }); for (let y = .5; y < h; y += 1.3) k.bbox(s * w / 2, y, zz / 2, .04, .05, zz, .005); if (o.over !== 0) k.tube([[s * w / 2, top - .02, zz], [s * w / 2, top + .1, zz - .1], [s * w / 2, top + .04, zz - .42], [s * w / 2, h + .02, zz - .45]], .02, 6, { round: .1 }); }
  for (let y = .3; y < h + .05; y += .3) k.cyl([-w / 2, y, zz], [w / 2, y, zz], .015, .015, 6, { caps: false });
  k.pop();
}
export function stairs(k, n, rise, run, w, o = {}) { // climbs toward -Z from origin; grating treads
  k.push({ mat: 'grating' }); for (let i = 0; i < n; i++) { const y = rise * (i + 1), z = -run * (i + .5); k.quad([-w / 2, y, z + run / 2], [w / 2, y, z + run / 2], [w / 2, y, z - run / 2 - .02], [-w / 2, y, z - run / 2 - .02], { n: [0, 1, 0] }); } k.pop();
  k.push({ mat: 'steel' }); for (let i = 0; i < n; i++) { const y = rise * (i + 1), z = -run * i; k.box(-w / 2, y - .045, z - .008, w / 2, y + .002, z + .008, 'zZyY'); }
  const L = Math.hypot(n * rise, n * run), a = Math.atan2(rise, run); for (const s of [-1, 1]) k.at(s * (w / 2 + .02), 0, 0, () => { k.push(); k.rx(a); k.bbox(0, -.08, -L / 2, .035, .2, L + .1, .006, { sub: 1 }); k.pop(); }); k.pop();
  if (o.rail !== false) for (const s of (o.rail || [-1, 1])) railing(k, [[s * (w / 2 + .02), rise, -.1], [s * (w / 2 + .02), n * rise, -n * run]], { mat: o.railMat || 'steel', step: 1.3, h: 1.0, feet: false });
}
// ---- pipes, trays, cables ---------------------------------------------------------------------------
export function pipe(k, pts, r, o = {}) {
  k.push({ mat: o.mat || 'steel', tint: o.tint || [1.15, 1.15, 1.2], uvo: [pts[0][0] % 1, .3] }); k.tube(pts, r, o.seg || (r > .07 ? 12 : 8), { round: r * 2.4, rsteps: 4 });
  for (let i = 0; i + 1 < pts.length; i++) { const L = V.len(V.sub(pts[i + 1], pts[i])); const n = Math.floor(L / (o.flange || 2.4)); for (let j = 1; j <= n; j++) { const c = V.lerp(pts[i], pts[i + 1], (j - .5) / n), d = V.norm(V.sub(pts[i + 1], pts[i])); k.cyl(V.sub(c, V.mul(d, .022)), V.add(c, V.mul(d, .022)), r * 1.32, r * 1.32, 12); if (r > .05) for (let q = 0; q < 6; q++) { /* bolts omitted for budget */ } } }
  k.pop();
}
export function cableTray(k, a, b, w = .4) { // horizontal, between points along X or Z
  const d = V.norm(V.sub(b, a)), L = V.len(V.sub(b, a)), s = [-d[2], 0, d[0]]; k.push({ mat: 'steel', tint: [1.1, 1.1, 1.1] });
  for (const q of [-1, 1]) { const o = V.mul(s, q * w / 2); const p0 = V.add(a, o), p1 = V.add(b, o); k.quad(p0, p1, [p1[0], p1[1] + .07, p1[2]], [p0[0], p0[1] + .07, p0[2]]); k.quad(p1, p0, [p0[0], p0[1] + .07, p0[2]], [p1[0], p1[1] + .07, p1[2]]); }
  const n = Math.round(L / .45); for (let i = 0; i <= n; i++) { const c = V.lerp(a, b, i / n); const p = V.add(c, V.mul(s, -w / 2)), q = V.add(c, V.mul(s, w / 2)); k.cyl([p[0], p[1] + .01, p[2]], [q[0], q[1] + .01, q[2]], .012, .012, 4, { caps: false }); }
  k.set({ mat: 'rubber', tint: [.9, .9, .9] }); const r = rng(Math.round(L * 100)); for (let i = 0; i < 5; i++) { const off = (i - 2) * w * .17; const pts = []; for (let j = 0; j <= Math.ceil(L / 1.2); j++) pts.push(V.add(V.lerp(a, b, j / Math.ceil(L / 1.2)), V.add(V.mul(s, off + r.range(-.02, .02)), [0, .035 + r() * .015, 0]))); k.tube(pts, .016 + r() * .012, 5); } k.pop();
}
export function hangingCables(k, a, b, n = 5, sag = .8, seed = 1) { const r = rng(seed); k.push({ mat: 'rubber' }); for (let i = 0; i < n; i++) { const s = sag * r.range(.6, 1.3), off = [r.range(-.18, .18), 0, r.range(-.18, .18)]; const p = []; for (let j = 0; j <= 12; j++) { const t = j / 12; const q = V.lerp(a, b, t); p.push([q[0] + off[0] * Math.sin(t * PI), q[1] - s * 4 * t * (1 - t), q[2] + off[2] * Math.sin(t * PI)]); } k.tube(p, r.range(.012, .024), 6); } k.pop(); }
export function conduit(k, pts, r = .012, box = true) { k.push({ mat: 'galv', tint: [.55, .55, .58] }); k.tube(pts, r, 6, { round: .05 }); k.pop(); }
export function junctionBox(k, w = .22, h = .3, o = {}) { k.push({ mat: 'cabinet', tint: o.tint || [.9, .9, .92] }); k.bbox(0, 0, .05, w, h, .1, .01); k.bbox(0, .02, .105, w - .04, h - .04, .012, .004); k.pop(); if (o.led) { k.push({ mat: 'emissive', tint: o.led, emis: 3, group: -1, shadow: false }); k.box(-.03, h * .7, .111, .03, h * .7 + .02, .116); k.pop(); } if (o.sign) decal(k, o.sign, [0, h * .4, .112], [1, 0, 0], [0, 1, 0], .1, .1); }
export function duct(k, a, b, r = .28) { // spiral duct with rings
  const d = V.norm(V.sub(b, a)), L = V.len(V.sub(b, a)); k.push({ mat: 'galv', tint: [.5, .52, .56] }); k.cyl(a, b, r, r, 16, { sub: 1 }); const n = Math.round(L / 1.1); for (let i = 0; i <= n; i++) { const c = V.lerp(a, b, i / n); k.cyl(V.sub(c, V.mul(d, .02)), V.add(c, V.mul(d, .02)), r + .018, r + .018, 16); } k.pop();
}
export function vent(k, w = .7, h = .35) { k.push({ mat: 'metalDark' }); k.bbox(0, 0, .015, w, h, .03, .006); k.set({ mat: 'louver' }); k.quad([-w / 2 + .03, .03, .032], [w / 2 - .03, .03, .032], [w / 2 - .03, h - .03, .032], [-w / 2 + .03, h - .03, .032], { n: [0, 0, 1] }); k.pop(); }
// ---- switchgear cabinets & lockers ------------------------------------------------------------------
export function cabinet(k, w = .9, h = 2.0, d = .6, o = {}) {
  const r = rng(Math.round((o.seed || 1) * 131 + w * 10)); k.push({ mat: 'cabinet', tint: o.tint || [1, 1, 1], uvo: [r(), r()] });
  k.bbox(0, .08, 0, w, h - .08, d, .014, { sub: .5 }); k.set({ mat: 'metalDark' }); k.bbox(0, 0, 0, w - .02, .09, d - .04, .004);
  k.set({ mat: 'cabinet' }); const nd = w > .75 ? 2 : 1; const dw = (w - .05) / nd - .012;
  for (let i = 0; i < nd; i++) { const x = nd === 1 ? 0 : (i ? 1 : -1) * (dw / 2 + .006); k.bbox(x, .12, d / 2 + .008, dw, h - .17, .026, .007, { sub: .45 });
    k.push({ mat: 'louver', tint: [.95, .95, .98] }); k.quad([x - dw * .3, h * .16, d / 2 + .0225], [x + dw * .3, h * .16, d / 2 + .0225], [x + dw * .3, h * .16 + .22, d / 2 + .0225], [x - dw * .3, h * .16 + .22, d / 2 + .0225], { n: [0, 0, 1] }); if (o.vents) k.quad([x - dw * .3, h * .78, d / 2 + .0225], [x + dw * .3, h * .78, d / 2 + .0225], [x + dw * .3, h * .78 + .2, d / 2 + .0225], [x - dw * .3, h * .78 + .2, d / 2 + .0225], { n: [0, 0, 1] }); k.pop();
    k.push({ mat: 'galv', tint: [.55, .55, .58] }); const hx = nd === 1 ? dw / 2 - .05 : (i ? -1 : 1) * (dw / 2 - .05) + x; k.bbox(nd === 1 ? hx : hx, h * .5, d / 2 + .03, .028, .16, .02, .006); k.pop(); }
  if (o.panel !== false) { const x = nd === 1 ? 0 : -dw / 2 - .006; k.push({ mat: 'rubber' }); k.bbox(x, h * .66, d / 2 + .024, dw * .62, .2, .014, .004); k.pop();
    k.push({ mat: 'emissive', shadow: false, group: o.group ?? -1 }); const cols = o.cols || [AMBER, AMBER, [.8, 1, .4]]; const n = r.int(2, 4); for (let i = 0; i < n; i++) { const c = r.pick(cols); k.set({ tint: c, emis: r.range(1.2, 3.4) }); const xx = x - dw * .2 + i * .055; k.box(xx, h * .66 + .11, d / 2 + .036, xx + .036, h * .66 + .145, d / 2 + .04, 'ZxXyY'); } k.pop(); }
  if (o.sign) decal(k, o.sign, [nd === 1 ? 0 : dw / 2, h * .62, d / 2 + .022], [1, 0, 0], [0, 1, 0], .16, .16, { nu: 1, nv: 1 });
  k.pop(); if (o.collide !== false) k.collide(0, 0, 0, w, h, d + .04, { surf: 'metal', tag: 'cabinet', vault: h < 1.15 });
}
export function cabinetRow(k, n, o = {}) { const w = o.w || .9; for (let i = 0; i < n; i++) k.at((i - (n - 1) / 2) * w, 0, 0, () => cabinet(k, w - .006, o.h || 2.0, o.d || .6, { ...o, seed: (o.seed || 1) + i * 7, collide: false, vents: (i + (o.seed || 0)) % 2 === 0, sign: i % 3 === 1 ? 'warnHV' : null })); k.collide(0, 0, 0, n * w, o.h || 2.0, (o.d || .6) + .04, { surf: 'metal', tag: 'cabinet' }); }
export function lockerBody(k, w = .46, h = 2.0, d = .52, open = false) { // carcass only; door is separate when open
  k.push({ mat: 'cabinet', tint: [.62, .7, .8] });
  if (!open) { k.bbox(0, .06, 0, w, h - .06, d, .008, { sub: .6 }); lockerDoor(k, w, h, d / 2); }
  else { k.box(-w / 2, .06, -d / 2, w / 2, h, d / 2, 'xXYz'); // inner faces
    k.quad([-w / 2 + .015, .08, d / 2], [-w / 2 + .015, .08, -d / 2 + .015], [-w / 2 + .015, h - .02, -d / 2 + .015], [-w / 2 + .015, h - .02, d / 2], { n: [1, 0, 0] }); k.quad([w / 2 - .015, .08, -d / 2 + .015], [w / 2 - .015, .08, d / 2], [w / 2 - .015, h - .02, d / 2], [w / 2 - .015, h - .02, -d / 2 + .015], { n: [-1, 0, 0] }); k.quad([-w / 2, .08, -d / 2 + .015], [w / 2, .08, -d / 2 + .015], [w / 2, h - .02, -d / 2 + .015], [-w / 2, h - .02, -d / 2 + .015], { n: [0, 0, 1] }); k.quad([-w / 2, .08, d / 2], [w / 2, .08, d / 2], [w / 2, .08, -d / 2], [-w / 2, .08, -d / 2], { n: [0, 1, 0] }); k.quad([-w / 2, h - .02, -d / 2], [w / 2, h - .02, -d / 2], [w / 2, h - .02, d / 2], [-w / 2, h - .02, d / 2], { n: [0, -1, 0] });
    k.push({ mat: 'galv' }); k.cyl([-w / 2 + .015, h - .28, 0], [w / 2 - .015, h - .28, 0], .012, .012, 6, { caps: false }); k.pop(); }
  k.set({ mat: 'metalDark' }); k.box(-w / 2 + .005, 0, -d / 2 + .01, w / 2 - .005, .06, d / 2 - .02, 'xXzZ'); k.pop();
}
export function lockerDoor(k, w, h, z) { k.push({ mat: 'cabinet', tint: [.6, .68, .78] }); k.bbox(0, .09, z + .009, w - .02, h - .12, .018, .005, { sub: .5 }); k.set({ mat: 'metalDark', tint: [.45, .5, .56] }); for (const y of [h * .82, h * .14]) for (let i = 0; i < 4; i++) k.bbox(0, y + i * .045, z + .02, w * .5, .014, .012, .004); k.set({ mat: 'galv', tint: [.6, .62, .66] }); k.bbox(w * .33, h * .5, z + .022, .035, .15, .014, .004); k.set({ mat: 'rubber' }); k.bbox(w * .33, h * .5 + .03, z + .03, .02, .09, .012, .003); k.pop(); }

// ---- furniture ------------------------------------------------------------------------------------------
export function deskLamp(k, g, o = {}) {
  const gi = k.groupId(g); k.push({ mat: 'metalDark', tint: [.9, .85, .8] }); k.lathe([[0, 0], [.1, 0], [.1, .012], [.085, .022], [.02, .03], [0, .03]].reverse().reverse(), 16); const e = [0, .3, -.12], t = [0, .5, .1];
  k.tube([[0, .02, 0], e], .008, 6); k.tube([[.022, .02, 0], [.022, e[1], e[2]]], .005, 5); k.sphere(e, .018, 8, 5); k.tube([e, t], .008, 6); k.tube([[.02, e[1], e[2]], [.02, t[1], t[2]]], .005, 5); k.sphere(t, .02, 8, 5);
  k.at(t[0], t[1], t[2] + .03, () => { k.rx(-.5); k.lathe([[.085, -.1], [.075, -.06], [.05, -.015], [.028, .01], [.026, .05], [0, .055]], 16); k.set({ tint: [3, 2.7, 2.2] }); k.push(); k.scale(-1, 1, 1); k.lathe([[.083, -.1], [.073, -.06], [.048, -.018], [0, -.005]], 16); k.pop(); k.push({ mat: 'emissive', tint: TUNG, emis: 14, group: gi, shadow: false }); k.sphere([0, -.055, 0], .03, 8, 6); k.pop(); k.light(g, { type: 'spot', p: [0, -.08, 0], dir: [0, -1, 0], r: .03, power: o.power ?? 1.6, cos0: .7, cos1: .1, lamp: true, breakable: false }); });
  k.pop();
}
export function monitor(k, w = .54, h = .32, scr = 'scrCCTV', o = {}) { k.push({ mat: 'rubber' }); k.lathe([[0, 0], [.1, 0], [.1, .01], [0, .014]], 14); k.bbox(0, .01, -.02, .05, .16, .02, .004); k.at(0, .14, 0, () => { k.rx(o.tilt ?? -.06); k.bbox(0, 0, 0, w, h, .03, .006); if (scr) decal(k, scr, [0, h / 2, .0155], [1, 0, 0], [0, 1, 0], w - .03, h - .03, { lift: .001, emis: o.emis ?? 1.6, group: o.group ?? -1, nu: 1, nv: 1 }); }); k.pop(); }
export function keyboard(k) { k.push({ mat: 'rubber' }); k.bbox(0, 0, 0, .44, .018, .14, .004); k.set({ tint: [1.6, 1.6, 1.7] }); for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) k.box(-.208 + c * .035, .018, -.061 + r * .032, -.179 + c * .035, .024, -.035 + r * .032, 'YZ'); k.pop(); }
export function mug(k, t = [.75, .7, .62]) { k.push({ mat: 'plain', tint: t }); k.lathe([[0, 0], [.036, 0], [.04, .01], [.04, .092], [.037, .095], [.034, .09], [.034, .02], [0, .018]], 14); k.tube([[.038, .075, 0], [.068, .068, 0], [.068, .032, 0], [.038, .024, 0]], .006, 6, { round: .02 }); k.pop(); }
export function officeChair(k, o = {}) {
  k.push({ mat: 'rubber' }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.tube([[0, .11, 0], [Math.cos(a) * .3, .07, Math.sin(a) * .3]], .02, 6); k.sphere([Math.cos(a) * .3, .035, Math.sin(a) * .3], .035, 8, 5); } k.cyl([0, .1, 0], [0, .42, 0], .028, .024, 8);
  k.set({ mat: 'fabric', tint: [.55, .55, .6] }); k.bbox(0, .42, 0, .5, .08, .48, .035, { sub: .2 }); k.at(0, .52, -.22, () => { k.rx(-.12); k.grid([-.23, 0, .02], [.23, 0, .02], [.2, .6, .02], [-.2, .6, .02], 6, 6, { disp: (p, s, t) => [p[0], p[1], p[2] + Math.pow(Math.abs(s - .5) * 2, 2) * .07] }); k.grid([.23, 0, -.02], [-.23, 0, -.02], [-.2, .6, -.02], [.2, .6, -.02], 6, 6, { disp: (p, s, t) => [p[0], p[1], p[2] + Math.pow(Math.abs(s - .5) * 2, 2) * .07] }); k.set({ mat: 'rubber', tint: [1, 1, 1] }); const f = []; for (const [x, y] of [[-.24, -.01], [.24, -.01], [.21, .61], [-.21, .61], [-.24, -.01]]) f.push([x, y, .07]); k.tube(f, .018, 6, { round: .06 }); });
  for (const s of [-1, 1]) k.tube([[s * .25, .46, .02], [s * .29, .5, .02], [s * .29, .66, .02], [s * .29, .67, .2]], .015, 6, { round: .04 }); for (const s of [-1, 1]) k.bbox(s * .29, .665, .06, .06, .03, .26, .012); k.pop(); if (o.collide !== false) k.collide(0, 0, 0, .5, .95, .5, { surf: 'fabric', tag: 'chair', shot: false, sight: false });
}
export function bench(k, L = 2.2) { k.push({ mat: 'wood' }); for (const z of [-.13, 0, .13]) k.bbox(0, .43, z, L, .035, .115, .008, { sub: .7 }); k.set({ mat: 'metalDark' }); for (const s of [-1, 1]) { const x = s * (L / 2 - .22); k.bbox(x, .39, 0, .05, .04, .36, .006); for (const z of [-.15, .15]) k.bbox(x, 0, z, .05, .39, .05, .006); k.bbox(x, .1, 0, .035, .035, .28, .005); } k.pop(); k.collide(0, 0, 0, L, .47, .4, { surf: 'wood', vault: true, tag: 'bench', cover: false, sight: false }); }
export function duffel(k) { k.push({ mat: 'fabric', tint: [.5, .5, .55] }); k.push(); k.move(0, .14, 0); k.rz(PI / 2); k.lathe([[0, -.3], [.09, -.3], [.13, -.27], [.145, -.1], [.15, .08], [.13, .27], [.09, .3], [0, .3]], 14, { crease: .3 }); k.pop(); k.tube([[-.13, .24, .06], [-.1, .36, .03], [.1, .36, .03], [.13, .24, .06]], .012, 5, { round: .06 }); k.tube([[-.13, .24, -.06], [-.1, .34, -.05], [.1, .34, -.05], [.13, .24, -.06]], .012, 5, { round: .06 }); k.pop(); }
export function towel(k, t = [2.2, 2.3, 2.5]) { k.push({ mat: 'fabric', tint: t }); const w = .34; k.grid([-w / 2, 0, .22], [w / 2, 0, .22], [w / 2, .475, .215], [-w / 2, .475, .215], 7, 7, { disp: (p, s, t2) => [p[0], p[1], p[2] + Math.sin(s * 15) * .012 * (1 - t2)] }); k.grid([-w / 2, .475, .215], [w / 2, .475, .215], [w / 2, .475, -.08], [-w / 2, .475, -.08], 6, 4, { disp: (p, s, t2) => [p[0], p[1] + Math.sin(s * 11 + t2 * 5) * .006, p[2]] }); k.pop(); }
export function bottle(k) { k.push({ mat: 'brushed', tint: [.6, .62, .66] }); k.lathe([[0, 0], [.034, 0], [.036, .008], [.036, .17], [.024, .2], [.02, .205]], 12); k.set({ mat: 'rubber' }); k.lathe([[.022, .205], [.022, .24], [0, .243]], 10); k.pop(); }
export function binders(k, n = 4, seed = 2) { const r = rng(seed); k.push({ mat: 'plain' }); let x = 0; for (let i = 0; i < n; i++) { const w = r.range(.045, .07); const c = r.pick([[.06, .06, .07], [.12, .12, .13], [.05, .07, .1], [.25, .24, .22]]); k.set({ tint: c }); k.bbox(x + w / 2, 0, 0, w, .3, .24, .003); x += w + .003; } k.pop(); }
export function drawerUnit(k, w = .45, h = .7, d = .55, n = 3) { k.push({ mat: 'cabinet', tint: [.75, .75, .78] }); k.bbox(0, 0, 0, w, h, d, .006, { sub: .5 }); for (let i = 0; i < n; i++) { const hh = (h - .05) / n; k.bbox(0, .025 + i * hh, d / 2 + .006, w - .03, hh - .012, .018, .004); k.push({ mat: 'galv', tint: [.6, .6, .62] }); k.bbox(0, .025 + i * hh + hh * .62, d / 2 + .02, .12, .014, .018, .004); k.pop(); } k.pop(); }
export function radioUnit(k) { k.push({ mat: 'rubber', tint: [1.2, 1.2, 1.2] }); k.bbox(0, 0, 0, .34, .1, .26, .006); for (let i = 0; i < 3; i++) k.cyl([-.11 + i * .05, .05, .13], [-.11 + i * .05, .05, .146], .014, .012, 10); k.pop(); k.push({ mat: 'emissive', tint: AMBER, emis: 1.6, group: -1, shadow: false }); k.box(.03, .045, .13, .13, .07, .132, 'Z'); k.pop(); }
// ---- server rack with glazed door -----------------------------------------------------------------------
export function rack(k, w = .8, h = 2.3, d = .95, o = {}) {
  const r = rng(o.seed || 5); k.push({ mat: 'metalDark', tint: [.85, .85, .9] }); k.bbox(0, 0, -.02, w, h, d - .04, .012, { sub: .6, faces: 'xXYz' }); const z = d / 2 - .06;
  k.set({ mat: 'rack', tint: [1, 1, 1], uvs: 1 }); const n = 8; const uvs = (a, b) => [[0, b], [1, b], [1, a], [0, a]]; const ro = r(); k.quad([-w / 2 + .05, .08, z], [w / 2 - .05, .08, z], [w / 2 - .05, h - .06, z], [-w / 2 + .05, h - .06, z], { n: [0, 0, 1], uv: uvs(ro, ro + 3.2) });
  k.set({ mat: 'metalDark', tint: [.7, .7, .75] }); for (const s of [-1, 1]) k.bbox(s * (w / 2 - .025), 0, d / 2 - .02, .05, h, .045, .006, { sub: .8 }); k.bbox(0, h - .06, d / 2 - .02, w, .06, .045, .006); k.bbox(0, 0, d / 2 - .02, w, .08, .045, .006);
  // LEDs: small emissive quads
  k.push({ mat: 'emissive', shadow: false, group: o.group ?? -1 }); const rows = 34; for (let i = 0; i < rows; i++) { const y = .16 + (h - .3) * i / rows; if (r() < .25) continue; const c = r() < (o.amber ?? .22) ? AMBER : r() < .12 ? GREEN : [.35, .68, 1]; k.set({ tint: c, emis: r.range(.8, 3.2) }); const run = r.int(1, 7); let x = r.range(-w / 2 + .1, w / 2 - .35); if (r() < .16) { k.box(-w / 2 + .1, y, z + .004, w / 2 - .1, y + .007, z + .006, 'Z'); continue; } for (let j = 0; j < run && x < w / 2 - .1; j++) { k.box(x, y, z + .004, x + .013, y + .009, z + .006, 'Z'); x += r.range(.02, .045); } } k.pop();
  k.push({ mat: 'glass', tint: [.5, .6, .7], shadow: false }); k.quad([-w / 2 + .05, .08, d / 2], [w / 2 - .05, .08, d / 2], [w / 2 - .05, h - .06, d / 2], [-w / 2 + .05, h - .06, d / 2], { n: [0, 0, 1] }); k.pop();
  k.push({ mat: 'galv', tint: [.55, .56, .6] }); k.tube([[w / 2 - .08, h * .4, d / 2 + .003], [w / 2 - .08, h * .4, d / 2 + .045], [w / 2 - .08, h * .56, d / 2 + .045], [w / 2 - .08, h * .56, d / 2 + .003]], .011, 6, { round: .025 }); k.pop(); k.pop();
  if (o.collide !== false) k.collide(0, 0, 0, w, h, d, { surf: 'metal', tag: 'rack' });
}
// ---- isolated recording terminal (ref 25/03) ----------------------------------------------------------------
export function terminal(k, g) {
  const gi = k.groupId(g); k.push({ mat: 'cabinet', tint: [.8, .78, .74] }); k.bbox(0, 0, -.02, .92, .78, .62, .016, { sub: .4 }); k.set({ mat: 'metalDark' }); k.bbox(-.22, .1, .3, .4, .5, .02, .006); k.bbox(.24, .1, .3, .38, .5, .02, .006); k.push({ mat: 'louver' }); k.quad([.1, .38, .3125], [.38, .38, .3125], [.38, .56, .3125], [.1, .56, .3125], { n: [0, 0, 1] }); k.pop();
  k.at(0, .78, .02, () => { k.set({ mat: 'cabinet', tint: [.72, .7, .66] }); k.push(); k.extrudeX = null; k.pop(); k.quad([-.46, 0, .3], [.46, 0, .3], [.46, .14, -.06], [-.46, .14, -.06]); k.poly([[.46, 0, .3], [.46, 0, -.06], [.46, .14, -.06]]); k.poly([[-.46, 0, -.06], [-.46, 0, .3], [-.46, .14, -.06]]);
    k.push(); k.move(0, .07, .12); k.rx(-.37); k.set({ mat: 'rubber' }); for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) k.box(-.144 + c * .034, .0, -.074 + r * .036, -.116 + c * .034, .014, -.046 + r * .036, 'YZxX'); k.set({ mat: 'galv' }); for (let i = 0; i < 4; i++) k.cyl([-.36 + i * .05, 0, .0], [-.36 + i * .05, .02, .0], .014, .011, 10); k.push({ mat: 'emissive', group: gi, shadow: false }); for (let i = 0; i < 6; i++) { k.set({ tint: i % 3 ? AMBER : GREEN, emis: 2.4 }); k.box(.24 + (i % 3) * .05, .002, -.05 + Math.floor(i / 3) * .05, .265 + (i % 3) * .05, .012, -.03 + Math.floor(i / 3) * .05); } k.pop(); k.pop();
    k.set({ mat: 'cabinet', tint: [.7, .68, .64] }); k.bbox(0, .1, -.18, .84, .06, .24, .01); k.at(0, .16, -.17, () => { k.rx(.12); k.set({ mat: 'metalDark', tint: [.9, .88, .85] }); k.bbox(0, 0, 0, .74, .5, .2, .03, { sub: .4 }); k.set({ mat: 'rubber' }); k.bbox(0, .04, .1, .64, .42, .014, .012); }); }); k.pop();
  k.collide(0, 0, 0, .95, 1.4, .66, { surf: 'metal', tag: 'terminal' });
}
export function terminalScreen(k, on) { decal(k, on ? 'scrWave' : 'scrOff', [0, 0, 0], [1, 0, 0], [0, 1, 0], .56, .34, { emis: on ? 2.4 : .04, lift: 0, nu: 1, nv: 1 }); }
// ---- diesel generator (ref 18) ---------------------------------------------------------------------------------
export function generator(k, g) {
  const W = 3.1, H = 1.75, D = 1.35; k.push({ mat: 'metalDark', tint: [1.25, 1.12, .85] }); k.bbox(0, .2, 0, W, H - .2, D, .05, { sub: .4 }); k.set({ mat: 'steel', tint: [1, 1, 1] }); k.bbox(0, 0, 0, W + .1, .2, D + .06, .015, { sub: .8 }); k.set({ mat: 'metalDark', tint: [1.15, 1.05, .8] });
  for (const s of [1, -1]) k.at(0, 0, 0, s > 0 ? 0 : PI, () => { k.bbox(-.25, .45, D / 2 + .004, 1.15, .95, .02, .006); k.set({ mat: 'rubber' }); for (let i = 0; i < 15; i++) k.bbox(-.25, .52 + i * .055, D / 2 + .016, 1.02, .022, .03, .006); k.set({ mat: 'metalDark', tint: [1.1, 1, .78] }); k.bbox(-1.15, .35, D / 2 + .004, .55, 1.1, .02, .006); k.bbox(.95, .35, D / 2 + .004, .85, 1.1, .02, .006); k.push({ mat: 'galv', tint: [.5, .5, .5] }); for (const x of [-.95, .58]) for (const y of [.5, 1.25]) k.bbox(x, y, D / 2 + .02, .05, .11, .025, .005); k.pop(); decal(k, 'warnHV', [1.12, 1.05, D / 2 + .016], [1, 0, 0], [0, 1, 0], .2, .2); decal(k, 'stripes', [1.12, .62, D / 2 + .016], [1, 0, 0], [0, 1, 0], .4, .3); k.push({ mat: 'emissive', tint: AMBER, emis: 4, group: g != null ? k.groupId(g) : -1, shadow: false }); k.box(.72, 1.26, D / 2 + .016, .9, 1.33, D / 2 + .02, 'Z'); k.pop(); });
  k.set({ mat: 'steel' }); k.bbox(-.9, H, 0, .8, .06, .7, .01); k.lathe([[.0, 0], [0, 0]], 3); k.at(1.05, H, 0, () => { k.lathe([[.16, 0], [.16, .06], [.11, .08], [.11, .9]], 14); }); k.pop();
  pipe(k, [[1.05, H + .85, 0], [1.05, H + 1.35, 0], [1.05, H + 1.35, -1.2]], .11, { flange: .7 }); k.collide(0, 0, 0, W, H, D, { surf: 'metal', tag: 'generator' });
}
// ---- fuse cage with breakers (ref 25/02) ------------------------------------------------------------------------
export function fuseCage(k, g) { // recessed against wall plane z=0; opening 1.7 x 2.2; mesh doors swung open
  const gi = k.groupId(g); k.push({ mat: 'metalDark' }); k.bbox(0, 2.15, .17, 1.9, .1, .34, .01); for (const s of [-1, 1]) k.bbox(s * .92, 0, .17, .06, 2.15, .34, .008, { sub: .6 }); k.bbox(0, 0, .17, 1.8, .07, .34, .008); k.set({ mat: 'cabinet', tint: [.55, .5, .42] }); k.quad([-.89, .07, .012], [.89, .07, .012], [.89, 2.15, .012], [-.89, 2.15, .012], { n: [0, 0, 1] });
  k.set({ mat: 'cabinet', tint: [1.6, 1.55, 1.4] }); k.bbox(.36, .85, .1, .55, .75, .18, .012); k.set({ tint: [1.75, 1.7, 1.55] }); k.bbox(.36, .88, .2, .49, .69, .016, .005); decal(k, 'warnBolt', [.36, 1.3, .21], [1, 0, 0], [0, 1, 0], .2, .2);
  k.set({ mat: 'metalDark', tint: [1, 1, 1] }); k.bbox(-.42, .95, .07, .6, .95, .12, .01); for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { k.set({ mat: 'rubber' }); k.bbox(-.64 + c * .11, 1.0 + r * .22, .14, .09, .16, .04, .006); k.set({ mat: r === 3 ? 'yellow' : 'galv' }); k.bbox(-.64 + c * .11, 1.06 + r * .22, .165, .03, .05, .03, .005); }
  k.push({ mat: 'emissive', group: -1, shadow: false }); for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { k.set({ tint: (r * 5 + c) % 4 ? [.7, 1, .3] : AMBER, emis: 1.8 }); k.box(-.655 + c * .11, 1.135 + r * .22, .16, -.625 + c * .11, 1.15 + r * .22, .164, 'Z'); } k.pop();
  k.set({ mat: 'yellow', tint: [.8, .55, .4] }); for (let i = 0; i < 6; i++) { const x = -.68 + i * .1; k.tube([[x, .95, .08], [x, .55 - i * .03, .1], [x + .35 + i * .04, .4 - i * .02, .12], [x + .45 + i * .06, .07, .12]], .016, 6, { round: .1 }); } k.set({ mat: 'rubber' }); for (let i = 0; i < 4; i++) k.tube([[.2 + i * .1, .85, .1], [.2 + i * .1, .5, .12], [.1 + i * .14, .3, .1], [.1 + i * .14, .07, .1]], .018, 6, { round: .1 });
  k.set({ mat: 'steel' }); for (const s of [-1, 1]) k.at(s * .92, .07, .34, s * -.62 + (s < 0 ? 0 : 0), () => { const w = .86; k.push(); k.move(s * -w / 2 * 0, 0, 0); const dir = s < 0 ? -1 : 1; k.ry(0); const X0 = 0, X1 = dir * w; for (const x of [X0, X1]) k.bbox(x, 0, 0, .035, 2.05, .03, .005, { sub: .7 }); for (const y of [0, 1.0, 2.02]) k.bbox((X0 + X1) / 2, y, 0, w, .035, .03, .005); k.push({ mat: 'mesh' }); k.grid([Math.min(X0, X1), 0, 0], [Math.max(X0, X1), 0, 0], [Math.max(X0, X1), 2.05, 0], [Math.min(X0, X1), 2.05, 0], 2, 4, { n: [0, 0, 1] }); k.pop(); k.pop(); });
  k.pop(); k.at(0, 2.13, .2, () => tubeLamp(k, g, { len: .9, power: 2.2, emis: 7, breakable: false }));
  k.collide(0, 0, .17, 1.9, 2.25, .34, { surf: 'metal', tag: 'fusecage' });
}
// ---- windows ----------------------------------------------------------------------------------------------------
// glazed ribbon in plane z=0 spanning w x h, n mullions; frame both sides
export function windowBand(k, w, h, nx, ny = 1, o = {}) {
  const f = o.f || .05, dp = o.d || .09; k.push({ mat: 'metalDark', tint: [.6, .6, .65] }); k.bbox(0, -f / 2, 0, w + f, f, dp, .006, { sub: 1 }); k.bbox(0, h - f / 2, 0, w + f, f, dp, .006, { sub: 1 }); for (let i = 0; i <= nx; i++) k.bbox(-w / 2 + w * i / nx, 0, 0, f, h, dp, .006, { sub: 1 }); for (let j = 1; j < ny; j++) k.bbox(0, h * j / ny - f * .35, 0, w, f * .7, dp * .8, .005, { sub: 1 }); k.pop();
  if (o.glass !== false) { k.push({ mat: 'glass', shadow: true, tint: o.gtint || [1, 1, 1] }); k.grid([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], Math.min(8, nx), 1, { n: [0, 0, 1] }); k.pop(); }
}
export function blinds(k, w, h, o = {}) { k.push({ mat: 'plain', tint: [.12, .125, .14] }); const pt = o.pitch || .09, n = Math.round(h / pt); const a = o.angle ?? .5; for (let i = 0; i < n; i++) { const y = h - (i + .5) * pt, c = Math.cos(a) * pt * .4, s = Math.sin(a) * pt * .4; k.quad([-w / 2, y - s, c], [w / 2, y - s, c], [w / 2, y + s, -c], [-w / 2, y + s, -c]); k.quad([w / 2, y - s - .002, c], [-w / 2, y - s - .002, c], [-w / 2, y + s - .002, -c], [w / 2, y + s - .002, -c]); } k.pop(); }
// ---- structure ---------------------------------------------------------------------------------------------------
export function iBeam(k, a, b, h = .24, w = .14, o = {}) { // horizontal or vertical beam between points
  const L = V.len(V.sub(b, a)), d = V.norm(V.sub(b, a)); k.push({ mat: 'steel', tint: o.tint || [1.05, 1.05, 1.1] }); const vert = Math.abs(d[1]) > .9; const t = .016;
  const m = V.lerp(a, b, .5); k.move(...m); if (vert) { k.rx(PI / 2); } else k.ry(Math.atan2(-d[2], d[0]) + PI / 2); // length along Z
  const bx = (x0, y0, x1, y1) => { const n = Math.max(1, Math.round(L / 1.2)); for (const f of [[x1, y0, x1, y1, [1, 0, 0]], [x0, y1, x0, y0, [-1, 0, 0]], [x1, y1, x0, y1, [0, 1, 0]], [x0, y0, x1, y0, [0, -1, 0]]]) k.grid([f[0], f[1], L / 2], [f[0], f[1], -L / 2], [f[2], f[3], -L / 2], [f[2], f[3], L / 2], n, 1, { n: f[4] }); };
  bx(-w / 2, h / 2 - t, w / 2, h / 2); bx(-w / 2, -h / 2, w / 2, -h / 2 + t); bx(-t / 2, -h / 2 + t, t / 2, h / 2 - t); k.pop();
}
export function gratingFloor(k, x0, z0, x1, z1, y, o = {}) { k.push({ mat: 'grating' }); const nx = Math.max(1, Math.round((x1 - x0) / 1)), nz = Math.max(1, Math.round((z1 - z0) / 1)); k.grid([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], nx, nz, { n: [0, 1, 0] }); k.pop(); }
export function rollDoor(k, w, h, openH, o = {}) { // curtain partially lowered. plane z=0
  k.push({ mat: 'cabinet', tint: [.62, .62, .6] }); const n = Math.round((h - openH) / .11); for (let i = 0; i < n; i++) { const y = h - (i + 1) * .11; k.quad([-w / 2, y, .02], [w / 2, y, .02], [w / 2, y + .085, .035], [-w / 2, y + .085, .035]); k.quad([-w / 2, y + .085, .035], [w / 2, y + .085, .035], [w / 2, y + .11, .02], [-w / 2, y + .11, .02]); k.quad([w / 2, y, -.02], [-w / 2, y, -.02], [-w / 2, y + .11, -.02], [w / 2, y + .11, -.02]); }
  k.set({ mat: 'metalDark', tint: [1, 1, 1] }); k.bbox(0, openH - .14, 0, w, .15, .09, .01, { sub: .8 }); for (const s of [-1, 1]) k.bbox(s * (w / 2 + .05), 0, 0, .1, h, .14, .01, { sub: .8 }); k.bbox(0, h, 0, w + .4, .42, .42, .03, { sub: .8 }); k.pop();
  for (const s of [1, -1]) k.at(0, 0, 0, s > 0 ? 0 : PI, () => { for (let i = 0; i < Math.round(w / .8); i++) { const ww = w / Math.round(w / .8); decal(k, 'stripes', [-w / 2 + (i + .5) * ww, openH - .065, .046], [1, 0, 0], [0, 1, 0], ww, .13); } });
}
export function drain(k, L, w = .34) { // channel grating flush with floor along X, dark pit below
  k.push({ mat: 'grating', tint: [.8, .8, .85], uvs: .6 }); k.grid([-L / 2, .012, w / 2 - .03], [L / 2, .012, w / 2 - .03], [L / 2, .012, -w / 2 + .03], [-L / 2, .012, -w / 2 + .03], Math.ceil(L), 1, { n: [0, 1, 0] }); k.set({ mat: 'steel', uvs: 1, tint: [.9, .9, .95] }); for (const s of [-1, 1]) k.box(-L / 2, 0, s * (w / 2 - .02) - .02, L / 2, .016, s * (w / 2 - .02) + .02, 'YzZ'); k.set({ mat: 'plain', tint: [.012, .012, .014], shadow: false }); k.grid([-L / 2, .004, w / 2 - .03], [L / 2, .004, w / 2 - .03], [L / 2, .004, -w / 2 + .03], [-L / 2, .004, -w / 2 + .03], Math.ceil(L), 1, { n: [0, 1, 0] }); k.pop();
}
export function sign(k, name, w = .5, h = .125) { k.push({ mat: 'metalDark', tint: [.5, .5, .5] }); k.bbox(0, 0, .008, w + .02, h + .02, .016, .004); k.pop(); decal(k, name, [0, h / 2 + .01, .0165], [1, 0, 0], [0, 1, 0], w, h, { lift: .002 }); }
export function cctvMount(k) { k.push({ mat: 'cabinet', tint: [1.2, 1.2, 1.2] }); k.bbox(0, -.09, .02, .13, .18, .04, .008); k.tube([[0, 0, .03], [0, 0, .2], [0, .1, .28]], .022, 8, { round: .06 }); k.pop(); } // camera pivots at (0,.13,.28)
export function cctvHead(k) { // dynamic: looks along +Z
  k.push({ mat: 'cabinet', tint: [1.5, 1.5, 1.55] }); k.bbox(0, -.055, .08, .125, .12, .32, .018, { sub: .2 }); k.set({ tint: [1.35, 1.35, 1.4] }); k.bbox(0, .062, .1, .155, .014, .4, .005); k.set({ mat: 'rubber', tint: [.8, .8, .8] }); k.bbox(0, -.045, .238, .11, .1, .012, .004); k.cyl([0, .005, .24], [0, .005, .262], .036, .036, 16); k.set({ mat: 'plain', tint: [.02, .02, .03] }); k.cyl([0, .005, .262], [0, .005, .264], .028, .028, 16); k.set({ mat: 'steel' }); k.cyl([0, -.12, 0], [0, -.055, 0], .03, .035, 10); k.pop();
}
export function cctvLed(k) { k.push({ mat: 'emissive', tint: [1, 1, 1], emis: 6, group: -1 }); k.box(.03, .03, .245, .046, .043, .252, 'ZxXyY'); k.pop(); }
export function alarmPanel(k) { k.push({ mat: 'metalDark', tint: [2.2, .5, .4] }); k.bbox(0, 0, .03, .2, .28, .06, .01); k.set({ mat: 'plain', tint: [.5, .06, .05] }); k.cyl([0, .1, .06], [0, .1, .085], .045, .04, 14); k.pop(); k.push({ mat: 'emissive', tint: RED, emis: 2.4, group: -1, shadow: false }); k.box(-.05, .2, .06, .05, .225, .064, 'Z'); k.pop(); }
export function cardReader(k) { k.push({ mat: 'rubber' }); k.bbox(0, 0, .02, .085, .16, .04, .008); k.pop(); decal(k, 'keypad', [0, .08, .041], [1, 0, 0], [0, 1, 0], .065, .13, { nu: 1, nv: 1, emis: .5 }); }
export function lightSwitch(k) { k.push({ mat: 'cabinet', tint: [1.5, 1.5, 1.45] }); k.bbox(0, 0, .012, .12, .16, .024, .006); k.set({ mat: 'rubber' }); for (const x of [-.025, .025]) k.bbox(x, .05, .026, .034, .06, .014, .004); k.pop(); k.push({ mat: 'emissive', tint: AMBER, emis: 2, group: -1, shadow: false }); k.box(-.012, .125, .024, .012, .133, .026, 'Z'); k.pop(); }
// ---- lattice mast ------------------------------------------------------------------------------------------------
export function mast(k, h, w0, w1, o = {}) { // square lattice tower, real legs + cut-out bracing
  k.push({ mat: 'steel', tint: [.75, .75, .85] }); const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; const r = o.r || .035; for (const [x, z] of c) k.cyl([x * w0 / 2, 0, z * w0 / 2], [x * w1 / 2, h, z * w1 / 2], r, r * .7, 5, { sub: 3, caps: false }); const n = Math.round(h / ((w0 + w1) * .55));
  if (o.solid) for (let j = 0; j < n; j++) { const a = j / n, b = (j + 1) / n; const wa = w0 + (w1 - w0) * a, wb = w0 + (w1 - w0) * b; for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; const P = (cc, w, t) => [cc[0] * w / 2, h * t, cc[1] * w / 2]; k.cyl(P(p, wa, a), P(q, wb, b), r * .5, r * .5, 4, { caps: false, sub: 9 }); k.cyl(P(q, wa, a), P(p, wb, b), r * .5, r * .5, 4, { caps: false, sub: 9 }); k.cyl(P(p, wb, b), P(q, wb, b), r * .5, r * .5, 4, { caps: false, sub: 9 }); } }
  else { k.set({ mat: 'lattice' }); for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; k.grid([p[0] * w0 / 2, 0, p[1] * w0 / 2], [q[0] * w0 / 2, 0, q[1] * w0 / 2], [q[0] * w1 / 2, h, q[1] * w1 / 2], [p[0] * w1 / 2, h, p[1] * w1 / 2], 1, 6, { uv: [[0, 0], [1, n]] }); } }
  k.pop(); if (o.top !== false) { k.push({ mat: 'steel' }); k.cyl([0, h, 0], [0, h + 1.6, 0], .03, .015, 6); k.pop(); }
}
// ---- vegetation ----------------------------------------------------------------------------------------------------
export function tree(k, h = 6.5, seed = 1, o = {}) {
  const r = rng(seed * 7919); const tips = []; k.push({ mat: 'bark' });
  const branch = (p, d, len, rad, lv) => { const pts = [p]; let q = p, dd = d; const n = lv === 0 ? 5 : lv === 1 ? 3 : 2; for (let i = 0; i < n; i++) { dd = V.norm([dd[0] + r.range(-.22, .22), dd[1] + r.range(-.06, .18), dd[2] + r.range(-.22, .22)]); q = V.add(q, V.mul(dd, len / n)); pts.push(q); if (lv < 3 && i >= (lv === 0 ? 2 : 1)) { const m = lv === 0 ? 2 : 1; for (let j = 0; j < m; j++) { const a = r() * TAU, up = lv === 0 ? .55 : .25; const nd = V.norm([Math.cos(a) + dd[0] * .5, up + r() * .3, Math.sin(a) + dd[2] * .5]); branch(q, nd, len * r.range(.38, .58), rad * .5 * (1 - i / n * .4), lv + 1); } } } k.tube(pts, t => rad * (1 - t * (lv === 0 ? .55 : .8)), lv === 0 ? 8 : lv === 1 ? 5 : 3); tips.push(...pts.slice(lv === 0 ? 99 : 1).map(x => [x, lv])); };
  branch([0, 0, 0], V.norm(o.lean || [.1, 1, .05]), h, o.rad || .17, 0); k.set({ mat: 'leaves', lm: 'vtx' });
  for (const [p, lv] of tips) { const m = (o.dense || 2) * 3; for (let j = 0; j < m; j++) { if (lv < 2 && r() < .4) continue; const s = r.range(.6, 1.15); const a = r() * TAU, b = r.range(-.9, .9); const u = [Math.cos(a), r.range(-.3, .3), Math.sin(a)], v = V.norm([Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)]); const c = V.add(p, [r.range(-.3, .3), r.range(-.25, .25), r.range(-.3, .3)]); const q = r.int(0, 1) * .5, w = r.int(0, 1) * .5; k.push({ tint: V.mul([1, 1, 1], r.range(.65, 1.2)) }); k.quad(V.sub(V.sub(c, V.mul(u, s / 2)), V.mul(v, s / 2)), V.add(V.sub(c, V.mul(v, s / 2)), V.mul(u, s / 2)), V.add(V.add(c, V.mul(u, s / 2)), V.mul(v, s / 2)), V.sub(V.add(c, V.mul(v, s / 2)), V.mul(u, s / 2)), { uv: [[q, w + .5], [q + .5, w + .5], [q + .5, w], [q, w]] }); k.pop(); } }
  k.pop(); if (o.collide !== false) k.collide(0, 0, 0, .34, 3, .34, { surf: 'wood', tag: 'tree' });
}
export function bush(k, w = 1.6, h = 1.1, seed = 1, n = 26) { const r = rng(seed * 131); k.push({ mat: 'leaves' }); for (let i = 0; i < n; i++) { const a = r() * TAU, e = Math.sqrt(r()), y = r.range(.15, h) * (1 - e * .35); const c = [Math.cos(a) * e * w / 2, y, Math.sin(a) * e * w / 2], s = r.range(.45, .8); const t = r() * TAU, b = r.range(-.6, .6); const u = [Math.cos(t), r.range(-.2, .2), Math.sin(t)], v = V.norm([Math.sin(t) * Math.sin(b), Math.cos(b), -Math.cos(t) * Math.sin(b)]); const q = r.int(0, 1) * .5, ww = r.int(0, 1) * .5; k.push({ tint: V.mul([1, 1, 1], r.range(.5, 1.1) * (.55 + .45 * y / h)) }); k.quad(V.sub(V.sub(c, V.mul(u, s / 2)), V.mul(v, s / 2)), V.add(V.sub(c, V.mul(v, s / 2)), V.mul(u, s / 2)), V.add(V.add(c, V.mul(u, s / 2)), V.mul(v, s / 2)), V.sub(V.add(c, V.mul(v, s / 2)), V.mul(u, s / 2)), { uv: [[q, ww + .5], [q + .5, ww + .5], [q + .5, ww], [q, ww]] }); k.pop(); } k.pop(); }
export function grassTuft(k, w = .6, h = .3, seed = 1) { const r = rng(seed * 17); k.push({ mat: 'grass', tint: V.mul([1, 1, 1], r.range(.7, 1.15)) }); for (let i = 0; i < 3; i++) { const a = r() * PI, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, ox = r.range(-.1, .1), oz = r.range(-.1, .1); const u0 = r.int(0, 3) * .25; k.quad([ox - c, -.02, oz - s], [ox + c, -.02, oz + s], [ox + c * 1.1, h, oz + s * 1.1], [ox - c * 1.1, h, oz - s * 1.1], { uv: [[u0, 1], [u0 + .25, 1], [u0 + .25, 0], [u0, 0]] }); } k.pop(); }
// ---- roof plant ------------------------------------------------------------------------------------------------------
export function acUnit(k, w = 1.3, h = .9, d = .9) { k.push({ mat: 'cabinet', tint: [.7, .72, .75] }); k.bbox(0, .08, 0, w, h, d, .02, { sub: .5 }); k.set({ mat: 'louver', uvs: 1.4 }); for (const s of [1, -1]) k.at(0, 0, 0, s > 0 ? 0 : PI, () => k.quad([-w / 2 + .08, .2, d / 2 + .002], [w / 2 - .08, .2, d / 2 + .002], [w / 2 - .08, h - .05, d / 2 + .002], [-w / 2 + .08, h - .05, d / 2 + .002], { n: [0, 0, 1] })); k.set({ mat: 'steel', uvs: 1 }); k.at(0, h + .08, 0, () => { k.lathe([[.34, 0], [.34, .08], [.3, .08], [.3, .02], [0, .02]], 16); }); k.pop(); k.collide(0, 0, 0, w, h + .1, d, { tag: 'ac' }); }
export function bollardLight(k, g) { const gi = k.groupId(g); k.push({ mat: 'metalDark' }); k.bbox(0, 0, 0, .16, .62, .16, .015); k.pop(); k.push({ mat: 'emissive', tint: AMBER, emis: 6, group: gi, shadow: false }); k.box(-.06, .46, .081, .06, .54, .084, 'Z'); k.pop(); k.light(g, { type: 'sphere', p: [0, .5, .16], r: .04, power: .5, breakable: false }); }
// ---- big dish ----------------------------------------------------------------------------------------------------------
// reflector looks along +Z in local space, vertex at origin. Recorded as a dynamic object so it can turn.
export function dishReflector(k, R = 12, o = {}) {
  const f = R * .72, y = r => r * r / (4 * f); const seg = 48, rings = 10; k.push({ mat: 'dish', uvs: 1 });
  const ring = (r0, r1, back) => { const ids = []; for (let i = 0; i <= seg; i++) for (const r of [r0, r1]) { const a = i / seg * TAU, n = V.norm([-r / (2 * f) * Math.cos(a), -r / (2 * f) * Math.sin(a), 1]); const nn = back ? V.mul(n, -1) : n; const zoff = back ? -.12 : 0; ids.push(k.vert([Math.cos(a) * r, Math.sin(a) * r, y(r) + zoff], nn, [i / seg * 24, r / R * 5], [-Math.sin(a), Math.cos(a), 0, 1])); } for (let i = 0; i < seg; i++) { const q = i * 2; if (!back) { k.tri(ids[q], ids[q + 1], ids[q + 3]); k.tri(ids[q], ids[q + 3], ids[q + 2]); } else { k.tri(ids[q], ids[q + 3], ids[q + 1]); k.tri(ids[q], ids[q + 2], ids[q + 3]); } } };
  for (let j = 0; j < rings; j++) { ring(R * j / rings, R * (j + 1) / rings, false); } k.set({ tint: [.42, .44, .5] }); for (let j = 0; j < rings; j += 2) ring(R * j / rings, R * (j + 2) / rings, true);
  k.set({ mat: 'steel', tint: [1.0, 1.05, 1.15] }); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, c = Math.cos(a), s = Math.sin(a), nx = [-s * .022, c * .022]; for (let j = 0; j < 6; j++) { const r0 = R * (.10 + .9 * j / 6), r1 = R * (.10 + .9 * (j + 1) / 6), z0 = y(r0) + .03, z1 = y(r1) + .03; k.quad([c * r0 - nx[0], s * r0 - nx[1], z0], [c * r1 - nx[0], s * r1 - nx[1], z1], [c * r1 + nx[0], s * r1 + nx[1], z1], [c * r0 + nx[0], s * r0 + nx[1], z0], { n: [0, 0, 1] }); } } for (const rr of [.22, .4, .58, .77]) for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = (i + 1) / 48 * TAU, r0 = R * rr - .022, r1 = r0 + .044, z = y(r0) + .03; k.quad([Math.cos(a) * r0, Math.sin(a) * r0, z], [Math.cos(a) * r1, Math.sin(a) * r1, z], [Math.cos(b) * r1, Math.sin(b) * r1, z], [Math.cos(b) * r0, Math.sin(b) * r0, z], { n: [0, 0, 1] }); }
  k.set({ mat: 'steel', tint: [1.7, 1.75, 1.9] }); const rim = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; rim.push([Math.cos(a) * R, Math.sin(a) * R, y(R) - .05]); } k.tube(rim, .1, 5);
  k.set({ mat: 'steel', tint: [1.2, 1.2, 1.35] }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, c = Math.cos(a), s = Math.sin(a); const p = []; for (let j = 0; j <= 5; j++) { const r = 1.4 + (R - 1.6) * j / 5; p.push([c * r, s * r, y(r) - .25 - (1 - j / 5) * 1.5]); } k.tube(p, .07, 4); for (let j = 0; j < 5; j++) { const r = 1.4 + (R - 1.6) * j / 5, r2 = 1.4 + (R - 1.6) * (j + 1) / 5; k.cyl(p[j], [c * r2, s * r2, y(r2) - .12], .045, .045, 3, { caps: false, sub: 99 }); k.cyl(p[j], [c * r, s * r, y(r) - .12], .045, .045, 3, { caps: false, sub: 99 }); } }
  for (const rr of [.38, .68]) { const c = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU, r = R * rr; c.push([Math.cos(a) * r, Math.sin(a) * r, y(r) - .25 - (1 - (r - 1.4) / (R - 1.6)) * 1.5]); } k.tube(c, .055, 4); }
  k.set({ tint: [1.9, 1.95, 2.1] }); const F = [0, 0, f * .98]; for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, r = R * .72; const b = [Math.cos(a) * r, Math.sin(a) * r, y(r)]; for (const q of [-.22, .22]) k.cyl([b[0] - Math.sin(a) * q, b[1] + Math.cos(a) * q, b[2]], F, .07, .05, 5, { sub: 99, caps: false }); }
  k.set({ mat: 'dish', tint: [.8, .8, .85] }); k.push(); k.move(0, 0, f * .9); k.rx(PI / 2); k.lathe([[0, -.3], [.5, -.3], [.62, 0], [.62, .9], [.35, 1.3], [0, 1.35]], 14); k.pop(); k.pop();
}
export function dishMount(k, H = 9) { // yoke + conical truss pedestal; dish pivot ends up at (0,H,0)
  k.push({ mat: 'steel', tint: [1.1, 1.08, 1.05] }); const n = 8; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, r0 = 5.2, r1 = 2.6, h = H * .62; const P = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; k.cyl(P(a, r0, 0), P(a, r1, h), .2, .16, 6, { sub: 2 }); k.cyl(P(a, r0, 0), P(b, (r0 + r1) / 2, h / 2), .09, .09, 4, { sub: 3 }); k.cyl(P(b, r0, 0), P(a, (r0 + r1) / 2, h / 2), .09, .09, 4, { sub: 3 }); k.cyl(P(a, (r0 + r1) / 2, h / 2), P(b, (r0 + r1) / 2, h / 2), .1, .1, 4, { sub: 3 }); k.cyl(P(a, (r0 + r1) / 2, h / 2), P(b, r1, h), .08, .08, 4, { sub: 3 }); k.cyl(P(b, (r0 + r1) / 2, h / 2), P(a, r1, h), .08, .08, 4, { sub: 3 }); }
  k.set({ mat: 'metalDark', tint: [1.4, 1.4, 1.45] }); k.at(0, H * .62, 0, () => { k.lathe([[0, 0], [3.0, 0], [3.0, .5], [2.6, .7], [2.6, 1.2], [0, 1.2]], 24); k.bbox(0, 1.2, 0, 3.6, .7, 2.2, .1, { sub: .8 }); for (const s of [-1, 1]) { k.push(); k.extrude([[s * 1.8 - .35, 1.5], [s * 1.8 + .35, 1.5], [s * 1.8 + .3, 3.9], [s * 1.8 - .3, 3.9]], .9); k.pop(); } k.bbox(0, 1.2, -1.3, 2.2, 1.8, 1.4, .06, { sub: .8 }); }); k.pop();
}
