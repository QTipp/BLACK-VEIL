"""Head shape as a cylindrical height map R(angle, height), built from measured slices of the portrait sheet (reference 01).
Units: millimetres. Y = 0 at the pupils, Z forward, X towards the subject's left. The axis sits at z = AX."""
import numpy as np
from scipy.interpolate import RBFInterpolator, PchipInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
AX = 18.0; PITCH = np.radians(5.4); EZ = 91.0;  # the front portrait looks slightly up at the head
NT, NY = 1440, 700; Y1, Y0 = 118.0, -232.0   # theta -180..180 (0 = front), y from top to bottom, 0.5 mm rows
TH = np.linspace(-np.pi, np.pi, NT, endpoint=False); YY = np.linspace(Y1, Y0, NY)
# half slices: y -> [(x, z) ...] from the centre line round to the side
WARD = {
  75: [(0, 80), (18, 78), (34, 71), (47, 57), (57, 38), (63, 15), (65, -10)],
  60: [(0, 92.5), (15, 91.5), (30, 86.5), (44, 75), (54, 60), (62, 38), (66, 12), (68, -10)],
  45: [(0, 99.4), (15, 98.6), (30, 94.5), (44, 84), (54, 69), (62, 47), (66.5, 22), (69, -8)],
  30: [(0, 105), (15, 104), (30, 99.5), (43, 90), (53, 74), (61, 52), (66, 26), (69.5, -5)],
  19: [(0, 110.5), (12, 110.5), (24, 109), (36, 104), (46, 93.5), (54, 77), (61, 53), (66, 27), (69.5, -2)],
  11: [(0, 112), (11, 110), (24, 107.5), (36, 103), (46, 92.5), (54, 75.5), (60.5, 53), (66, 27), (69.5, 0)],
  4: [(0, 110.5), (6, 106), (11, 97), (17, 90), (25, 92), (32, 93), (40, 90.5), (47, 83.5), (54, 71), (60, 53), (65.5, 28), (69, 2)],
  -2: [(0, 111), (6, 106.5), (11.5, 97), (17, 87), (24, 90), (31.5, 91.2), (39, 88.5), (46.5, 81.5), (54, 70), (60.5, 53), (66, 29), (69, 4)],
  -9: [(0, 114), (5.5, 110.5), (10.5, 100), (16, 90.5), (20, 88.5), (31, 89), (42, 86), (50, 78), (57.5, 63), (64, 40), (68.5, 10)],
  -20: [(0, 123.4), (5.5, 119.5), (10, 109.5), (14, 98), (20, 91), (30, 89.5), (41, 87.5), (50, 79.5), (58.5, 63), (65, 38), (68.8, 10)],
  -33: [(0, 132.4), (5, 130.8), (9.5, 125), (13, 115), (16, 103), (20.5, 94.5), (32, 91), (41, 86), (50, 76), (59, 57), (65, 33), (67.5, 10)],
  -45: [(0, 119.5), (8, 117.5), (14.5, 109.5), (21, 101), (31, 94), (40, 85), (50, 71), (58, 52), (63.5, 30), (66, 10)],
  -55: [(0, 120), (10, 118), (20, 110.5), (30, 99), (40, 85.5), (50, 69), (57.5, 49), (62.5, 28), (65, 10)],
  -67.5: [(0, 119.5), (10, 117.2), (20, 109.5), (28, 100), (37, 88.5), (47, 72), (55, 52.5), (60.5, 31), (63.8, 11)],
  -77: [(0, 116.5), (10, 114.8), (20, 107), (30, 95.5), (40, 81), (50, 62), (57, 42), (61.5, 22), (62.5, 11)],
  -85: [(0, 112.8), (10, 111.5), (20, 105), (30, 94), (40, 79.5), (49, 62), (55, 45), (59.5, 26), (61, 12)],
  -94: [(0, 115), (10, 113.5), (20, 106.8), (30, 94.5), (39, 79.5), (47, 62), (53, 45), (57.5, 28), (61, 10)],
  -104: [(0, 118.3), (10, 116.5), (19, 109.5), (27, 98), (35, 83.5), (41.5, 68), (46, 56), (53, 36), (61, 9)],
  -112: [(0, 117), (10, 115), (19, 108.5), (26, 98.5), (32, 86), (37, 72), (43, 55), (53, 33), (61.5, 6)],
  -118.5: [(0, 111), (10, 109), (18, 102.5), (25, 92.5), (31, 80), (38, 64), (46, 46), (55, 27), (62, 3)],
  -123: [(0, 90), (10, 88), (20, 80), (31, 65), (43, 47), (54, 27), (62.5, 0)],
  -135: [(0, 65), (13, 63), (28, 55), (42, 41), (54, 22), (62.5, -3)],
  -165: [(0, 58), (14, 56), (29, 47.5), (43, 32), (55, 12), (62, -10)],
  -215: [(0, 56), (15, 54), (31, 45), (46, 28), (60, 6), (68, -14)],
}
BACK = {100: [(62, -20), (40, -62), (0, -76)], 75: [(68, -30), (50, -72), (25, -92), (0, -97)], 45: [(71, -30), (56, -76), (30, -101), (0, -107)], 11: [(72, -30), (58, -76), (31, -101), (0, -107)], -20: [(70, -26), (56, -70), (30, -93), (0, -99)], -45: [(66, -22), (52, -62), (28, -82), (0, -88)], -85: [(61, -22), (47, -54), (25, -70), (0, -74)], -135: [(61, -26), (46, -52), (24, -64), (0, -67)], -165: [(62, -30), (47, -56), (25, -69), (0, -73)], -215: [(70, -34), (54, -64), (28, -80), (0, -85)]}
def widen(x, y, amt=1.): k = sst(40, 60, x) * amt; return x + k * np.interp(y, [-215, -165, -118, -104, -94, -85, -20, 30, 60, 75], [4., 3., 2.4, 2.8, 3.2, 3.6, 4.4, 4.2, 2.6, 1.5])
def smap(S, B=BACK, smooth=.6, wide=1.):
    P, V = [], []; S = {y: [(float(widen(x, y, wide)), z) for x, z in p] for y, p in S.items()}; B = {y: [(x * (1 + .055 * wide), z) for x, z in p] for y, p in B.items()}
    for src in (S, B):
        for y, pts in src.items():
            for x, z in pts:
                for s in ((1, -1) if x else (1,)):
                    t = np.arctan2(s * x, z - AX); P.append((t, (y - (z - EZ) * np.sin(PITCH)) / np.cos(PITCH) if src is S else y)); V.append(np.hypot(x, z - AX))
    P = np.array(P); V = np.array(V); k = 62.0; Q = []; W = []   # angle scaled to roughly match millimetres; wrapped copies keep the back seamless
    for o in (-2 * np.pi, 0, 2 * np.pi): m = np.abs(P[:, 0] + o) < np.pi * 1.35; Q.append(np.stack([(P[m, 0] + o) * k, P[m, 1]], 1)); W.append(V[m])
    Q = np.concatenate(Q); W = np.concatenate(W); Q += np.random.RandomState(1).randn(*Q.shape) * 1e-4; f = RBFInterpolator(Q, W, smoothing=smooth, kernel='thin_plate_spline')
    t = TH[::6]; y = YY[::4]; G = np.stack(np.meshgrid(t * k, y), -1).reshape(-1, 2); g = f(G).reshape(len(y), len(t)); g = np.concatenate([g, g[:, :1]], 1)
    yi, xi = np.meshgrid(np.arange(NY) / 4., np.arange(NT) / 6., indexing='ij'); return map_coordinates(g, [np.minimum(yi, len(y) - 1), xi], order=3, mode='nearest')
