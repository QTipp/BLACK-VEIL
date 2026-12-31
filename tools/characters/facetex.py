"""Skin map for the unmasked head: the portrait sheet's three views, lighting removed, aligned to the sculpt and blended in (angle, height) space."""
import numpy as np, cv2, os
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
import facemap as F
REF = os.environ.get('BV_REFS', '/home/claude/ref'); MM = .97
def camera(yaw, pitch, roll, s, tx, ty, persp=0.):
    ca, sa, cb, sb, cc, sc = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    M = np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, cb, -sb], [0, sb, cb]]) @ np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]])
    def f(P): q = (P - np.array([0, 0, F.AX])) @ M.T; k = s / (1 - q[..., 2] * persp); return np.stack([tx + q[..., 0] * k, ty - q[..., 1] * k], -1), q[..., 2]
    return f, M
n = F.neutral
LM = {  # name: 3-D point in the level head frame, then pixel in front / portrait / side views
 'pR': ((-32.2, 0, 91), (916, 178.5), (485.5, 233), (1418, 173)), 'pL': ((31.2, 0, 91), (981, 178.5), (598, 243.5), None), 'inR': ((-16.4, -1.8, 84), (932, 181), (515, 243), None), 'inL': ((16.4, -1.8, 84), (965, 181.5), (571, 248), None),
 'outR': ((-49, -1.2, 78), (898, 181), (453, 239), (1398, 174)), 'outL': ((49, -1.2, 78), (1000, 181), (622, 252), None), 'upR': ((-32, 4.5, 91.5), (916, 173.5), (483, 226), None), 'upL': ((32, 4.5, 91.5), (982, 173.5), (600, 236.5), None), 'loR': ((-32, -5.3, 90.5), (916, 184), (484, 241.5), None), 'loL': ((32, -5.3, 90.5), (982, 184), (598, 251), None),
 'nas': ((0, 3, 110.5), (949.5, 176), (554, 226), (1441, 177)), 'tip': ((0, -37, 132.6), (951.5, 212.5), (567, 300), (1464, 211)), 'aR': ((-17.8, -41.5, 102), (932.5, 219.5), (518, 306), (1431, 214)), 'aL': ((17.8, -41.5, 102), (969.5, 219.5), (589, 309), None), 'sub': ((0, -48.3, 118.5), (950.5, 225), (556, 321), (1449, 222)), 'nR': ((-8.6, -45.6, 119), (939.5, 219), (546, 307.5), None), 'nL': ((8.6, -45.6, 119), (961, 219), (581, 310.5), None),
 'cup': ((0, -62.4, 121), (951, 240), (555.5, 352.5), (1453, 236.5)), 'sto': ((0, -70.5, 119), (951, 248), (553, 364.3), (1449, 244)), 'low': ((0, -78.4, 118), (951, 256), (553, 378), (1449, 254)), 'mR': ((-27.8, -72.4, 100), (923, 252), (500, 369.5), (1424, 247)), 'mL': ((27.8, -72.4, 100), (979, 252), (599, 375), None), 'chin': ((0, -107, 118.3), (951, 285), (557, 432), (1450, 283)), 'cbot': ((0, -121.5, 103), (951, 301), (556, 470), (1434, 299)),
 'bR1': ((-14, 9.5, 109), (936, 169.5), (531, 217), (1436, 163)), 'bR2': ((-32, 13.5, 105), (918, 165), (484, 206), (1417, 157)), 'bR3': ((-55, 8.5, 74), (889, 171.5), (424, 229), (1392, 163.5)), 'bL1': ((14, 9.5, 109), (965, 169.5), (572, 219), None), 'bL2': ((32, 13.5, 105), (984, 165), (600, 215.5), None), 'bL3': ((55, 8.5, 74), (1006, 173), (632, 232), None),
 'hair': ((0, 73, 82), (951, 108), (522, 96), (1407, 104)), 'jR': ((-60.5, -84, 22), (882, 262), (392, 415), (1349, 262)), 'jm': ((-37, -110, 72), (909, 291), (452, 446), (1395, 287)), 'jmL': ((37, -110, 72), (990, 290), (606, 446), None), 'chkR': ((-63.5, -20, 58), (880, 197), (412, 280), (1385, 193)), 'chkL': ((63.5, -20, 58), (1010, 197), (631, 290), None), 'nk': ((-40, -140, 43), (900, 322), (430, 505), (1368, 312))}
CAM = {'front': camera(np.radians(-3), np.radians(-5.4), 0, 1 / MM, 945.5, 178.5 + 6.9 / MM), 'side': camera(np.radians(-90), 0, 0, 1 / MM, 1327 + 18 / MM, 173.)}
from scipy.optimize import least_squares
def fit(k, x0):
    it = [(np.array(v[0], float), np.array(v[k], float)) for v in LM.values() if v[k] is not None]; X = np.array([a for a, b in it]); P = np.array([b for a, b in it]); r = least_squares(lambda p: (camera(*p, .0004)[0](X)[0] - P).ravel(), x0, loss='soft_l1'); print('camera', k, np.round(np.degrees(r.x[:3]), 1), np.round(r.x[3:], 2)); return camera(*r.x, .0004)
