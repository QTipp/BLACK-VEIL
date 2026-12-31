"""Raised hood and wrapped collar as thick cloth sheets. Control curves were read off references 01, 02, 04, 06 and 09.
Columns run from the neckline over the head to the rim; angles are degrees from the front, positive to Ward's left."""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
import sheet as S
C = {  # angle: base ... rim (metres)
 180: [(0, 1.607, -.108), (0, 1.640, -.124), (0, 1.690, -.120), (0, 1.750, -.115), (0, 1.806, -.092), (0, 1.846, -.049), (0, 1.861, .002), (0, 1.846, .062), (0, 1.804, .126), (0, 1.7625, .171)],
 165: [(.028, 1.607, -.105), (.035, 1.640, -.119), (.038, 1.690, -.110), (.0385, 1.750, -.098), (.0385, 1.803, -.056), (.037, 1.841, -.016), (.036, 1.858, .020), (.033, 1.8435, .064), (.027, 1.802, .124), (.023, 1.761, .167)],
 150: [(.053, 1.607, -.091), (.063, 1.640, -.099), (.068, 1.690, -.078), (.069, 1.745, -.057), (.066, 1.793, -.028), (.060, 1.830, .000), (.0575, 1.847, .028), (.056, 1.8335, .066), (.050, 1.796, .114), (.045, 1.757, .152)],
 130: [(.080, 1.606, -.069), (.095, 1.640, -.071), (.099, 1.690, -.040), (.096, 1.742, -.026), (.089, 1.785, -.004), (.0815, 1.816, .018), (.0785, 1.8245, .041), (.0785, 1.810, .068), (.076, 1.780, .101), (.071, 1.749, .123)],
 110: [(.098, 1.602, -.036), (.112, 1.640, -.034), (.113, 1.690, -.018), (.107, 1.738, -.006), (.1005, 1.773, .011), (.0965, 1.790, .027), (.0965, 1.786, .044), (.101, 1.764, .062), (.105, 1.738, .074), (.104, 1.715, .076)],
 95: [(.103, 1.597, -.008), (.118, 1.630, -.008), (.1195, 1.672, .000), (.1155, 1.708, .010), (.1135, 1.730, .021), (.1140, 1.7365, .031), (.117, 1.730, .040), (.121, 1.714, .046), (.1235, 1.698, .043), (.1215, 1.684, .037)],
 87: [(.1025, 1.593, .003), (.1180, 1.615, .000), (.1232, 1.635, -.002), (.1238, 1.655, .000), (.1230, 1.671, .005), (.1228, 1.681, .0115), (.1240, 1.685, .018), (.1256, 1.682, .0235), (.1266, 1.675, .0270), (.1258, 1.668, .0285)],
 80: [(.0995, 1.589, .012), (.1125, 1.604, .0105), (.1196, 1.618, .0095), (.1236, 1.630, .0092), (.1258, 1.6395, .010), (.1271, 1.6465, .0118), (.1279, 1.6515, .0145), (.1280, 1.6545, .0180), (.1273, 1.6555, .0215), (.1260, 1.6545, .0245)],
 60: [(.086, 1.569, .034), (.0895, 1.577, .0385), (.0930, 1.585, .0432), (.0962, 1.593, .0478), (.0990, 1.601, .0524), (.1015, 1.609, .0570), (.1037, 1.617, .0615), (.1055, 1.625, .0660), (.1069, 1.633, .0705), (.108, 1.641, .075)],
 40: [(.061, 1.548, .057), (.0636, 1.557, .0635), (.0662, 1.566, .0700), (.0686, 1.575, .0764), (.0710, 1.584, .0827), (.0732, 1.593, .0889), (.0752, 1.602, .0949), (.0770, 1.611, .1007), (.0786, 1.619, .1064), (.080, 1.627, .112)],
 20: [(.032, 1.531, .077), (.0335, 1.540, .0842), (.0350, 1.549, .0914), (.0364, 1.558, .0984), (.0378, 1.567, .1053), (.0390, 1.576, .1120), (.0402, 1.585, .1184), (.0412, 1.594, .1246), (.0422, 1.603, .1304), (.043, 1.612, .136)],
 0: [(0, 1.526, .084), (0, 1.534, .0914), (0, 1.542, .0988), (0, 1.550, .1061), (0, 1.558, .1133), (0, 1.567, .1204), (0, 1.576, .1272), (0, 1.584, .1338), (0, 1.592, .1401), (0, 1.600, .146)],
 -32: [(-.050, 1.533, .078), (-.0513, 1.5385, .0838), (-.0526, 1.544, .0895), (-.0538, 1.550, .0951), (-.0550, 1.556, .1006), (-.0561, 1.5615, .1059), (-.0571, 1.567, .1110), (-.0580, 1.573, .1158), (-.0587, 1.5775, .1202), (-.0592, 1.582, .124)]}