def xyz(R): return np.stack([R * np.sin(TH)[None], np.broadcast_to(YY[:, None], R.shape), R * np.cos(TH)[None] + AX], -1)

def neutral(yf, z): return (yf - (z - EZ) * np.sin(PITCH)) / np.cos(PITCH)   # portrait height -> level head
def sst(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def curve(pts, n=80):
    p = np.array(pts, float); t = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; f = PchipInterpolator(t, p); return f(np.linspace(0, t[-1], n))
def cdist(X, Y, c):  # distance to a polyline, position along it and side
    best = np.full(X.shape, 1e9); al = np.zeros(X.shape); sd = np.zeros(X.shape); n = len(c) - 1
    for i in range(n):
        a, b = c[i], c[i + 1]; d = b - a; l = d @ d + 1e-9; t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / l, 0, 1); dx, dy = X - a[0] - d[0] * t, Y - a[1] - d[1] * t; q = np.hypot(dx, dy); m = q < best; best[m] = q[m]; al[m] = ((i + t) / n)[m]; sd[m] = np.sign(d[0] * dy - d[1] * dx)[m]
    return best, al, sd
class Eye:  # lid opening, shared by geometry and texture
    C = np.array([31.5, -.3, 78.6]); r = 12.5; inn, out = (16.2, -1.9), (49.2, -1.3)
    @classmethod
    def lids(k, x, up=4.0, lo=-4.9, blink=0.):
        t = np.clip((x - k.inn[0]) / (k.out[0] - k.inn[0]), 0, 1); base = k.inn[1] + (k.out[1] - k.inn[1]) * t; a = np.clip(1 - np.abs(2 * t ** .92 - 1) ** 2.1, 0, 1) ** .80; b = np.clip(1 - np.abs(2 * t ** 1.08 - 1) ** 2.0, 0, 1) ** .85; yu = base + (up + 1.6) * a; yl = base + (lo + 1.6) * b; return yu + (yl - yu) * blink, yl
