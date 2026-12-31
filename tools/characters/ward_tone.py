"""Paints the T-pose sheet's own cloth shading into the outfit's tone map: every texel looks itself up in the front or rear drawing."""
import numpy as np, cv2
from numba import njit
from scipy import ndimage as ndi
import sheet as S, facetex as X
LUM = np.array([.3, .55, .15])
@njit(cache=True, fastmath=True)
def raster(uv, f, a, W, H, z=None, zs=0.):  # interpolates vertex data over triangles; with z keeps the nearest layer
    C = a.shape[1]; o = np.zeros((H, W, C), np.float32); c = np.zeros((H, W), np.uint8); zb = np.full((H, W), -1e9, np.float32)
    for t in range(len(f)):
        i, j, k = f[t]; ax, ay, bx, by, cx, cy = uv[i, 0], uv[i, 1], uv[j, 0], uv[j, 1], uv[k, 0], uv[k, 1]; ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if abs(ar) < 1e-9: continue
        for y in range(max(0, int(min(ay, by, cy) - .5)), min(H - 1, int(max(ay, by, cy) + .5)) + 1):
            for x in range(max(0, int(min(ax, bx, cx) - .5)), min(W - 1, int(max(ax, bx, cx) + .5)) + 1):
                w1 = ((x + .5 - ax) * (cy - ay) - (y + .5 - ay) * (cx - ax)) / ar; w2 = ((bx - ax) * (y + .5 - ay) - (by - ay) * (x + .5 - ax)) / ar; w0 = 1 - w1 - w2; e = -.02
                if w0 < e or w1 < e or w2 < e: continue
                if z is not None:
                    d = (w0 * z[i] + w1 * z[j] + w2 * z[k]) * zs
                    if d <= zb[y, x]: continue
                    zb[y, x] = d
                c[y, x] = 1
                for q in range(C): o[y, x, q] = w0 * a[i, q] + w1 * a[j, q] + w2 * a[k, q]
    return o, c, zb
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def studio(N, ao):  # the engine's neutral set-up on cloth
    L = X.STUDIO; c = np.array(L['amb']) * .82 * (np.maximum(0, 1 + (N @ np.array(L['ambDir'], float)) * 1.5) * ao)[..., None]
    for d, col in L['lights']: d = np.array(d) / np.linalg.norm(d); c = c + np.array(col) * (np.clip(N @ d, 0, 1) * 1.9 * (.5 + .5 * ao))[..., None]
    return c
def project(m, COL, warpfn, skip=(), strength=1.0, dbg=None):
    v, n, uv, f, r, ao = [m['0.' + k] for k in ('p', 'n', 'uv', 'f', 'r', 'ao')]; sz = m['maps'].shape[0]; mp = m['maps'].reshape(sz, sz, 3).copy(); v = v.astype(np.float64); a = np.concatenate([v, n, ao[:, None]], 1); O, cov, _ = raster(uv.astype(np.float64) * sz, f, a, sz, sz); rid = np.full((sz, sz), -1, np.int16); q = np.zeros((sz, sz, 1)); R_, _, _ = raster(uv.astype(np.float64) * sz, f, r[:, None].astype(np.float64), sz, sz); rid = np.where(cov > 0, np.round(R_[..., 0]).astype(int), -1); P, N, A = O[..., :3], O[..., 3:6], np.clip((O[..., 6] - .12) / .8, 0, 1); N = N / np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-6); lum = np.array([c @ LUM for c in COL]); base = lum[np.clip(rid, 0, len(lum) - 1)]; T = np.zeros((sz, sz)); W = np.zeros((sz, sz)); keep = S.ST.copy(); im = S.im; q2 = 2
    for side, sdf, cx, flip, s in (('front', S.SF, S.cxA, False, 1.), ('back', S.SB, S.cxB, True, -1.)):
        S.ST = sdf; F = warpfn(v, f); S.ST = keep; pic = np.stack([S.win(im[..., 2 - i], cx, flip) for i in range(3)], -1); H, Wd = pic.shape[:2]; px = np.stack([(S.HW + v[:, 0] / S.S) * q2, (S.YB - v[:, 1] / S.S) * q2], 1); _, _, zb = raster(px, f, v[:, 2:3] * 1., Wd * q2, H * q2, v[:, 2] * 1., s); zb = cv2.dilate(zb, np.ones((3, 3)))
        u, w = S.HW + P[..., 0] / S.S, S.YB - P[..., 1] / S.S; vis = (P[..., 2] * s > cv2.remap(zb, (u * q2).astype(np.float32), (w * q2).astype(np.float32), cv2.INTER_NEAREST) - .012) & (cov > 0); du, dw = [cv2.remap(F[..., i], u.astype(np.float32), w.astype(np.float32), cv2.INTER_LINEAR) / S.S for i in (0, 1)]; pu, pw = (u + du).astype(np.float32), (w - dw).astype(np.float32); c = np.stack([cv2.remap(pic[..., i].astype(np.float32), pu, pw, cv2.INTER_CUBIC) for i in range(3)], -1); sat = c.max(-1) - c.min(-1); mk = cv2.remap(cv2.erode((sdf < 0).astype(np.uint8), np.ones((3, 3))).astype(np.float32), pu, pw, cv2.INTER_LINEAR); l = X.undisplay(np.clip(c, 0, 1), .95) @ LUM; sh = studio(N, A) @ LUM; t = l / np.maximum(sh, .12) / base; wt = ss(.16, .62, N[..., 2] * s) * vis * ss(.6, 1., mk) * (sat < .12); wt = wt * ~np.isin(rid, skip); T += t * wt; W += wt
        if dbg: print(side, 'picture / material tone by region', {int(k): round(float(np.median(t[(rid == k) & (wt > .5)])), 2) for k in np.unique(rid) if k >= 0 and ((rid == k) & (wt > .5)).sum() > 200})
    T = T / np.maximum(W, 1e-4); W = np.clip(W, 0, 1); lvl = np.ones(len(lum))
    for k in range(len(lum)):
        s_ = (rid == k) & (W > .5)
        if s_.sum() > 200: lvl[k] = np.median(T[s_])
    T = T / lvl[np.clip(rid, 0, len(lvl) - 1)]; g = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s); lo = g(T * W, 16) / np.maximum(g(W, 16), 1e-3); T = np.where(W > .01, T / np.maximum(lo, .15) * np.clip(lo, .45, 1.9) ** .60, 1.); W = g(W, 1.5) * W * strength; old = mp[..., 0]; new = old * (1 - W) + W * np.clip(T, .12, 2.6) * (.55 + .45 * np.clip(old, .3, 1.6)); mp[..., 0] = np.where(cov > 0, new, old)
    # carry edge texels outwards so mip levels do not bleed the background in
    d, (iy, ix) = ndi.distance_transform_edt(cov == 0, return_indices=True); mp[..., 0] = np.where((cov == 0) & (d < 10), mp[iy, ix, 0], mp[..., 0]); m['maps'] = mp.reshape(m['maps'].shape); return lvl