CAM['port'] = fit(2, [-.368, -.209, -.0087, 1.869, 491.7, 265.4]); CAM['front'] = fit(1, [-.05, -.094, 0, 1 / MM, 945.5, 186]); CAM['side'] = fit(3, [-1.5, 0, 0, 1 / MM, 1345, 173])
def warp(view, k):  # camera projection plus a smooth correction that lands every landmark exactly
    f, M = CAM[view]; it = [(np.array(v[0], float), np.array(v[k], float)) for v in LM.values() if v[k] is not None]; X = np.array([a for a, b in it]); P = np.array([b for a, b in it]); q, _ = f(X); e = P - q; print(view, 'landmark error before correction: mean %.1f px, max %.1f' % (np.hypot(*e.T).mean(), np.hypot(*e.T).max())); r = RBFInterpolator(q, e, kernel='thin_plate_spline', smoothing=2.0 if view != 'side' else 6.0)
    def g(P3):
        s = P3.shape[:-1]; q, z = f(P3.reshape(-1, 3)); lo, hi = q.min(0), q.max(0); gx, gy = np.meshgrid(np.linspace(lo[0], hi[0], 60), np.linspace(lo[1], hi[1], 60), indexing='ij'); d = r(np.stack([gx.ravel(), gy.ravel()], 1)).reshape(60, 60, 2); c = (q - lo) / (hi - lo) * 59; D = np.stack([map_coordinates(d[..., i], c.T, order=1) for i in (0, 1)], 1); lim = 9 if view != 'port' else 16; D = np.clip(D, -lim, lim); return (q + D).reshape(*s, 2), z.reshape(s)
    return g, M
# ---- the engine's display curve, inverted, so a picture value can be turned back into light
_c = np.linspace(0, 1, 4096); _s = _c * .86 + .14 * _c * _c * (3 - 2 * _c); _x = np.r_[0, np.geomspace(1e-5, 40, 6000)]; _a = np.clip(_x * (2.51 * _x + .03) / (_x * (2.43 * _x + .59) + .14), 0, 1)
def undisplay(d, exposure=.92):
    c = np.interp(np.clip(d, 0, .985), _s, _c) ** 2.2; l = np.interp(c, _a, _x); g = (l @ np.array([.3, .55, .15]))[..., None]; return np.maximum(g + (l - g) / 1.08, 1e-4) / exposure
STUDIO = dict(amb=[.34, .345, .365], ambDir=[0, .6, .35], lights=[([-.45, .62, .64], [.48, .48, .5]), ([.85, .35, -.55], [.62, .63, .68]), ([-.85, .35, -.5], [.62, .63, .68])]); WRAP = np.array([.30, .20, .16]); WGAIN = np.array([1.70, 1.78, 1.81])
def studio(N, ao, wrap=WRAP, wgain=WGAIN):  # diffuse light the character shader puts on skin under the neutral studio set-up
    ao = 1 + (ao - 1) * .9; A = np.array(STUDIO['ambDir'], float); c = np.array(STUDIO['amb']) * .82 * (np.maximum(0, 1 + (N @ A) * 1.5) * ao)[..., None]
    for d, col in STUDIO['lights']: d = np.array(d) / np.linalg.norm(d); nd = (N @ d)[..., None]; c = c + np.array(col) * np.clip((nd + wrap) / (1 + wrap), 0, 1) * wgain * (1 + (ao - 1) * .65)[..., None]
    return c