def features(R, P=None):
    P = P or {}; g = lambda k, d: P.get(k, d); X = R * np.sin(TH)[None]; Z = R * np.cos(TH)[None] + AX; Y = np.broadcast_to(YY[:, None], R.shape); ax = np.abs(X); fr = sst(2, 34, Z); dR = np.zeros_like(R); G = lambda x, y, sx, sy, a: a * np.exp(-((ax - x) / sx) ** 2 / 2 - ((Y - y) / sy) ** 2 / 2) * fr
    # nose
    dR += G(14.6, -41.0, 3.4, 4.4, 2.9 * g('ala', 1)) - G(8.4, -46.4, 2.7, 1.6, 3.6); d, t, s = cdist(ax, Y, curve([(15.2, -31.5), (18.6, -35), (20.0, -41.5), (17.6, -48.5)])); dR -= 1.7 * np.exp(-(d / 1.5) ** 2) * sst(0, .25, t) * fr; dR += G(6.5, -48.5, 2.0, 2.4, .7) - G(0, -56, 1.9, 5.5, .8) + G(4.2, -56, 1.8, 5.0, .6)
    # lips
    w = 28.; u = np.clip(ax / w, 0, 1); ym = -70.4 - 1.9 * u ** 2 + 1.0 * np.exp(-(ax / 5.) ** 2) * -.4; top = -62.3 + 1.6 * np.exp(-((ax - 6.2) / 4.0) ** 2); yu = ym + (top - ym) * np.sqrt(np.clip(1 - u ** 1.9, 0, 1)); yl = ym - 7.9 * np.sqrt(np.clip(1 - np.clip(ax / 24.5, 0, 1) ** 2.2, 0, 1)); q = np.clip((Y - ym) / np.maximum(yu - ym, .3), 0, 1); dR += fr * (ax < w) * (Y >= ym) * np.sin(np.pi * np.clip(q, 0, 1) ** .75) * 1.6 * (1 - u ** 2) * g('lip', 1); q = np.clip((ym - Y) / np.maximum(ym - yl, .3), 0, 1); dR += fr * (ax < w) * (Y < ym) * np.sin(np.pi * q ** .8) * 2.0 * (1 - u ** 2) * g('lip', 1); dR -= fr * 2.0 * np.exp(-((Y - ym) / 1.0) ** 2) * (1 - sst(w - 7, w + 1, ax) * .85) * (ax < w + 3) * (1 - sst(w, w + 3, ax)); dR -= G(30, -73, 3.2, 3.0, 1.8); dR += G(0, -82.5, 9, 2.6, -.8)
    # brow, frown, cheeks, folds
    d, t, s = cdist(ax, Y, curve([(4.2, 3), (4.6, 10), (4.0, 17), (5.5, 24)])); dR -= g('frown', 1) * 1.1 * np.exp(-(d / 1.25) ** 2) * sst(0, .2, t) * sst(1, .7, t); dR += g('frown', 1) * (G(9.5, 11.5, 4.2, 4.6, 1.6) + G(0, 12, 1.8, 7, .5)); dR += G(33, 12.5, 11, 3.6, 1.2) + G(48, -15, 9, 6.5, 1.8 * g('cheek', 1)) - G(50, -46, 9, 13, 3.0 * g('hollow', 1)) + G(24, -20, 5, 5, .4)
    d, t, s = cdist(ax, Y, curve([(21.5, -37), (27.5, -48), (32.5, -60), (35, -74)])); dR += g('fold', 1) * (-1.5 * np.exp(-(d / 2.2) ** 2) + 1.2 * np.exp(-((d - 5) / 4.) ** 2) * (s > 0)) * sst(0, .12, t) * sst(1, .6, t) * fr
    d, t, s = cdist(ax, Y, curve([(17.5, -7), (24, -13), (33, -15.5), (43, -13.5), (49, -9)])); dR += g('bag', 1) * (-.75 * np.exp(-(d / 1.1) ** 2) + .8 * np.exp(-((d - 3) / 2.2) ** 2) * (s > 0)) * sst(0, .2, t) * sst(1, .75, t) * fr
    dR += G(8, -109, 6, 6, 1.0) - G(0, -109, 1.6, 6, .7) + G(0, -152, 7, 9, 3.6); R = R + dR
    # the side of the nose runs softly into the cheek
    k = np.exp(-((ax - 19) / 7.) ** 2) * sst(-38, -28, Y) * sst(2, -8, Y) * fr; R = R * (1 - k) + gaussian_filter(R, (3, 11), mode=('nearest', 'wrap')) * k
    # neck muscle from behind the ear to the collar bone
    for sg in (1, -1):
        c = curve([(1.75, -62), (1.35, -100), (.85, -150), (.36, -212)]); d, t, s = cdist(np.broadcast_to(sg * TH[None] * 62, Y.shape), Y, c * np.array([62, 1])); R = R + gaussian_filter(3.0 * np.exp(-(d / 8.) ** 2) * sst(0, .3, t), 6, mode=('nearest', 'wrap')) 
    R = R + g('jaw', 1) * 3.4 * np.exp(-((np.abs(np.degrees(TH))[None] - 80) / 20.) ** 2 - ((Y + 70) / 27.) ** 2)
    # eyes: ball inside the opening, lid draped over it outside
    th = np.abs(TH)[None]; C, r = Eye.C, Eye.r; sx, cx = np.sin(th), np.cos(th); cz = C[2] - AX
    def ball(rr): b = sx * C[0] + cx * cz; c = C[0] ** 2 + cz ** 2 + (Y - C[1]) ** 2 - rr ** 2; q = b * b - c; return np.where(q > 0, b + np.sqrt(np.maximum(q, 0)), -1e9)
    e0 = ball(r); lid = ball(r + 1.75); k = 3.0; hv = (lid > 0) & (Z > 20); base = R - 1.2 * np.exp(-((ax - 32) / 14.) ** 2 - (Y / 6.) ** 2) * fr; h = np.clip(k - np.abs(base - lid), 0, None) / k; drap = np.maximum(base, lid) + h * h * k * .25; R2 = np.where(hv, drap, base)
    xs = R2 * np.sin(th); yu, yl = Eye.lids(xs, blink=g('blink', 0.)); inside = np.minimum(yu - Y, Y - yl); on = (xs > Eye.inn[0] - .2) & (xs < Eye.out[0] + .2) & (inside > -4) & (Z > 20); m = sst(-.25, .55, inside) * on; ballR = np.maximum(e0, R2 - 5.0); car = np.exp(-((xs - Eye.inn[0] - 1.6) / 1.9) ** 2 - ((Y - Eye.inn[1]) / 1.6) ** 2) * 1.8; R3 = R2 * (1 - m) + np.minimum(ballR + car, R2) * m
    rim = np.exp(-((inside + .55) / .55) ** 2) * on; R3 = R3 + rim * .35; cre = curve([(18.5, 3.0), (25, 7.0), (33, 8.2), (42, 6.2), (50, 1.5), (55, -2.5)]); d, t, s = cdist(xs, Y, cre); R3 = R3 - .9 * np.exp(-(d / .9) ** 2) * sst(0, .2, t) * sst(1, .75, t) * fr
    return R3, dict(inside=np.where(on, inside, -9.), xs=xs)
