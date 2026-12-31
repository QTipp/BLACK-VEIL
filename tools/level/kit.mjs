// BLACK VEIL – geometry kit.
// A small modelling toolkit used at build time to author levels in code.
// Everything it emits ends up in a compact binary the runtime can draw directly.
import { MATERIALS } from './materials.mjs';

const TAU = Math.PI * 2;
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};

export function rng(seed) {
  let s = seed >>> 0 || 1;
  const f = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = a => a[Math.floor(f() * a.length)];
  f.int = (a, b) => Math.floor(f.range(a, b + 0.99999));
  return f;
}

// 3x4 column-major affine: [r00 r10 r20 r01 r11 r21 r02 r12 r22 tx ty tz]
const I34 = () => [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
function mul34(a, b) {
  const r = new Array(12);
  for (let c = 0; c < 4; c++) {
    const x = b[c * 3], y = b[c * 3 + 1], z = b[c * 3 + 2];
    r[c * 3] = a[0] * x + a[3] * y + a[6] * z + (c === 3 ? a[9] : 0);
    r[c * 3 + 1] = a[1] * x + a[4] * y + a[7] * z + (c === 3 ? a[10] : 0);
    r[c * 3 + 2] = a[2] * x + a[5] * y + a[8] * z + (c === 3 ? a[11] : 0);
  }
  return r;
}
const tp = (m, p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2] + m[9], m[1] * p[0] + m[4] * p[1] + m[7] * p[2] + m[10], m[2] * p[0] + m[5] * p[1] + m[8] * p[2] + m[11]];
const tn = (m, n) => V.norm([m[0] * n[0] + m[3] * n[1] + m[6] * n[2], m[1] * n[0] + m[4] * n[1] + m[7] * n[2], m[2] * n[0] + m[5] * n[1] + m[8] * n[2]]);

export class Kit {
  constructor(name) {
    this.name = name;
    this.pos = []; this.nrm = []; this.tan = []; this.uv = []; this.lmuv = []; this.tint = []; this.misc = [];
    this.vzone = []; this.vchart = [];
    this.tris = [];             // {a,b,c, mat, zone, kind}
    this.charts = []; this.colliders = []; this.walks = []; this.lights = []; this.groups = []; this.objects = {};
    this.zones = []; this.markers = {}; this.occluders = [];
    this.m = I34(); this.stack = [];
    this.st = { mat: 'concrete', tint: [1, 1, 1], lm: 'vtx', density: 16, zone: null, emis: 0, group: 0, uvs: 1, uvo: [0, 0], cull: true, shadow: true, wet: 1 };
    this.sst = []; this.obj = null;
  }
  // ---- state ------------------------------------------------------------
  push(o) { this.stack.push(this.m.slice()); this.sst.push({ ...this.st }); if (o) this.set(o); return this; }
  pop() { this.m = this.stack.pop(); this.st = this.sst.pop(); return this; }
  set(o) { Object.assign(this.st, o); return this; }
  at(x, y, z, yaw = 0, fn) {
    if (fn === undefined && typeof yaw === 'function') { fn = yaw; yaw = 0; }
    this.push(); this.move(x, y, z); if (yaw) this.ry(yaw); if (fn) { fn(this); this.pop(); } return this;
  }
  move(x, y, z) { this.m = mul34(this.m, [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z]); return this; }
  ry(a) { const c = Math.cos(a), s = Math.sin(a); this.m = mul34(this.m, [c, 0, -s, 0, 1, 0, s, 0, c, 0, 0, 0]); return this; }
  rx(a) { const c = Math.cos(a), s = Math.sin(a); this.m = mul34(this.m, [1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0]); return this; }
  rz(a) { const c = Math.cos(a), s = Math.sin(a); this.m = mul34(this.m, [c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0]); return this; }
  scale(x, y = x, z = x) { this.m = mul34(this.m, [x, 0, 0, 0, y, 0, 0, 0, z, 0, 0, 0]); return this; }
  world(p) { return tp(this.m, p); }

