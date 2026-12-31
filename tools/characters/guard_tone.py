"""Poses the guard like the figure on the security sheet, lines up the outlines and paints the sheet's cloth onto the model."""
import os, numpy as np, cv2
from scipy import ndimage as ndi
from scipy.optimize import least_squares
import rig, facetex as X
from ward_tone import raster, ss, LUM, studio
from ward_make import silh
REF = X.REF; NB = len(rig.BONES); PAR = [b[1] for b in rig.BONES]; BP = np.array([b[2] for b in rig.BONES], float); I = rig.I
def rot(r):
    a = np.linalg.norm(r)
    if a < 1e-9: return np.eye(3)
    k = r / a; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def fk(R):  # R: bone name -> rotation vector; returns world rotation and joint position per bone
    W = np.zeros((NB, 3, 3)); P = np.zeros((NB, 3))
    for i, (n, p, o) in enumerate(rig.BONES):
        r = rot(np.asarray(R.get(n, (0, 0, 0)), float))
        if p < 0: W[i] = r; P[i] = BP[i]
        else: W[i] = W[p] @ r; P[i] = P[p] + W[p] @ (BP[i] - BP[p])
    return W, P
def skin(v, j, w, W, P, n=None):
    w = w / 255.; o = np.zeros_like(v); m = np.zeros_like(v)
    for k in range(4): b = j[:, k].astype(int); o += w[:, k:k + 1] * (np.einsum('nij,nj->ni', W[b], v - BP[b]) + P[b]); m += 0 if n is None else w[:, k:k + 1] * np.einsum('nij,nj->ni', W[b], n)
    return o if n is None else (o, m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9))
C0 = np.array([0, 1.0, 0.])
def cam(c, v):  # yaw, pitch, scale px/m, tx, ty, 1/distance
    ya, pi, s, tx, ty, k = c; ca, sa, cb, sb = np.cos(ya), np.sin(ya), np.cos(pi), np.sin(pi); M = np.array([[1, 0, 0], [0, cb, -sb], [0, sb, cb]]) @ np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]]); q = (v - C0) @ M.T; z = 1 / (1 - q[:, 2] * k); return np.stack([tx + q[:, 0] * s * z, ty - q[:, 1] * s * z], 1), q[:, 2], M
# surface or joint point in the T-pose, part it belongs to, pixel on the sheet, weight
LM = [((.020, 1.0735, .118), 'leg', (420, 432), 1.5), ((-.160, 1.0735, .0), 'leg', (303, 432), 1.), ((-.121, 1.218, .148), 'torso', (368, 362), 1.2), ((-.045, 1.216, .180), 'torso', (420, 362), 1.2), ((.045, 1.216, .180), 'torso', (462, 362), 1.), ((-.222, 1.205, .010), 'torso', (290, 382), 1.), ((.119, 1.430, .150), 'torso', (442, 245), 1.2), ((0, 1.442, .150), 'torso', (398, 238), 1.), ((-.112, 1.565, .0), 'torso', (298, 187), 1.), ((0, 1.585, .07), 'torso', (398, 180), 1.),
  ((-.172, 1.500, -.014), 'arm', (284, 236), 1.), ((-.297, 1.515, .045), 'arm', (272, 263), 1.5), ((-.46, 1.479, -.02), 'arm', (247, 372), 1.), ((-.705, 1.478, 0), 'arm', (242, 484), 1.3), ((-.83, 1.478, 0), 'arm', (236, 540), .7), ((.172, 1.500, -.014), 'arm', (450, 238), .6), ((.46, 1.479, -.02), 'arm', (484, 380), 1.), ((.705, 1.478, 0), 'arm', (498, 486), 1.3), ((.88, 1.478, 0), 'arm', (507, 562), .7),
  ((-.134, .53, .008), 'leg', (290, 712), 1.), ((-.16, .52, .09), 'leg', (298, 700), .6), ((-.152, .235, -.02), 'leg', (270, 850), 1.3), ((-.185, .03, .17), 'leg', (276, 928), 1.2), ((-.14, .03, -.08), 'leg', (262, 905), .5), ((.134, .53, .008), 'leg', (417, 712), 1.), ((.152, .235, -.02), 'leg', (405, 852), 1.3), ((.185, .03, .17), 'leg', (486, 918), 1.2), ((.14, .03, -.08), 'leg', (388, 912), .8), ((0, .845, 0), 'leg', (372, 588), .8), ((-.235, .775, .02), 'leg', (318, 575), .8),
  ((0, 1.853, -.0), 'head', (366, 66), 1.), ((0, 1.765, .150), 'head', (430, 92), 1.), ((-.088, 1.70, -.012), 'head', (339, 131), 1.)]
