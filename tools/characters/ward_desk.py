"""Ward at his desk: the same jacket with the hood lowered, collar open and bare hands. Reuses ward.bin's detail maps.
usage: python3 ward_desk.py   (needs work/ch/ward_game.bin from ward_make.py finish)"""
import os, sys, numpy as np
import ward_make as W, gamemesh, rig
from sculpt import container
R = W.R; WORK = W.WORK if hasattr(W, 'WORK') else '/home/claude/work/ch'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/ch/ward_desk.bin')
def lerpk(x, ks): xs, ys = zip(*ks); return np.interp(x, xs, ys)
def noise(u, v, s=0): return (np.sin(u * 3.1 + v * 1.7 + s) + np.sin(u * 5.3 - v * 2.9 + 1.3 + s * 2) * .6 + np.sin(u * 9.7 + v * 4.1 + 4 + s) * .35 + np.sin(u * 2.2 - v * 6.3 + s * 3) * .5) / 2.45
def grid(P, close_v=False, flip=False):  # P[nu,nv,3] -> verts, faces, normals
    nu, nv = P.shape[:2]; idx = np.arange(nu * nv).reshape(nu, nv); f = []; V2 = nv if close_v else nv - 1
    a = idx[:-1, :V2]; b = idx[1:, :V2]; c = idx[1:, np.arange(1, V2 + 1) % nv]; d = idx[:-1, np.arange(1, V2 + 1) % nv]; f = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)]); f = f[:, ::-1] if flip else f; v = P.reshape(-1, 3); return v, f, normals(v, f)
def normals(v, f):
    n = np.zeros_like(v); t = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]);
    for k in range(3): np.add.at(n, f[:, k], t)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hood_down():  # soft roll of cloth round the back of the neck, thicker and lower at the back
    nu, nv = 150, 40; ph = np.linspace(-2.45, 2.45, nu); q = np.abs(ph); t = np.linspace(0, 2 * np.pi, nv, endpoint=False)  # ph 0 = back
    cx = np.sin(ph) * lerpk(q, [(0, .125), (.8, .128), (1.6, .122), (2.1, .110), (2.45, .100)]); cz = -np.cos(ph) * lerpk(q, [(0, .128), (.8, .112), (1.6, .10), (2.1, .118), (2.45, .118)]) - .018; cy = lerpk(q, [(0, 1.512), (.7, 1.528), (1.4, 1.530), (2.0, 1.512), (2.45, 1.478)])
    ro = lerpk(q, [(0, .050), (.7, .046), (1.4, .036), (2.0, .026), (2.45, .013)]); up = lerpk(q, [(0, .046), (.7, .050), (1.4, .044), (2.0, .032), (2.45, .015)]); dn = lerpk(q, [(0, .155), (.5, .135), (1.0, .080), (1.6, .040), (2.45, .016)])
    P = np.zeros((nu, nv, 3)); c, s = np.cos(t), np.sin(t)
    for i in range(nu):
        rad = np.array([np.sin(ph[i]), 0, -np.cos(ph[i])]); fold = 1 + .17 * noise(ph[i] * 1.9, t * .9) + .10 * noise(ph[i] * 4.2, t * 1.3, 2.); v = np.where(s > 0, s * up[i], s * dn[i]); w = np.where(s > 0, 1, 1 - .45 * np.abs(s)); r = c * ro[i] * w * fold; r = r + np.where(s < 0, -.006 * np.abs(s) + .020 * np.abs(s) * np.exp(-(ph[i] / .5) ** 2), 0)
        P[i] = np.stack([cx[i] + rad[0] * r, cy[i] + v * (.94 + .10 * noise(ph[i] * 2.7, t, 5.)), cz[i] + rad[2] * r], 1)
        P[i, :, 1] += .010 * np.sin(ph[i] * 6 + 1) * np.clip(s, 0, 1) - .012 * np.exp(-((t - 1.45) / .30) ** 2) * (1 + .5 * np.sin(ph[i] * 9))  # crease along the top where the opening folds in
    v, f, n = grid(P, True); return v, f, n