def silhouette(R, cam, rows, side=1):  # outermost picture column of the sculpt on each picture row, to a fraction of a pixel
    P = xyz(R)[:, ::2]; q, z = cam(P); x, y = side * q[..., 0], q[..., 1]; o = np.full(len(rows), -1e9)
    for j in np.where((np.abs(np.degrees(TH[::2])) < 100))[0]:
        yy, xx = y[:, j], x[:, j]; k = np.floor(yy - rows[0]).astype(int); up = np.diff(yy); hit = np.where(np.floor(yy[:-1]) != np.floor(yy[1:]))[0]
        for i in hit:
            r = np.ceil(min(yy[i], yy[i + 1])); m = int(r - rows[0])
            if 0 <= m < len(rows) and abs(up[i]) < 6: t = (r - yy[i]) / up[i]; v = xx[i] + (xx[i + 1] - xx[i]) * t; o[m] = max(o[m], v)
    return side * o
def fit_profile(R, contour, cam, px=1.0, rounds=6, top=(64, 36), bot=(-108, -122)):
    '''nudges the centre line until the side view's outline matches the traced one: contour = [(row, column)]'''
    c = np.array(contour, float); rows = np.arange(int(c[0, 0]), int(c[-1, 0]) + 1); want = PchipInterpolator(c[:, 0], c[:, 1])(rows); sp = np.interp(YY, [-125, -112, -95, -80, -62, -50, -44, -36, -24, -10, 2, 14, 28, 50, 75], [24, 24, 21, 17, 15, 11, 9.5, 9.0, 8.0, 8.0, 9, 15, 28, 42, 48])[:, None]; fade = (sst(bot[1], bot[0], YY) * sst(top[0], top[1], YY))[:, None]; fr = sst(np.radians(80), np.radians(45), np.abs(TH))[None]
    for it in range(rounds):
        have = silhouette(R, cam, rows); d = (want - have) / px; d[np.abs(d) > 20] = 0; d = gaussian_filter(d, 1.3, mode='nearest'); mid = np.stack([0 * YY, YY, R[:, NT // 2] + AX], 1); q, _ = cam(mid); o = np.argsort(q[:, 1]); dy = np.interp(q[:, 1], rows, d); dy = gaussian_filter(dy, 2.0, mode='nearest'); X = R * np.sin(TH)[None]; R = R + .8 * fade * dy[:, None] * np.exp(-(X / sp) ** 2 / 2) * fr
    e = np.abs(want - silhouette(R, cam, rows)); print('profile error px: mean %.2f max %.2f' % (e.mean(), e.max())); return R
# side view outline of the skin (beard included at chin and lip), traced from the portrait sheet
PROFILE = [(106, 1409), (109, 1413), (112, 1417), (116, 1421), (120, 1424.5), (124, 1428), (128, 1430.5), (132, 1432.5), (136, 1434.5), (140, 1436.5), (145, 1439), (150, 1441.5), (154, 1443), (158, 1443.5), (162, 1443.5), (166, 1442.8), (170, 1441.6), (174, 1441.0), (177, 1441.2), (180, 1443), (184, 1446), (187, 1448.6), (190, 1450.4), (193, 1452.4), (196, 1455), (199, 1457.7), (202, 1460), (205, 1462), (208, 1463.3), (211, 1463.6), (214, 1463), (216, 1462), (218, 1459.8), (220, 1456), (222, 1450.5), (224, 1448.6), (227, 1449.6), (230, 1450.8), (234, 1451.6), (238, 1452), (241, 1451.0), (243.5, 1448.3), (246, 1447.2), (249, 1448.4), (252, 1449.3), (255, 1448.6), (258, 1446.2), (262, 1444.4), (266, 1443.6), (270, 1443.6), (274, 1444.6), (278, 1446.4), (282, 1448), (286, 1448.2), (290, 1446.6), (293, 1444.2), (296, 1440.2)]
def ward_shape(cam, **P):  # finished sculpt, plus the same head with other settings (closed lids, for the blink)
    R = smap(WARD); low = sst(-112, -120, YY)[:, None] * sst(-150, -128, YY)[:, None]; R = R * (1 - low) + gaussian_filter(R, (6, 10), mode=('nearest', 'wrap')) * low; R = gaussian_filter(R, (1.5, 1.5), mode=('nearest', 'wrap')); R = fit_profile(R, PROFILE, cam); R1, E = features(R); R2 = fit_profile(R1, PROFILE, cam, rounds=4); d = R2 - R1; return R2, E, [features(R, dict(blink=b))[0] + d for b in P.get('blinks', [])]
if __name__ == '__main__':
    import facetex as X; R1, E, _ = ward_shape(X.CAM['side'][0]); np.save('/home/claude/work/head/R1.npy', R1)