  // ---- zones: chunk + light-group sets -------------------------------------
  zone(name, boxes, opt = {}) { this.zones.push({ name, boxes, ...opt, id: this.zones.length }); return this.zones.length - 1; }
  zoneAt(p) {
    for (const z of this.zones) for (const b of z.boxes) if (p[0] >= b[0] && p[1] >= b[1] && p[2] >= b[2] && p[0] <= b[3] && p[1] <= b[4] && p[2] <= b[5]) return z.id;
    return this.zones.length - 1;
  }
  // ---- raw vertices ---------------------------------------------------------
  vert(p, n, uv, tan, opts) {
    const st = this.st, wp = tp(this.m, p), wn = tn(this.m, n);
    const i = this.pos.length / 3;
    this.pos.push(wp[0], wp[1], wp[2]); this.nrm.push(wn[0], wn[1], wn[2]);
    const wt = tan ? tn(this.m, tan) : [1, 0, 0];
    this.tan.push(wt[0], wt[1], wt[2], tan ? (tan[3] ?? 1) : 1);
    this.uv.push(uv[0], uv[1]); this.lmuv.push(0, 0);
    const t = opts?.tint || st.tint; this.tint.push(t[0], t[1], t[2], opts?.ao ?? 1);
    this.misc.push(st.emis, st.group, st.wet);
    this.vzone.push(-1); this.vchart.push(-1);
    return i;
  }
  tri(a, b, c) {
    const st = this.st;
    this.tris.push({ a, b, c, mat: st.mat, zone: st.zone, obj: this.obj, kind: st.lm === 'tex' ? 0 : 1, shadow: st.shadow });
  }
  // automatic planar UVs from the dominant axis of the local normal
  autoUV(p, n) {
    const M = MATERIALS[this.st.mat]; const s = 1 / (M.scale * this.st.uvs), o = this.st.uvo;
    const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    if (ay >= ax && ay >= az) return [[p[0] * s + o[0], p[2] * s + o[1]], [1, 0, 0, n[1] > 0 ? -1 : 1]];
    if (ax >= az) return [[p[2] * s + o[0], -p[1] * s + o[1]], [0, 0, 1, n[0] > 0 ? 1 : -1]];
    return [[p[0] * s + o[0], -p[1] * s + o[1]], [1, 0, 0, n[2] > 0 ? -1 : 1]];
  }
  // planar convex polygon, counter-clockwise seen from the front
  poly(pts, o = {}) {
    let n = o.n;
    if (!n) n = V.norm(V.cross(V.sub(pts[1], pts[0]), V.sub(pts[2], pts[0])));
    const ids = []; let chart = null;
    if (this.st.lm === 'tex' && !this.obj) chart = o.chart || this.chartFor(pts, n);
    for (let i = 0; i < pts.length; i++) {
      const [auv, atan] = this.autoUV(pts[i], n);
      const uv = o.uv ? o.uv[i] : auv; let tan = atan;
      if (o.uv && pts.length >= 3) tan = o.tan || planarTangent(pts, o.uv, n);
      const id = this.vert(pts[i], o.ns ? o.ns[i] : n, uv, tan, { tint: o.tints ? o.tints[i] : undefined });
      if (chart) this.vchart[id] = chart.id;
      ids.push(id);
    }
    for (let i = 1; i + 1 < ids.length; i++) this.tri(ids[0], ids[i], ids[i + 1]);
    return ids;
  }
  // chart covering a planar polygon (axes follow the first edge)
  chartFor(pts, n) {
    const w = pts.map(p => tp(this.m, p)); const wn = tn(this.m, n);
    let u = V.norm(V.sub(w[1], w[0])); let v = V.norm(V.cross(wn, u));
    return this.chart(w, u, v, wn);
  }
  chart(worldPts, u, v, n, density) {
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const p of worldPts) { const a = V.dot(p, u), b = V.dot(p, v); u0 = Math.min(u0, a); u1 = Math.max(u1, a); v0 = Math.min(v0, b); v1 = Math.max(v1, b); }
    const d = V.dot(worldPts[0], n);
    const o = V.add(V.add(V.mul(u, u0), V.mul(v, v0)), V.mul(n, d));
    const c = { id: this.charts.length, o, u, v, n, w: u1 - u0, h: v1 - v0, density: density || this.st.density, zone: -1 };
    this.charts.push(c); return c;
  }
  quad(a, b, c, d, o) { return this.poly([a, b, c, d], o); }
  // quad subdivided into a grid (for vertex-lit detail or displacement)
  grid(a, b, c, d, nu, nv, o = {}) {
    const n0 = o.n || V.norm(V.cross(V.sub(b, a), V.sub(d, a)));
    const ids = [];
    const P = (i, j) => { const s = i / nu, t = j / nv; const p = V.lerp(V.lerp(a, b, s), V.lerp(d, c, s), t); return o.disp ? o.disp(p, s, t, n0) : p; };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = P(i, j); let n = n0;
      if (o.disp) { const e = 0.5; const px = P(Math.min(nu, i + e), j), qx = P(Math.max(0, i - e), j), py = P(i, Math.min(nv, j + e)), qy = P(i, Math.max(0, j - e)); n = V.norm(V.cross(V.sub(px, qx), V.sub(py, qy))); }
      const [auv, tan] = this.autoUV(p, n0);
      const uv = o.uv ? [o.uv[0][0] + (o.uv[1][0] - o.uv[0][0]) * (i / nu), o.uv[0][1] + (o.uv[1][1] - o.uv[0][1]) * (j / nv)] : auv;
      ids.push(this.vert(p, n, uv, tan));
    }
    const W = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * W + i; this.tri(ids[k], ids[k + 1], ids[k + W + 1]); this.tri(ids[k], ids[k + W + 1], ids[k + W]); }
    return ids;
  }
  // ---- solids -----------------------------------------------------------------
  // sharp box; faces string subset of 'xXyYzZ' (lower = negative side)
  box(x0, y0, z0, x1, y1, z1, faces = 'xXyYzZ') {
    if (faces.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], { n: [1, 0, 0] });
    if (faces.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], { n: [-1, 0, 0] });
    if (faces.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], { n: [0, 1, 0] });
    if (faces.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], { n: [0, -1, 0] });
    if (faces.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], { n: [0, 0, 1] });
    if (faces.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], { n: [0, 0, -1] });
    return this;
  }
  // bevelled box centred on x/z, sitting on y0. Faces, edges and corners share vertices (24 for a plain box).
  // sub = subdivision of big faces for vertex lighting
  bbox(cx, y0, cz, w, h, d, b = 0.012, o = {}) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y1 = y0 + h, z0 = cz - d / 2, z1 = cz + d / 2;
    b = Math.min(b, w * 0.45, h * 0.45, d * 0.45);
    const sub = o.sub || 0.7, S = l => Math.max(1, Math.min(8, Math.round(l / sub)));
    const F = o.faces || (y0 <= 0.0001 && this.m[10] === 0 ? 'xXYzZ' : 'xXyYzZ');
    const K = {}; // corner vertex ids: K[axis][sx][sy][sz]
    const key = (a, sx, sy, sz) => a + (sx > 0 ? 1 : 0) + (sy > 0 ? 1 : 0) + (sz > 0 ? 1 : 0);
    const g = (a, bb, c, dd, n, lu, lv, name, sg) => { const nu = S(lu), nv = S(lv); const ids = this.grid(a, bb, c, dd, nu, nv, { n }); const W = nu + 1; const q = [ids[0], ids[nu], ids[nv * W + nu], ids[nv * W]]; sg.forEach((t, i) => { K[key(name, ...t)] = q[i]; }); };
    if (F.includes('X')) g([x1, y0 + b, z1 - b], [x1, y0 + b, z0 + b], [x1, y1 - b, z0 + b], [x1, y1 - b, z1 - b], [1, 0, 0], d, h, 'x', [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]);
    if (F.includes('x')) g([x0, y0 + b, z0 + b], [x0, y0 + b, z1 - b], [x0, y1 - b, z1 - b], [x0, y1 - b, z0 + b], [-1, 0, 0], d, h, 'x', [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]);
    if (F.includes('Y')) g([x0 + b, y1, z1 - b], [x1 - b, y1, z1 - b], [x1 - b, y1, z0 + b], [x0 + b, y1, z0 + b], [0, 1, 0], w, d, 'y', [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]);
    if (F.includes('y')) g([x0 + b, y0, z0 + b], [x1 - b, y0, z0 + b], [x1 - b, y0, z1 - b], [x0 + b, y0, z1 - b], [0, -1, 0], w, d, 'y', [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]);
    if (F.includes('Z')) g([x0 + b, y0 + b, z1], [x1 - b, y0 + b, z1], [x1 - b, y1 - b, z1], [x0 + b, y1 - b, z1], [0, 0, 1], w, h, 'z', [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]);
    if (F.includes('z')) g([x1 - b, y0 + b, z0], [x0 + b, y0 + b, z0], [x0 + b, y1 - b, z0], [x1 - b, y1 - b, z0], [0, 0, -1], w, h, 'z', [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]);
    if (o.nobevel) return this;
    const P3 = i => [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]], N3 = i => [this.nrm[i * 3], this.nrm[i * 3 + 1], this.nrm[i * 3 + 2]];
    const T = (a, bb, c) => { if (a === undefined || bb === undefined || c === undefined) return; const n = V.cross(V.sub(P3(bb), P3(a)), V.sub(P3(c), P3(a))); const m = V.add(V.add(N3(a), N3(bb)), N3(c)); V.dot(n, m) >= 0 ? this.tri(a, bb, c) : this.tri(a, c, bb); };
    const Q = (a, bb, c, dd) => { T(a, bb, c); T(a, c, dd); };
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      Q(K[key('x', s, -1, t)], K[key('x', s, 1, t)], K[key('z', s, 1, t)], K[key('z', s, -1, t)]);   // vertical
      Q(K[key('y', -1, s, t)], K[key('y', 1, s, t)], K[key('z', 1, s, t)], K[key('z', -1, s, t)]);   // along x
      Q(K[key('y', s, t, -1)], K[key('y', s, t, 1)], K[key('x', s, t, 1)], K[key('x', s, t, -1)]);   // along z
      for (const u of [-1, 1]) T(K[key('x', s, t, u)], K[key('y', s, t, u)], K[key('z', s, t, u)]);
    }
    return this;
  }
  // cylinder / cone between two points
  cyl(a, b, r0, r1 = r0, seg = 10, o = {}) {
    const ax = V.norm(V.sub(b, a)), L = V.len(V.sub(b, a));
    let u = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : V.norm(V.cross([0, 1, 0], ax)); const w = V.norm(V.cross(ax, u)); u = V.cross(w, ax);
    const M = MATERIALS[this.st.mat], s = 1 / (M.scale * this.st.uvs), rings = Math.max(1, Math.min(o.rings || Math.ceil(L / (o.sub || 1.0)), 24));
    const ids = []; const slope = (r0 - r1) / L; const arc = o.arc ?? TAU, a0 = o.a0 || 0;
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
      const t = j / rings, an = a0 + i / seg * arc, c = Math.cos(an), sn = Math.sin(an), r = r0 + (r1 - r0) * t;
      const d = V.add(V.mul(u, c), V.mul(w, sn)); const p = V.add(V.add(a, V.mul(ax, L * t)), V.mul(d, r));
      const n = V.norm(V.add(d, V.mul(ax, slope))); const tan = V.add(V.mul(u, -sn), V.mul(w, c));
      ids.push(this.vert(p, n, [i / seg * arc * Math.max(r0, r1) * s + this.st.uvo[0], L * t * s + this.st.uvo[1]], [...tan, 1]));
    }
    const W = seg + 1;
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const k = j * W + i; this.tri(ids[k], ids[k + 1], ids[k + W + 1]); this.tri(ids[k], ids[k + W + 1], ids[k + W]); }
    const cap = (p, n, r, flip) => {
      const pts = []; for (let i = 0; i < seg; i++) { const an = a0 + i / seg * arc; pts.push(V.add(p, V.add(V.mul(u, Math.cos(an) * r), V.mul(w, Math.sin(an) * r)))); }
      if (flip) pts.reverse(); const sv = this.st.lm; this.st.lm = 'vtx'; this.poly(pts, { n }); this.st.lm = sv;
    };
    if (o.caps !== false && r1 > 0.001 && o.capB !== false) cap(b, ax, r1, false);
    if (o.caps !== false && r0 > 0.001 && o.capA !== false) cap(a, V.mul(ax, -1), r0, true);
    return this;
  }
  // tube along a poly-line, corners rounded
  tube(pts, r, seg = 8, o = {}) {
    let P = pts;
    if (o.round) { // chaikin-ish corner rounding
      const out = [pts[0]];
      for (let i = 1; i + 1 < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], c = pts[i + 1]; const da = V.sub(a, b), dc = V.sub(c, b); const la = V.len(da), lc = V.len(dc); const R = Math.min(o.round, la * 0.45, lc * 0.45);
        const p = V.add(b, V.mul(V.norm(da), R)), q = V.add(b, V.mul(V.norm(dc), R)); const n = o.rsteps || 4;
        for (let k = 0; k <= n; k++) { const t = k / n; out.push(V.lerp(V.lerp(p, b, t), V.lerp(b, q, t), t)); }
      }
      out.push(pts[pts.length - 1]); P = out;
    }
    const M = MATERIALS[this.st.mat], s = 1 / (M.scale * this.st.uvs); const ids = [];
    let prevU = null, len = 0; const N = P.length;
    for (let j = 0; j < N; j++) {
      const t = V.norm(j === 0 ? V.sub(P[1], P[0]) : j === N - 1 ? V.sub(P[N - 1], P[N - 2]) : V.add(V.norm(V.sub(P[j], P[j - 1])), V.norm(V.sub(P[j + 1], P[j]))));
      let u = prevU ? V.norm(V.sub(prevU, V.mul(t, V.dot(prevU, t)))) : (Math.abs(t[1]) > 0.9 ? V.norm(V.cross([1, 0, 0], t)) : V.norm(V.cross([0, 1, 0], t))); prevU = u; const w = V.cross(t, u);
      if (j) len += V.len(V.sub(P[j], P[j - 1]));
      const rr = typeof r === 'function' ? r(j / (N - 1)) : r;
      for (let i = 0; i <= seg; i++) { const an = i / seg * TAU, c = Math.cos(an), sn = Math.sin(an); const d = V.add(V.mul(u, c), V.mul(w, sn)); ids.push(this.vert(V.add(P[j], V.mul(d, rr)), d, [i / seg * TAU * rr * s, len * s], [...V.add(V.mul(u, -sn), V.mul(w, c)), 1])); }
    }
    const W = seg + 1;
    for (let j = 0; j + 1 < N; j++) for (let i = 0; i < seg; i++) { const k = j * W + i; this.tri(ids[k], ids[k + 1], ids[k + W + 1]); this.tri(ids[k], ids[k + W + 1], ids[k + W]); }
    if (o.caps) { for (const [e, sgn] of [[0, -1], [N - 1, 1]]) { const c = P[e], t = V.norm(e ? V.sub(P[N - 1], P[N - 2]) : V.sub(P[0], P[1])); const b = ids.slice(e * W, e * W + seg).map(i => i); const ctr = this.vertW(c, t); for (let i = 0; i < seg; i++) { const a = b[i], d = b[(i + 1) % seg]; sgn > 0 ? this.tri(ctr, a, d) : this.tri(ctr, d, a); } } }
    return this;
  }
  vertW(p, n) { return this.vert(p, n, [0, 0], [1, 0, 0, 1]); }
  // surface of revolution around local Y. profile [[r,y],...] from bottom to top (outside faces out)
  lathe(profile, seg = 16, o = {}) {
    const ids = [], M = MATERIALS[this.st.mat], s = 1 / (M.scale * this.st.uvs); const arc = o.arc ?? TAU; let len = 0; const N = profile.length;
    // split normals at sharp corners
    const rows = [];
    for (let j = 0; j < N; j++) {
      const p = profile[j]; const nA = j > 0 ? nrm2(profile[j - 1], p) : null, nB = j < N - 1 ? nrm2(p, profile[j + 1]) : null; if (j) len += Math.hypot(p[0] - profile[j - 1][0], p[1] - profile[j - 1][1]);
      if (nA && nB && nA[0] * nB[0] + nA[1] * nB[1] < (o.crease ?? 0.8)) { rows.push([p, nA, len, false]); rows.push([p, nB, len, true]); }
      else { const n = nA && nB ? [(nA[0] + nB[0]) / 2, (nA[1] + nB[1]) / 2] : (nA || nB); rows.push([p, n, len, false]); }
    }
    for (const [p, n, l] of rows) for (let i = 0; i <= seg; i++) { const an = i / seg * arc, c = Math.cos(an), sn = Math.sin(an); ids.push(this.vert([c * p[0], p[1], -sn * p[0]], V.norm([c * n[0], n[1], -sn * n[0]]), [i / seg * arc * Math.max(0.05, p[0]) * s, l * s], [-sn, 0, -c, 1])); }
    const W = seg + 1;
    for (let j = 0; j + 1 < rows.length; j++) { if (rows[j + 1][3]) continue; for (let i = 0; i < seg; i++) { const k = j * W + i; this.tri(ids[k], ids[k + 1], ids[k + W + 1]); this.tri(ids[k], ids[k + W + 1], ids[k + W]); } }
    return this;
  }
  sphere(c, r, seg = 12, rings = 8, sy = 1) { const p = []; for (let j = 0; j <= rings; j++) { const a = -Math.PI / 2 + j / rings * Math.PI; p.push([Math.cos(a) * r, Math.sin(a) * r * sy]); } this.push(); this.move(...c); this.lathe(p, seg, { crease: -2 }); this.pop(); return this; }
  // extrude a 2D polygon (CCW in XY) along +Z by depth d, sharp edges
  extrude(pts, d, o = {}) {
    const n = pts.length;
    const smooth = o.smooth;
    if (o.caps !== false) { this.poly(pts.map(p => [p[0], p[1], d]), { n: [0, 0, 1] }); this.poly(pts.slice().reverse().map(p => [p[0], p[1], 0]), { n: [0, 0, -1] }); }
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n]; const nn = V.norm([b[1] - a[1], a[0] - b[0], 0]);
      if (o.skip?.includes(i)) continue;
      this.poly([[a[0], a[1], d], [a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], d]], { n: nn });
    }
    return this;
  }
  // ---- architecture --------------------------------------------------------------
  // rectangular face on a plane with rectangular holes, sharing one light-map chart.
  // o = origin, u/v = unit axes, w/h size, holes [[u0,v0,u1,v1]]
  panel(o, u, v, w, h, holes = [], opt = {}) {
    const n = V.cross(u, v); const us = new Set([0, w]), vs = new Set([0, h]);
    for (const H of holes) { us.add(cl(H[0], 0, w)); us.add(cl(H[2], 0, w)); vs.add(cl(H[1], 0, h)); vs.add(cl(H[3], 0, h)); }
    // extra splits keep vertices close enough for smooth shading / zones
    const U = [...us].sort((a, b) => a - b), Vv = [...vs].sort((a, b) => a - b);
    const P = (a, b) => V.add(o, V.add(V.mul(u, a), V.mul(v, b)));
    let chart = null; if (this.st.lm === 'tex' && !this.obj) { const wp = [P(0, 0), P(w, 0), P(w, h), P(0, h)].map(p => tp(this.m, p)); chart = this.chart(wp, tn(this.m, u), tn(this.m, v), tn(this.m, n)); }
    for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < Vv.length; j++) {
      const cu = (U[i] + U[i + 1]) / 2, cv = (Vv[j] + Vv[j + 1]) / 2;
      if (holes.some(H => cu > H[0] && cu < H[2] && cv > H[1] && cv < H[3])) continue;
      this.poly([P(U[i], Vv[j]), P(U[i + 1], Vv[j]), P(U[i + 1], Vv[j + 1]), P(U[i], Vv[j + 1])], { n, chart });
    }
    return chart;
  }
  // straight wall from (x0,z0) to (x1,z1), thickness t, height y0..y1. The "left" side (looking a->b) is side A.
  // openings: [u0,u1,y0,y1] in metres along the wall / absolute heights
  wall(x0, z0, x1, z1, y0, y1, t, o = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), d = [(x1 - x0) / L, 0, (z1 - z0) / L], nL = [d[2], 0, -d[0]]; // left-hand normal
    const up = [0, 1, 0]; const H = y1 - y0; const op = (o.openings || []).map(p => [p[0], p[2] - y0, p[1], p[3] - y0]);
    const base = this.st.mat; const h2 = t / 2;
    const A0 = [x0 + nL[0] * h2, y0, z0 + nL[2] * h2], B0 = [x1 - nL[0] * h2, y0, z1 - nL[2] * h2];
    // side A: normal nL. u must satisfy u x v = n with v = up -> u = up x n
    const uA = V.cross(up, nL), uB = V.cross(up, V.mul(nL, -1));
    const flipA = V.dot(uA, d) < 0;
    const mapH = (rev) => op.map(p => rev ? [L - p[2], p[1], L - p[0], p[3]] : [p[0], p[1], p[2], p[3]]);
    this.set({ mat: o.matA || base });
    if (o.sideA !== false) this.panel(flipA ? V.add(A0, V.mul(d, L)) : A0, uA, up, L, H, mapH(flipA));
    this.set({ mat: o.matB || base });
    const flipB = V.dot(uB, d) < 0;
    if (o.sideB !== false) this.panel(flipB ? B0 : V.sub(B0, V.mul(d, L)), uB, up, L, H, mapH(flipB));
    this.set({ mat: o.matEdge || base });
    if (o.top !== false) { const a = [x0, y1, z0], b = [x1, y1, z1]; this.quad(V.add(a, V.mul(nL, -h2)), V.add(b, V.mul(nL, -h2)), V.add(b, V.mul(nL, h2)), V.add(a, V.mul(nL, h2)), { n: up }); }
    if (o.ends !== false) {
      const e = (px, pz, dir) => { const a = [px + nL[0] * h2, y0, pz + nL[2] * h2], b = [px - nL[0] * h2, y0, pz - nL[2] * h2]; const Y = p => [p[0], y1, p[2]]; const n = V.mul(d, dir); dir > 0 ? this.quad(a, b, Y(b), Y(a), { n }) : this.quad(b, a, Y(a), Y(b), { n }); };
      if (o.ends !== 'b') e(x0, z0, -1); if (o.ends !== 'a') e(x1, z1, 1);
    }
    for (const p of op) { // reveals
      const at = (u, v, s) => [x0 + d[0] * u + nL[0] * h2 * s, y0 + v, z0 + d[2] * u + nL[2] * h2 * s];
      const [u0, v0, u1, v1] = p;
      this.quad(at(u0, v0, 1), at(u0, v0, -1), at(u0, v1, -1), at(u0, v1, 1), { n: d }); fixWinding(this, d);
      this.quad(at(u1, v0, -1), at(u1, v0, 1), at(u1, v1, 1), at(u1, v1, -1), { n: V.mul(d, -1) }); fixWinding(this, V.mul(d, -1));
      if (v1 < H - 0.001) { this.quad(at(u0, v1, 1), at(u0, v1, -1), at(u1, v1, -1), at(u1, v1, 1), { n: [0, -1, 0] }); fixWinding(this, [0, -1, 0]); }
      if (v0 > 0.001) { this.quad(at(u0, v0, -1), at(u0, v0, 1), at(u1, v0, 1), at(u1, v0, -1), { n: [0, 1, 0] }); fixWinding(this, [0, 1, 0]); }
    }
    this.set({ mat: base });
    if (o.collide !== false) { // colliders per solid span
      const us = [...new Set([0, L, ...op.flatMap(p => [p[0], p[2]])])].filter(u => u >= 0 && u <= L).sort((a, b) => a - b);
      const yaw = Math.atan2(-d[2], d[0]);
      for (let i = 0; i + 1 < us.length; i++) {
        const c = (us[i] + us[i + 1]) / 2; let spans = [[0, H]];
        for (const p of op) if (c > p[0] && c < p[2]) spans = spans.flatMap(s => { const r = []; if (p[1] > s[0]) r.push([s[0], Math.min(s[1], p[1])]); if (p[3] < s[1]) r.push([Math.max(s[0], p[3]), s[1]]); return r; });
        for (const s of spans) if (s[1] - s[0] > 0.02) this.collide(x0 + d[0] * c, y0 + s[0], z0 + d[2] * c, us[i + 1] - us[i], s[1] - s[0], t, { yaw, surf: o.surf || 'concrete', wall: true, ...(o.col || {}) });
      }
    }
    return { L, d, nL };
  }
  // collider: box centred at x/z, base y, size w(h)d, rotated by yaw. Uses the current transform (yaw + translation only)
  collide(cx, y, cz, w, h, d, o = {}) {
    const p = tp(this.m, [cx, y, cz]); const yaw = (o.yaw || 0) + Math.atan2(-this.m[2], this.m[0]);
    this.colliders.push({ x: p[0], y: p[1], z: p[2], w, h, d, yaw, surf: o.surf || 'metal', sight: o.sight !== false, shot: o.shot !== false, move: o.move !== false, tag: o.tag || '', wall: !!o.wall, thin: !!o.thin, vault: !!o.vault, cover: o.cover !== false, cam: o.cam !== false });
  }
  walk(x0, z0, x1, z1, y0, y1 = y0, axis = null, surf = 'concrete') { this.walks.push({ x0, z0, x1, z1, y0, y1, axis, surf }); }
  marker(name, p, extra = {}) { this.markers[name] = { p: tp(this.m, p), ...extra }; }
  // ---- lights ----------------------------------------------------------------------
  group(name, color, o = {}) { const g = { name, color, on: true, ...o }; const id = this.groups.length; this.groups.push(g); return id; }
  groupId(name) { const i = this.groups.findIndex(g => g.name === name); if (i < 0) throw new Error('no light group ' + name); return i; }
  // type: 'rect' (two half axes + normal), 'tube' (half axis + radius), 'sphere', 'spot'
  light(group, L) {
    const gi = typeof group === 'string' ? this.groupId(group) : group;
    const l = { group: gi, type: 'sphere', p: [0, 0, 0], r: 0.05, power: 1, range: 0, ...L };
    l.p = tp(this.m, l.p); if (l.dir) l.dir = tn(this.m, l.dir); if (l.ax) l.ax = V.sub(tp(this.m, l.ax), tp(this.m, [0, 0, 0])); if (l.ay) l.ay = V.sub(tp(this.m, l.ay), tp(this.m, [0, 0, 0]));
    this.lights.push(l); return l;
  }
  // ---- dynamic objects: geometry recorded in local space, drawn separately ------------
  object(name, fn) { const m = this.m, o = this.obj; this.m = I34(); this.obj = name; this.push({ lm: 'vtx' }); fn(this); this.pop(); this.m = m; this.obj = o; this.objects[name] = true; return this; }
}