def half(left, ns, nt):
    A = dict(C)
    if not left:  # the right sheet lies underneath: lower front edge, tucked in slightly
        A = {k: v for k, v in A.items() if k > 0}; q = lambda dx, dy, dz, k: [(x + dx * i / 9, y + dy * i / 9, z + dz * i / 9) for i, (x, y, z) in enumerate(C[k])]
        A[60] = q(-.001, -.003, -.007, 60); A[40] = q(-.002, -.001, -.012, 40); A[20] = q(-.001, -.001, -.015, 20); A[0] = q(0, -.001, -.016, 0); A[-18] = [(x * .55, y - .004, z - .012 * i / 9) for i, (x, y, z) in enumerate(C[-32])]
    ang = np.array(sorted(A)); P = np.array([A[k] for k in ang], float); arc = lambda p: np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; u = np.linspace(0, 1, nt); D = np.zeros((len(ang), nt, 3))
    for i in range(len(ang)): a = arc(P[i]); D[i] = CubicSpline(a / a[-1], P[i], bc_type='natural')(u)
    w = np.interp(ang, [-32, 0, 20, 40, 60, 80, 87, 95, 110, 130, 150, 165, 180], [-.135, 0, .085, .165, .25, .335, .385, .44, .54, .68, .82, .91, 1.0]); s = np.linspace(w[0], 1, ns); fl = np.array([-1, 1, 1.]); w2 = np.r_[w, 2 - w[-2], 2 - w[-3]]; D2 = np.concatenate([D, D[-2:-1] * fl, D[-3:-2] * fl]); G = CubicSpline(w2, D2, axis=0, bc_type='natural')(s); G[-1, :, 0] = 0
    return G, s, np.interp(s, w, ang)