def collar():  # standing collar, open at the throat; outer and inner faces
    nu, nv = 110, 12; ph = np.linspace(-2.78, 2.78, nu); q = np.abs(ph); h = np.linspace(0, 1, nv); b = np.zeros((nu, 3)); b[:, 0] = np.sin(ph) * lerpk(q, [(0, .088), (1.2, .092), (2.0, .086), (2.5, .088), (2.78, .092)]); b[:, 2] = -np.cos(ph) * lerpk(q, [(0, .088), (1.2, .080), (2.0, .098), (2.78, .112)]) - .010; b[:, 1] = lerpk(q, [(0, 1.538), (1.0, 1.530), (1.8, 1.508), (2.4, 1.470), (2.78, 1.425)])
    H = lerpk(q, [(0, .056), (1.0, .062), (1.8, .074), (2.4, .082), (2.78, .078)]); fl = lerpk(q, [(0, .006), (1.2, .010), (2.0, .020), (2.5, .034), (2.78, .046)])
    P = np.zeros((nu, nv, 3))
    for i in range(nu): rad = np.array([np.sin(ph[i]), 0, -np.cos(ph[i])]); o = fl[i] * h ** 1.6 + .0035 * noise(ph[i] * 4, h * 2); P[i] = b[i] + rad[None] * o[:, None]; P[i, :, 1] += H[i] * h * (1 - .10 * (h ** 3) * smooth(1.8, 2.6, q[i])) + .003 * noise(ph[i] * 3, h, 1.)
    v, f, n = grid(P, False, True); a = P.copy()
    if (n * np.concatenate([np.repeat(np.array([[np.sin(p), 0, -np.cos(p)]]), nv, 0) for p in ph])).sum() < 0: v, f, n = grid(P, False, False)
    k = len(v); vi = v - n * .0045; V = np.vstack([v, vi]); F = np.vstack([f, f[:, ::-1] + k]); N = np.vstack([n, -n]); idx = np.arange(nu * nv).reshape(nu, nv); rim = np.concatenate([idx[:, -1], idx[::-1, 0]][:1]); r = []  # close the top edge
    for a0, b0 in zip(rim[:-1], rim[1:]): r += [[a0, b0, b0 + k], [a0, b0 + k, a0 + k]]
    r = np.array(r); m = np.cross(V[r[0, 1]] - V[r[0, 0]], V[r[0, 2]] - V[r[0, 0]]); r = r[:, ::-1] if m[1] < 0 else r
    for col in (idx[0], idx[-1]):
        e = [];
        for a0, b0 in zip(col[:-1], col[1:]): e += [[a0, b0, b0 + k], [a0, b0 + k, a0 + k], [b0 + k, b0, a0], [a0 + k, b0 + k, a0]]
        r = np.vstack([r, e])
    zip_ = [];
    for g in (0, nu - 1):  # teeth along both front edges
        for j in range(0, 34): u = j / 33 * (nv - 1); a0 = int(u); fr = u - a0; p = P[g, a0] * (1 - fr) + P[g, min(nv - 1, a0 + 1)] * fr; zip_.append((p, 1 if g else -1))
    return V, np.vstack([F, r]), N, zip_
def shirt():
    nu, nv = 64, 9; a = np.linspace(0, 2 * np.pi, nu); P = np.zeros((nu, nv, 3)); y = np.linspace(1.552, 1.385, nv); rx = np.interp(y[::-1], [1.385, 1.46, 1.552], [.150, .118, .066])[::-1]; rz = np.interp(y[::-1], [1.385, 1.46, 1.552], [.104, .094, .066])[::-1]
    for j in range(nv): P[:, j] = np.stack([np.sin(a) * rx[j], np.full(nu, y[j]) - .018 * np.cos(a) ** 2 * (j == 0) - .014 * np.clip(np.cos(a), 0, 1) * (j < 2), np.cos(a) * rz[j] - .006], 1)
    v, f, n = grid(P, False); o = v - np.array([0, 0, -.006]); o[:, 1] = 0; return (v, f, n) if (n * o).sum() > 0 else (v, f[:, ::-1], -n)
def box(c, s):
    v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * s + c; f = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]]); n = v - c; return v, f, n / np.linalg.norm(n, axis=1, keepdims=True)
def bare(v, n, f, g):  # melt the glove's plates and seams away so the hand reads as skin
    q = np.round(v * 1e5).astype(np.int64); u, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); k = len(u); P = np.zeros((k, 3)); np.add.at(P, inv, v); c = np.bincount(inv, minlength=k); P /= c[:, None]; G = np.ones(k, bool); np.logical_and.at(G, inv, g); fi = inv[f]; e = np.concatenate([fi[:, [0, 1]], fi[:, [1, 2]], fi[:, [2, 0]]]); a, b = e.T; d = np.bincount(a, minlength=k) + np.bincount(b, minlength=k); ax = np.abs(P[:, 0]); back = smooth(1.470, 1.482, P[:, 1]) * smooth(.735, .752, ax) * (1 - smooth(.822, .842, ax)); w = np.where(G, .16 + .84 * back, 0)[:, None]
    def lap(X): s = np.zeros_like(X); np.add.at(s, a, X[b]); np.add.at(s, b, X[a]); return s / np.maximum(d, 1)[:, None] - X
    for it in range(60): P = P + w * lap(P) * (.55 if it % 2 == 0 else np.where(back[:, None] > .5, .1, -.50))
    N = np.zeros((k, 3)); t = np.cross(P[fi[:, 1]] - P[fi[:, 0]], P[fi[:, 2]] - P[fi[:, 0]]); [np.add.at(N, fi[:, j], t) for j in range(3)]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); o, m = v.copy(), n.copy(); o[g] = P[inv][g] - N[inv][g] * .0012; m[g] = N[inv][g]; return o, m
