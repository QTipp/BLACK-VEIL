// Skeleton, poses and two-bone IK. Bind pose is a true horizontal T-pose, facing +Z, left = +X.
import { quat, v3, clamp } from '../core/math.js';
export const B = {}; ['hips', 'spine', 'spine2', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'fingL', 'thumbL', 'clavR', 'armR', 'foreR', 'handR', 'fingR', 'thumbR', 'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR', 'tailBL', 'tailBR', 'tailFL', 'tailFR'].forEach((n, i) => { B[n] = i; });
export const NB = 30;
export class Skeleton { constructor(bones) { this.n = bones.length; this.parent = bones.map(b => b.p); this.o = bones.map(b => b.o); this.off = bones.map(b => b.p < 0 ? b.o.slice() : v3.sub(b.o, bones[b.p].o)); this.lim = {}; for (const [k, a, b, e, bend] of [['armL', 'armL', 'foreL', 'handL', [0, 0, 1]], ['armR', 'armR', 'foreR', 'handR', [0, 0, 1]], ['legL', 'thighL', 'shinL', 'footL', [0, 0, -1]], ['legR', 'thighR', 'shinR', 'footR', [0, 0, -1]]]) { const A = this.o[B[a]], M = this.o[B[b]], E = this.o[B[e]]; const a0 = v3.norm(v3.sub(M, A)), a1 = v3.norm(v3.sub(E, M)); const f = x => { const y = v3.norm(v3.sub(bend, v3.mul(x, v3.dot(bend, x)))); return quat.basis(x, y, v3.cross(x, y)); }; this.lim[k] = { a: B[a], b: B[b], e: B[e], l1: v3.dist(A, M), l2: v3.dist(M, E), q0: quat.conj(f(a0)), q1: quat.conj(f(a1)) }; } } }
export class Pose { // local rotations + hip placement in model space
  constructor() { this.q = Array.from({ length: NB }, () => [0, 0, 0, 1]); this.hip = [0, .98, 0]; }
  copy(p) { for (let i = 0; i < NB; i++) { const a = this.q[i], b = p.q[i]; a[0] = b[0]; a[1] = b[1]; a[2] = b[2]; a[3] = b[3]; } this.hip[0] = p.hip[0]; this.hip[1] = p.hip[1]; this.hip[2] = p.hip[2]; return this; }
  mix(p, t) { if (t <= 0) return this; for (let i = 0; i < NB; i++) nlerp(this.q[i], p.q[i], t); for (let k = 0; k < 3; k++) this.hip[k] += (p.hip[k] - this.hip[k]) * t; return this; }
  mixMask(p, t, mask) { if (t <= 0) return this; for (const i of mask) nlerp(this.q[i], p.q[i], t); return this; }
}
function nlerp(a, b, t) { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; let l = 0; for (let k = 0; k < 4; k++) { a[k] += (b[k] * s - a[k]) * t; l += a[k] * a[k]; } l = 1 / Math.sqrt(l); for (let k = 0; k < 4; k++) a[k] *= l; }
export const UPPER = ['spine', 'spine2', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'handL', 'fingL', 'thumbL', 'clavR', 'armR', 'foreR', 'handR', 'fingR', 'thumbR'].map(n => B[n]);
export const ARM_R = ['clavR', 'armR', 'foreR', 'handR', 'fingR', 'thumbR'].map(n => B[n]), ARM_L = ['clavL', 'armL', 'foreL', 'handL', 'fingL', 'thumbL'].map(n => B[n]);
// Works on one pose at a time; keeps world transforms so IK can be layered.
export class Rig {
  constructor(sk) { this.sk = sk; this.p = new Pose(); this.wq = Array.from({ length: NB }, () => [0, 0, 0, 1]); this.wp = Array.from({ length: NB }, () => [0, 0, 0]); }
  begin(hip = [0, .98, 0], hq = [0, 0, 0, 1]) { const p = this.p; for (let i = 0; i < NB; i++) { const q = p.q[i]; q[0] = q[1] = q[2] = 0; q[3] = 1; } p.hip[0] = hip[0]; p.hip[1] = hip[1]; p.hip[2] = hip[2]; p.q[0] = hq.slice(); return this; }
  set(n, x = 0, y = 0, z = 0) { this.p.q[B[n]] = quat.euler(x, y, z); return this; }
  setQ(n, q) { this.p.q[B[n]] = q; return this; }
  fk(from = 0) { const { p, wq, wp, sk } = this; for (let i = from; i < NB; i++) { const pa = sk.parent[i]; if (pa < 0) { wq[i] = p.q[i]; wp[i] = p.hip.slice(); } else { wq[i] = quat.mul(wq[pa], p.q[i]); wp[i] = v3.add(wp[pa], quat.rot(wq[pa], sk.off[i])); } } return this; }
  // place the end joint at target; pole = direction the middle joint should point; endQ = model-space rotation for the end bone
  ik(limb, target, pole, endQ, soft = .995) {
    const L = this.sk.lim[limb], { wq, wp, p, sk } = this; const S = wp[L.a]; let d = v3.sub(target, S), dist = v3.len(d); const mx = (L.l1 + L.l2) * soft, mn = Math.abs(L.l1 - L.l2) + .02; const c = clamp(dist, mn, mx); const dir = dist > 1e-5 ? v3.mul(d, 1 / dist) : [0, -1, 0]; const ca = clamp((L.l1 * L.l1 + c * c - L.l2 * L.l2) / (2 * L.l1 * c), -1, 1), sa = Math.sqrt(1 - ca * ca); let po = v3.sub(pole, v3.mul(dir, v3.dot(pole, dir))); if (v3.len(po) < 1e-4) po = v3.cross(dir, [1, 0, 0]); po = v3.norm(po);
    const E = v3.add(S, v3.add(v3.mul(dir, ca * L.l1), v3.mul(po, sa * L.l1))), T = v3.add(S, v3.mul(dir, c)); const a1 = v3.norm(v3.sub(E, S)), a2 = v3.norm(v3.sub(T, E)); const bend = v3.mul(po, -1); const f = x => { const y = v3.norm(v3.sub(bend, v3.mul(x, v3.dot(bend, x)))); return quat.basis(x, y, v3.cross(x, y)); }; const f2 = x => { const h = v3.norm(v3.cross(a1, bend)); const y = v3.cross(h, x); return quat.basis(x, y, v3.cross(x, y)); };
    wq[L.a] = quat.mul(f(a1), L.q0); wq[L.b] = quat.mul(f2(a2), L.q1); wp[L.b] = E; wp[L.e] = T; p.q[L.a] = quat.mul(quat.conj(wq[sk.parent[L.a]]), wq[L.a]); p.q[L.b] = quat.mul(quat.conj(wq[L.a]), wq[L.b]); if (endQ) { wq[L.e] = endQ; p.q[L.e] = quat.mul(quat.conj(wq[L.b]), endQ); } else wq[L.e] = quat.mul(wq[L.b], p.q[L.e]); return this;
  }
}
// world matrices (rows, 3x4) for the skinning shader
export function skinMatrices(sk, pose, root, out, wq, wp) { // root: {p:[x,y,z], yaw, q?}
  const rq = root.q || quat.axis(0, 1, 0, root.yaw); for (let i = 0; i < NB; i++) { const pa = sk.parent[i]; if (pa < 0) { wq[i] = quat.mul(rq, pose.q[i]); wp[i] = v3.add(root.p, quat.rot(rq, pose.hip)); } else { wq[i] = quat.mul(wq[pa], pose.q[i]); wp[i] = v3.add(wp[pa], quat.rot(wq[pa], sk.off[i])); } const [x, y, z, w] = wq[i], o = sk.o[i], t = wp[i], k = i * 12; const a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - z * w), c = 2 * (x * z + y * w), d = 2 * (x * y + z * w), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - x * w), g = 2 * (x * z - y * w), h = 2 * (y * z + x * w), m = 1 - 2 * (x * x + y * y); out[k] = a; out[k + 1] = b; out[k + 2] = c; out[k + 3] = t[0] - (a * o[0] + b * o[1] + c * o[2]); out[k + 4] = d; out[k + 5] = e; out[k + 6] = f; out[k + 7] = t[1] - (d * o[0] + e * o[1] + f * o[2]); out[k + 8] = g; out[k + 9] = h; out[k + 10] = m; out[k + 11] = t[2] - (g * o[0] + h * o[1] + m * o[2]); } return out;
}