KEYS = [('spine', 3, .25), ('chest', 3, .25), ('neck', 3, .35), ('head', 3, .45), ('clavL', 3, .15), ('clavR', 3, .15), ('armL', 3, .8), ('armR', 3, .8), ('foreL', 3, .4), ('foreR', 3, .4), ('handL', 3, .3), ('handR', 3, .3), ('thighL', 3, .35), ('thighR', 3, .35), ('shinL', 1, .3), ('shinR', 1, .3), ('footL', 3, .3), ('footR', 3, .3)]
BASE = dict(armL=(0, 0, -1.38), armR=(0, 0, 1.38), foreL=(0, -.25, 0), foreR=(0, .25, 0), thighL=(0, .1, -.05), thighR=(0, -.1, .05), clavL=(0, 0, -.08), clavR=(0, 0, .08))
def unpack(x):
    R = {}; i = 6
    for n, k, _ in KEYS: r = np.array(BASE.get(n, (0, 0, 0)), float); r[:k] += x[i:i + k]; R[n] = r; i += k
    return x[:6], R
def fit():
    pt = np.array([l[0] for l in LM], float); px = np.array([l[2] for l in LM], float); w = np.array([l[3] for l in LM]); j, q = [], []
    for p, part, _, _ in LM: a, b = rig.weights(np.array([p]), np.array([part])); j.append(a[0]); q.append(b[0])
    j, q = np.array(j), np.array(q, float); sig = np.concatenate([np.full(k, s) for _, k, s in KEYS])
    def res(x): c, R = unpack(x); W, P = fk(R); u, _, _ = cam(c, skin(pt, j, q, W, P)); return np.concatenate([((u - px) * w[:, None] / 4.).ravel(), x[6:] / sig * .55, [(c[1] - .03) * 60, (c[5] - .17) * 30, (c[2] - 474) * .15, (c[0] + .74) * 22]])
    x0 = np.r_[-.74, .02, 476., 372., 465., .17, np.zeros(sum(k for _, k, _ in KEYS))]; r = least_squares(res, x0, loss='soft_l1', max_nfev=300); c, R = unpack(r.x); W, P = fk(R); u, _, _ = cam(c, skin(pt, j, q, W, P)); e = np.hypot(*(u - px).T); print('guard pose: camera', np.round(c, 3), 'landmark error px mean %.1f max %.1f' % (e.mean(), e.max())); return c, R