def main():
    m = {q: np.array(a) for q, a in W.read(WORK + '/ward_game.bin').items()}; v, n, uv, f, r, ao = [m['0.' + k] for k in ('p', 'n', 'uv', 'f', 'r', 'ao')]; v = v.astype(float); f = f.astype(np.int64); hl = v[:, 1] > 1.44
    bad = np.isin(r, [R[k] for k in ('HOOD', 'MASK', 'VISOR', 'FRAME', 'BOOT', 'SOLE', 'HOLSTER', 'GUN', 'DEVICE')]) | ((r == R['LINING']) & hl) | (v[:, 1] < .80) | (v[:, 1] > 1.60) | ((v[:, 1] > 1.50) & (r != R['JACKET']) & (np.abs(v[:, 0]) < .2)); keep = ~bad[f].any(1); f = f[keep]; u, inv = np.unique(f.ravel(), return_inverse=True); f = inv.reshape(-1, 3); v, n, uv, r, ao = v[u], n[u], uv[u], r[u], ao[u]
    g = r == R['GLOVE']; v, n = bare(v, n, f, g)
    rgb, ro, mp, wv, em, part = W.shade(v, n, r); g = r == R['GLOVE']; sk = np.array([.330, .190, .130]); kn = np.clip((np.abs(v[:, 0]) - .80) / .10, 0, 1); rgb[g] = (sk * (1 + .10 * noise(v[g, 0:1] * 90, v[g, 2:3] * 70)) + kn[g][:, None] * np.array([.035, -.012, -.010])); ro[g] = .52; wv[g] = 0; mp[g] = 0
    ao = np.clip(.10 + .90 * np.clip((ao - .12) / .80, 0, 1) ** .9, 0, 1); parts = [(v, n, uv, f, rgb, ro, mp, ao, wv, em, np.array(part, dtype=object))]
    if 'd.p' in m:
        dv, dn, df, dr, da = [m['d.' + k] for k in ('p', 'n', 'f', 'r', 'a')]; df = df[(dv[df][:, :, 1] < 1.52).all(1)]; q = W.decal(dv, dn, dr, da); parts.append((dv.astype(float), dn, np.zeros((len(dv), 2)), df.astype(np.int64), q[0], q[1], q[2], np.ones(len(dv)), q[3], q[4], np.array(q[5], dtype=object)))
    def add(v, f, n, col, rough, a, weave=1., part='torso'): k = len(v); parts.append((v, n, np.zeros((k, 2)), f, np.broadcast_to(np.asarray(col, float), (k, 3)).copy(), np.full(k, rough), np.zeros(k), np.broadcast_to(np.asarray(a, float), (k,)).copy(), np.full(k, weave), np.zeros(k), np.array([part] * k, dtype=object)))
    hv, hf, hn = hood_down(); rad = np.hypot(hv[:, 0], hv[:, 2] + .018); a = .35 + .65 * smooth(.095, .150, rad); a *= .72 + .28 * smooth(-.1, .5, hn[:, 1] + .6); add(hv, hf, hn, W.COL['HOOD'], .62, a)
    cv, cf, cn, zp = collar(); add(cv, cf, cn, W.COL['JACKET'], .60, np.r_[np.full(len(cv) // 2, .85), np.full(len(cv) - len(cv) // 2, .55)])
    for p, sg in zp: b = box(p + np.array([sg * .0008, 0, .0025]), np.array([.0022, .0009, .0016])); add(b[0], b[1], b[2], (.16, .16, .165), .34, .9, 0)
    sv, sf, sn = shirt(); add(sv, sf, sn, (.020, .0195, .021), .88, .62)
    off = 0; cols = [[] for _ in range(11)]
    for p in parts:
        for i, x in enumerate(p): cols[i].append(x + off if i == 3 else x)
        off += len(p[0])
    v, n, uv, f, rgb, ro, mp, ao, wv, em, part = [np.concatenate(c) for c in cols]; me, s = gamemesh.section(v, n, uv, f.astype(np.int64), rgb, ro, mp, ao, wv, em, [str(x) for x in part]); meta = dict(name='ward_desk', bones=[dict(n=b[0], p=b[1], o=list(b[2])) for b in rig.BONES], lods=[me], atlas=1); container(OUT, meta, {'0.' + k: a for k, a in s.items()}); print('desk', me['ni'] // 3, 'tris', me['n'], 'verts', round(os.path.getsize(OUT) / 1e6, 2), 'MB')
main()