def gnormal(G): du = np.gradient(G, axis=0); dv = np.gradient(G, axis=1); n = np.cross(du, dv); return n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12)
def noise(shape, sc, seed): r = np.random.RandomState(seed).randn(*[int(np.ceil(a / b)) + 4 for a, b in zip(shape, sc)]); y, x = np.meshgrid(np.arange(shape[0]) / sc[0] + 1, np.arange(shape[1]) / sc[1] + 1, indexing='ij'); return map_coordinates(r, [y, x], order=3)
def build(ns=900, nt=640, fold=1.):
    """returns list of (verts, faces, region) with region 0 = outer cloth, 1 = lining"""
    f, b = S.artwork(); R = S.relief(); HF, HB = f.H, b.H; out = []; pend = []; sm = lambda a, b_, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b_ - a), 0, 1)); smp = lambda im, x, y, k=1: map_coordinates(im, [(S.YB - y / S.S) * k, x * k], order=1, mode='nearest')
    for left in (True, False):
        G, s, ang = half(left, ns, nt); sg = 1 if left else -1; G = G.copy(); G[..., 0] *= sg; n = gnormal(G) * -sg; c = np.array([0, 1.70, 0.]); n *= np.sign(((G - np.array([0, 1.68, 0.02])) * n).sum(-1).mean()); x, y, z = G[..., 0], G[..., 1], G[..., 2]; t = np.linspace(0, 1, nt)[None]; T = np.broadcast_to(t, x.shape); An = np.broadcast_to(ang[:, None], x.shape)
        seglen = np.linalg.norm(np.diff(G, axis=1), axis=-1); L = np.concatenate([np.zeros((len(G), 1)), np.cumsum(seglen, 1)], 1); dr = L[:, -1:] - L; db = L   # distance to rim / base in metres
        wf, wb = sm(.45, .78, n[..., 2]), sm(.22, .60, -n[..., 2]); uF, uB = S.HW + x / S.S, S.HW - x / S.S; d = np.zeros_like(x)
        rel = wf * (.0005 * smp(R['fineF'], uF, y) + .0009 * smp(R['broadF'], uF, y) * sm(1.60, 1.57, y)) + wb * (.0010 * smp(R['fineB'], uB, y) + .0058 * smp(R['broadB'], uB, y)); rel = gaussian_filter(rel, 2.5); art = .001 * (wf * smp(HF, uF * S.K, y, S.K)); hood = sm(82, 104, An)
        d += rel * sm(.0, .006, dr); d += art
        # soft drapes that gather at the neck and sweep forward to the cheek
        dv = np.array([[.0, .0]]); fa = np.zeros_like(d)
        for a0, y0, a1, y1, am, wd in ((172, 1.652, 104, 1.628, .0052, .015), (150, 1.700, 100, 1.648, .0030, .016), (120, 1.735, 94, 1.680, .0014, .016), (178, 1.624, 118, 1.612, .0040, .010), (100, 1.690, 86, 1.622, .0016, .013), (66, 1.585, 20, 1.548, .0016, .013)):
            q = (An - a0) / (a1 - a0); yl = y0 + (y1 - y0) * q - .012 * np.sin(np.clip(q, 0, 1) * np.pi); e = sm(-.25, .15, q) * sm(1.25, .8, q) * (z < .11); fa += am * e * (np.exp(-((y - yl) / wd) ** 2) - .55 * np.exp(-((y - yl + wd * 1.7) / (wd * 1.1)) ** 2)) * (1 - .55 * wb)
        d += fa * fold; k = noise(x.shape, (110, 90), 3 + left) * .0010 + noise(x.shape, (44, 48), 9 + left) * .00022; d += k * fold * (1 - .5 * np.maximum(wf, wb)) * sm(0, .02, dr)
        # sewn construction: brow band, crown seams, centre back seam, rolled hem
        bw = np.interp(ang, [-30, 60, 84, 100, 125, 150, 180], [.0, .0, .0, .021, .029, .033, .0345])[:, None]; on = sm(84, 100, An); e = 1 / (1 + np.exp(np.clip((dr - bw) / .0004, -40, 40))); d += .0011 * e * on; g = np.exp(-((dr - bw - .0008) / .0010) ** 2) * on; d -= .0008 * g; st = np.exp(-((dr - bw + .0026) / .00045) ** 4) * on * (np.sin(np.cumsum(np.r_[0, np.linalg.norm(np.diff(G[:, int(nt * .9)], axis=0), axis=1)])[:, None] * 2000 * np.pi / 3.2) > -.2)
        cs = np.interp(T[0], [0, .18, .34, .5, .75, 1], [180, 171, 160, 152, 150, 149]); sp = np.abs(np.gradient(G, axis=0)).sum(-1).mean(1); dl = (An - cs[None]) * np.interp(T, [0, .2, .5, 1], [.00125, .0015, .00145, .0011]); m = sm(.16, .30, T) * sm(.70, .62, T); tp_ = 1 / (1 + np.exp(np.clip((np.abs(dl) - .0046) / .00025, -40, 40))) * sm(.655, .665, T); d += m * (-.0011 * np.exp(-(dl / .0011) ** 2) + .0011 * np.exp(-((np.abs(dl) - .0032) / .0022) ** 2)) + .0007 * tp_ - .0004 * np.exp(-((np.abs(dl) - .0052) / .0006) ** 2) * sm(.655, .665, T); d -= .0010 * np.exp(-(x / .0010) ** 2) * (An > 170) * sm(.30, .22, T)
        d += .0009 * np.exp(-((dr - .0026) / .0026) ** 2); d -= .0006 * np.exp(-((dr - .0066) / .0008) ** 2); hs = np.exp(-((dr - .0092) / .00045) ** 4)
        tone = np.ones_like(d) * (1 - .35 * g) * (1 + .5 * st) * (1 - .30 * m * np.exp(-(dl / .0011) ** 2)) * (1 - .25 * np.exp(-((dr - .0066) / .0008) ** 2)) * (1 + .06 * e * on) * (1 + .24 * tp_)
        d *= np.where((ang < 5) & (s < .03), sm(-.14, -.10, s) * .7 + .3, 1)[:, None] if left else 1
        n[-1, :, 0] = 0; n[-1] /= np.linalg.norm(n[-1], axis=1, keepdims=True) + 1e-9; pend.append((left, G, n, d, tone, ang, s))
    mid = .5 * (pend[0][3][-1] + pend[1][3][-1])
    for left, G, n, d, tone, ang, s in pend:
        w = sm(166, 180, ang)[:, None]; d = d + (mid[None] - d[-1:]) * w; tone = tone.copy()
        O = G + n * d[..., None]; no = gnormal(O); no *= np.sign((no * n).sum(-1, keepdims=True)); th = .0034; k = 5; ds = np.minimum(gaussian_filter(d, 9), d); I = G - n * th + n * ds[..., None]; j0 = int(nt * .08); rows = [O]; rims = []
        for q in range(1, k): a = np.pi * q / k; c0 = (O[:, -1] + I[:, -1]) / 2; r0 = (O[:, -1] - I[:, -1]) / 2; tg = O[:, -1] - O[:, -4]; tg /= np.linalg.norm(tg, axis=1, keepdims=True); rims.append(c0 + r0 * np.cos(a) + tg * np.sin(a) * th * .55)
        V = np.concatenate([O, np.stack(rims, 1), I[:, ::-1][:, :nt - j0]], 1); reg = np.zeros(V.shape[:2], int); reg[:, nt + k // 2:] = 1; tn = np.concatenate([tone, np.ones((ns, V.shape[1] - nt))], 1); a_, b_ = V.shape[:2]; i = np.arange(a_ * b_).reshape(a_, b_); A_, B_, C_, D_ = i[:-1, :-1], i[1:, :-1], i[:-1, 1:], i[1:, 1:]; F = np.concatenate([np.stack([A_, B_, C_], -1).reshape(-1, 3), np.stack([B_, D_, C_], -1).reshape(-1, 3)])
        # close the free front end
        m0 = nt; e0 = i[0, :nt - j0 if False else nt]; inn = i[0, ::-1][:nt - j0]; q = min(len(inn), nt); o_ = i[0, j0:nt]; n_ = i[0, -1:nt + k - 2:-1][:len(o_)]; L_ = min(len(o_), len(n_)); o_, n_ = o_[:L_], n_[:L_]; F = np.concatenate([F, np.stack([o_[:-1], o_[1:], n_[:-1]], -1), np.stack([o_[1:], n_[1:], n_[:-1]], -1)])
        P = V.reshape(-1, 3); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); ref = np.concatenate([no, np.repeat(no[:, -1:], k - 1, 1), -no[:, ::-1][:, :nt - j0]], 1).reshape(-1, 3); sgn = np.sign((fn * ref[F[:, 0]]).sum(1).sum()); F = F if sgn > 0 else F[:, ::-1]; out.append((P.astype(np.float32), F.astype(np.int32), reg.ravel(), tn.ravel().astype(np.float32)))
    return out
if __name__ == '__main__':
    import sys; sys.path.insert(0, '/home/claude/work/head'); from preview import view; from sculpt import vnormals; import cv2
    M = build(500, 360); V = np.concatenate([m[0] for m in M]); F = np.concatenate([M[0][1], M[1][1] + len(M[0][0])]); n = vnormals(V, F); crop = (-.21, 1.50, .21, 1.89); r = lambda d: float(d) * np.pi / 180; cv2.imwrite('/home/claude/work/z/hood1.jpg', np.concatenate([view(V, n, F, r(a), crop, 760) for a in (0, 40, 90, 150, 180)], 1), [cv2.IMWRITE_JPEG_QUALITY, 88])