def outline_warp(om, pm, reach=9, q=3):
    """field (picture pixels) moving the model's outline onto the drawn one, fading smoothly inside"""
    o = om; H, W = o.shape; t = cv2.GaussianBlur((ndi.distance_transform_edt(~pm) - ndi.distance_transform_edt(pm)).astype(np.float32), (0, 0), 1.2); so = cv2.GaussianBlur((ndi.distance_transform_edt(~o) - ndi.distance_transform_edt(o)).astype(np.float32), (0, 0), 1.2); gy, gx = np.gradient(cv2.GaussianBlur(t, (0, 0), 2)); ny, nx = np.gradient(so); U = np.zeros((H, W, 2), np.float32); w = np.zeros((H, W), np.float32); cs, _ = cv2.findContours(o.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    for c in cs:
        c = c[:, 0]
        if len(c) < 60: continue
        x, y = c[:, 0], c[:, 1]; d = t[y, x]; n = np.stack([gx[y, x], gy[y, x]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-6; m = np.stack([nx[y, x], ny[y, x]], 1); m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-6; ok = ((n * m).sum(1) > .5) & (np.abs(d) < reach * q); dv = -n * d[:, None]; k = 4 * q; num = ndi.gaussian_filter1d(dv * ok[:, None], k, axis=0, mode='wrap'); den = ndi.gaussian_filter1d(ok.astype(float), k, mode='wrap')[:, None]; dv = np.where(den > .2, num / np.maximum(den, .2), 0); U[y, x] = dv * (den > .2); w[y, x] = den[:, 0] > .2
    acc, wt = np.zeros_like(U), np.zeros((H, W), np.float32)
    for sg, a in ((3, 1.), (8, .25), (18, .06), (40, .015)): acc += a * cv2.GaussianBlur(U, (0, 0), sg * q); wt += a * cv2.GaussianBlur(w, (0, 0), sg * q)
    return acc / (wt[..., None] + 2e-5) * np.clip(wt * 4000, 0, 1)[..., None]
def project(m, shade, COL, REG, zflip, noflip=(), dbg=None):
    v, n, uv, f, r, ao = [m['0.' + k] for k in ('p', 'n', 'uv', 'f', 'r', 'ao')]; v = v.astype(np.float64); part = shade(v, n, r)[-1]; j, w = rig.weights(v, part); c, R = fit(); W, P = fk(R); im = cv2.imread(REF + '/ref23.jpg').astype(np.float32)[..., ::-1] / 255; q = 3; x0, y0, x1, y1 = 190, 45, 560, 960; H_, W_ = (y1 - y0) * q, (x1 - x0) * q; bg = np.median(im[60:160, 520:680].reshape(-1, 3), 0); g = im.mean(2); base = cv2.GaussianBlur(np.where(np.abs(g - bg.mean()) < .05, g, bg.mean()).astype(np.float32), (0, 0), 40); pm = (np.abs(im - base[..., None]).max(-1) > .085); pm = ndi.binary_fill_holes(ndi.binary_closing(pm, iterations=1)); pm = cv2.resize(pm[y0:y1, x0:x1].astype(np.uint8), (W_, H_), interpolation=cv2.INTER_LINEAR) > 0; lb, k = ndi.label(pm); pm = lb == np.argmax(np.bincount(lb.ravel())[1:]) + 1
    pv, pn = skin(v, j, w.astype(float), W, P, n.astype(np.float64)); u, z, M = cam(c, pv); up = (u - [x0, y0]) * q; om = silh(up, f.astype(np.int64), W_, H_) > 0; _, _, zb = raster(up, f, np.zeros((len(v), 1)), W_, H_, z * 1., 1.); zb = cv2.dilate(zb, np.ones((3, 3))); Fw = outline_warp(om, pm); print('outline overlap %.3f' % ((om & pm)[190 * q // 1:].sum() / (om | pm)[190 * q // 1:].sum()))
    if dbg: o = cv2.resize((im[y0:y1, x0:x1, ::-1] * 255).astype(np.uint8), (W_, H_), interpolation=cv2.INTER_CUBIC); cs, _ = cv2.findContours(om.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(o, cs, -1, (0, 255, 255), 1); cs, _ = cv2.findContours(pm.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); cv2.drawContours(o, cs, -1, (80, 255, 80), 1); cv2.imwrite(dbg, cv2.resize(o, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
    sz = m['maps'].shape[0]; mp = m['maps'].reshape(sz, sz, 3).copy(); T = np.zeros((sz, sz)); left = np.ones((sz, sz)); A3 = np.zeros((sz, sz, 3)); O, cov, _ = raster(uv.astype(np.float64) * sz, f, np.stack([r.astype(float), np.clip((ao - .12) / .8, 0, 1)], 1), sz, sz); rid = np.where(cov > 0, np.round(O[..., 0]).astype(int), -1); AO = O[..., 1]; pic = cv2.GaussianBlur(im, (0, 0), .4)
    for mx, mz, gain in ((1, 1, 1.), (-1, 1, .96), (1, -1, .85), (-1, -1, .85)):
        s = np.array([mx, 1, mz], float); vm = v * s + np.array([0, 0, -.02 if mz < 0 else 0]); nm = n.astype(np.float64) * s; jm, wm = rig.weights(vm, part); qv, qn = skin(vm, jm, wm.astype(float), W, P, nm); uu, zz, _ = cam(c, qv); nc = qn @ M.T; att = np.concatenate([(uu - [x0, y0]) * q, zz[:, None], nc], 1); O2, _, _ = raster(uv.astype(np.float64) * sz, f, att, sz, sz); a, b, d = O2[..., 0], O2[..., 1], O2[..., 2]; N = O2[..., 3:6]; N = N / np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-6); samp = lambda i, it=cv2.INTER_LINEAR: cv2.remap(i.astype(np.float32), a.astype(np.float32), b.astype(np.float32), it, borderMode=cv2.BORDER_CONSTANT, borderValue=-9 if i is zb else 0)
        vis = np.abs(d - samp(zb, cv2.INTER_NEAREST)) < (.016 if mx == mz == 1 else .030); du, dv = samp(Fw[..., 0]), samp(Fw[..., 1]); px, py = ((a + du) / q + x0).astype(np.float32), ((b + dv) / q + y0).astype(np.float32); col = np.stack([cv2.remap(pic[..., i], px, py, cv2.INTER_CUBIC) for i in range(3)], -1); ok = cv2.remap(cv2.erode(pm.astype(np.uint8), np.ones((5, 5))).astype(np.float32), ((a + du)).astype(np.float32), (b + dv).astype(np.float32), cv2.INTER_LINEAR); wt = ss(.14, .55, N[..., 2]) * vis * ss(.6, 1., ok) * (cov > 0) * gain
        hand = np.hypot(px - 262, py - 545) < 46; wt = wt * ~(hand & (rid != REG['GHAND']))   # the torch and hand cover the thigh here
        if mz < 0: wt = wt * np.isin(rid, zflip)
        if mx < 0: wt = wt * ~np.isin(rid, noflip)
        wt = cv2.GaussianBlur(cv2.erode(wt.astype(np.float32), np.ones((3, 3))), (0, 0), 1.6); L = X.undisplay(np.clip(col, 0, 1), .95) / np.maximum(studio(N, AO), .10); A3 += (L * wt[..., None]) * left[..., None]; T += wt * left; left = left * (1 - np.clip(wt, 0, 1))
    A3 /= np.maximum(T, 1e-4)[..., None]; W1 = np.clip(1 - left, 0, 1); lum = np.array([k @ LUM for k in COL]); med = {}
    for k in range(len(COL)):
        s_ = (rid == k) & (W1 > .6)
        if s_.sum() > 150: med[k] = np.median(A3[s_], axis=0)
    print('sheet colours', {list(REG)[k]: np.round(a, 4).tolist() for k, a in med.items()}); lv = np.array([med[k] @ LUM if k in med else 1. for k in range(len(COL))]); Tn = (A3 @ LUM) / np.maximum(lv[np.clip(rid, 0, len(lv) - 1)], 1e-4); gb = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s); lo = gb(Tn * W1, 18) / np.maximum(gb(W1, 18), 1e-3); Tn = Tn / np.maximum(lo, .15) * np.clip(lo, .45, 1.9) ** .55; W1 = W1 * np.isin(rid, list(med)) * np.array([dict(GPOUCH=.45, GWEB=.30, GVEST=.65, GCAP=.0, GBELT=.35, GRADIO=.0, GMETAL=0., GHOLSTER=0., GHAND=0.).get(k, 1.) for k in REG])[np.clip(rid, 0, len(COL) - 1)]; old = mp[..., 0]; new = old * (1 - W1) + W1 * np.clip(Tn, .12, 2.8) * (.45 + .55 * np.clip(old, .3, 1.5)); mp[..., 0] = np.where(cov > 0, new, old); d, (iy, ix) = ndi.distance_transform_edt(cov == 0, return_indices=True); mp[..., 0] = np.where((cov == 0) & (d < 10), mp[iy, ix, 0], mp[..., 0]); m['maps'] = mp.reshape(m['maps'].shape); print('covered by the drawing: %.0f%%' % (100 * W1[cov > 0].mean())); return med