function fixWinding(k, n) { // make last quad's winding agree with n
  const t = k.tris, a = t[t.length - 2]; const P = i => [k.pos[i * 3], k.pos[i * 3 + 1], k.pos[i * 3 + 2]];
  const wn = tn(k.m, n); const c = V.cross(V.sub(P(a.b), P(a.a)), V.sub(P(a.c), P(a.a)));
  if (V.dot(c, wn) < 0) for (const q of [t[t.length - 2], t[t.length - 1]]) { const s = q.b; q.b = q.c; q.c = s; }
}
function nrm2(a, b) { const d = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(d[0], d[1]) || 1; return [d[1] / l, -d[0] / l]; }
function cl(x, a, b) { return Math.max(a, Math.min(b, x)); }
function planarTangent(p, uv, n) {
  const e1 = V.sub(p[1], p[0]), e2 = V.sub(p[2], p[0]); const d1 = [uv[1][0] - uv[0][0], uv[1][1] - uv[0][1]], d2 = [uv[2][0] - uv[0][0], uv[2][1] - uv[0][1]];
  const det = d1[0] * d2[1] - d2[0] * d1[1]; if (Math.abs(det) < 1e-12) return [1, 0, 0, 1];
  const r = 1 / det; const t = V.norm(V.mul(V.sub(V.mul(e1, d2[1]), V.mul(e2, d1[1])), r)); const b = V.mul(V.sub(V.mul(e2, d1[0]), V.mul(e1, d2[0])), r);
  return [...t, V.dot(V.cross(n, t), b) < 0 ? -1 : 1];
}
export { tp, tn, mul34 };