def maps(R, W=2048, H=1152, y0=112., y1=-200., occ=None):
    """returns UV-space linear albedo (H,W,3), bump height in mm, and helper coordinates"""
    th = (np.arange(W) + .5) / W * 2 * np.pi - np.pi; yy = y0 + (y1 - y0) * (np.arange(H) + .5) / H; xi = (th + np.pi) / (2 * np.pi) * F.NT; yi = (F.Y1 - yy) / (F.Y1 - F.Y0) * (F.NY - 1); wr = lambda a: np.concatenate([a[:, -4:], a, a[:, :4]], 1); at = lambda a: map_coordinates(wr(a), np.meshgrid(yi, xi + 4, indexing='ij'), order=1); r = at(R); T = th[None]; P = np.stack([r * np.sin(T), np.broadcast_to(yy[:, None], r.shape), r * np.cos(T) + F.AX], -1); ao = at(occ) if occ is not None else np.ones(r.shape)
    def nrm(s): rs = gaussian_filter(r, (s, s), mode=('nearest', 'wrap')); Q = np.stack([rs * np.sin(T), np.broadcast_to(yy[:, None], r.shape), rs * np.cos(T) + F.AX], -1); du = np.roll(Q, -1, 1) - np.roll(Q, 1, 1); dv = np.gradient(Q, axis=0); n = np.cross(dv, du); return n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9)
    N = nrm(3); NS = nrm(5); NS = NS / np.linalg.norm(NS, axis=-1, keepdims=True); SH = studio(NS, ao); SH = np.stack([gaussian_filter(SH[..., i], (7, 7), mode=('nearest', 'wrap')) for i in range(3)], -1); SH = np.maximum(SH, .62 * np.median(SH[(np.abs(np.degrees(th)) < 80)[None].repeat(H, 0) & (yy[:, None] > -90) & (yy[:, None] < 60)], axis=0)); ss = F.sst; X, Z = P[..., 0], P[..., 2]; Y = P[..., 1]; deg = np.degrees(np.broadcast_to(T, r.shape)); lumw = np.array([.3, .55, .15])
    im = cv2.imread(REF + '/ref01.jpg').astype(np.float32)[..., ::-1] / 255; out = []
    ch = np.interp(np.abs(deg), [0, 14, 20, 34, 55, 82, 100], [-52, -52, -56, -64, -52, -24, -24]); beard = ss(4, -14, Y - ch) * ss(-122, -112, Y) * (1 - ss(88, 100, np.abs(deg))); lips = np.exp(-(np.maximum(np.abs(X) - 14, 0) / 10) ** 2 - ((Y + 70.5) / 6.5) ** 4) * (Z > 60)
    for v, k in (('port', 2), ('front', 1), ('side', 3)):
        g, M = warp(v, k); q, z = g(P); c = np.stack([cv2.remap(im[..., i], q[..., 0].astype(np.float32), q[..., 1].astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE) for i in range(3)], -1); face = (N @ M.T)[..., 2]
        # occlusion: a texel is seen only if nothing nearer lands on the same pixel
        s = 2; u0, v0 = np.floor(q[..., 0] * s).astype(int), np.floor(q[..., 1] * s).astype(int); hh, ww = im.shape[0] * s, im.shape[1] * s; ok = (u0 >= 0) & (v0 >= 0) & (u0 < ww) & (v0 < hh); zb = np.full(hh * ww, -1e9); id_ = np.where(ok, v0 * ww + u0, 0).ravel(); np.maximum.at(zb, id_[ok.ravel()], z.ravel()[ok.ravel()]); zb = cv2.dilate(zb.reshape(hh, ww).astype(np.float32), np.ones((5, 5))); vis = ok & (z > zb.ravel()[id_].reshape(z.shape) - 6.); w = ss(.22, .70, face) * vis
        if v == 'port': w = w * ss(-104, -92, deg) * ss(24, 2, deg) * 1.0
        if v == 'front': w = w * .55 * ss(60, 40, np.abs(deg))
        if v == 'side': w = w * ss(-20, -48, deg) * .8
        w = cv2.GaussianBlur(cv2.erode(w.astype(np.float32), np.ones((7, 7))), (0, 0), 6); A = undisplay(c) / SH; out.append([A, w, v])
    # bring the three pictures to one exposure where they overlap, then even out a quarter of what broad shading is left
    A0, w0, _ = out[0]; core = (np.abs(deg) < 85) & (Y > -100) & (Y < 40)
    for o in out[1:]: m = core & (o[1] > .12) & (w0 > .12); g_ = np.array([np.median((A0[m] / o[0][m])[:, i]) for i in range(3)]); print(o[2], 'exposure match', np.round(g_, 2)); o[0] = o[0] * g_ ** (.8 if o[2] == 'front' else .8)
    wt = sum(o[1] for o in out) + 1e-5; A = sum(o[0] * o[1][..., None] for o in out) / wt[..., None]; L = A @ lumw; lw = (wt > .02).astype(np.float32) * (1 - .8 * beard).astype(np.float32); bl = cv2.GaussianBlur((L * lw).astype(np.float32), (0, 0), 46) / np.maximum(cv2.GaussianBlur(lw, (0, 0), 46), 1e-3); mid = np.median(bl[core & (wt > .1)]); A = A * ((mid / np.maximum(bl, .01)) ** .28)[..., None]; have = cv2.GaussianBlur(np.clip(wt * 4, 0, 1).astype(np.float32), (0, 0), 8)
    return dict(A=np.clip(A, .002, .95), w=[o[1] for o in out], views=[o[0] for o in out], have=have, P=P, N=N, deg=deg, Y=Y, beard=beard, lips=lips, ao=ao, SH=SH)
if __name__ == '__main__':
    R = np.load('/home/claude/work/head/R1.npy'); m = maps(R); np.savez('/home/claude/work/head/tex0.npz', A=m['A'].astype(np.float32), have=m['have'], w=np.stack(m['w']).astype(np.float32)); sv = lambda f, a: cv2.imwrite(f, (np.clip(a, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)[..., ::-1]); sv('/home/claude/work/head/uvA.jpg', m['A']); sv('/home/claude/work/head/uvP.jpg', m['views'][0] * (m['w'][0][..., None] > .02)); sv('/home/claude/work/head/uvF.jpg', m['views'][1] * (m['w'][1][..., None] > .02)); sv('/home/claude/work/head/uvS.jpg', m['views'][2] * (m['w'][2][..., None] > .02))
