"""Reads the T-pose sheet (reference 02): outlines, cloth relief and hand-traced seam artwork, ready for the C++ sculptor."""
import os, struct, numpy as np, cv2
from scipy import ndimage as ndi
from scipy.interpolate import PchipInterpolator, CubicSpline
REF = os.environ.get('BV_REFS', '/home/claude/ref'); S = .002263; YB = 840.; HW = 440; K = 4   # metres per sheet pixel, ground line, half window, artwork oversampling
def save_pack(fn, d):
    with open(fn, 'wb') as f:
        f.write(struct.pack('<i', len(d)))
        for k, a in d.items(): a = np.asarray(a, np.float32); a = a[None] if a.ndim == 1 else a; h, w = a.shape[:2]; c = a.shape[2] if a.ndim > 2 else 1; f.write(k.encode().ljust(32, b'\0')); f.write(struct.pack('<iii', h, w, c)); f.write(a.tobytes())
def lut(pts, n=256): p = np.array(sorted(pts), float); x = np.linspace(p[0, 0], p[-1, 0], n); return np.r_[p[0, 0], p[-1, 0], PchipInterpolator(p[:, 0], p[:, 1])(x)]
def tab(x, y, n=512): q = np.linspace(x[0], x[-1], n); return np.r_[x[0], x[-1], np.interp(q, x, y)]
im = cv2.imread(REF + '/ref02.jpg').astype(np.float32) / 255; g = im.mean(2); m = ndi.binary_closing(g < .44, iterations=2); lab, n = ndi.label(m); sz = ndi.sum(m, lab, range(1, n + 1)); bg = np.argsort(-sz)[:2] + 1
_m = [ndi.binary_fill_holes(lab == b) for b in bg]; _m.sort(key=lambda k: np.where(k)[1].mean()); A, B = _m; cxA, cxB = [.5 * (np.where(k)[1].min() + np.where(k)[1].max()) for k in (A, B)]
def win(a, cx, flip=False):  # window centred on the figure, x to the viewer's right; flip turns the rear view into front orientation
    x0 = cx - HW; M = np.float32([[1, 0, -x0], [0, 1, 0]]); o = cv2.warpAffine(a.astype(np.float32), M, (2 * HW, a.shape[0]), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return o[:, ::-1] if flip else o
for k in (A, B): k[int(YB) + 2:] = False
mf, mb = win(A, cxA) > .5, win(B, cxB, True) > .5; sd = lambda k: ndi.distance_transform_edt(~k) - ndi.distance_transform_edt(k); SF, SB = sd(mf), sd(mb); ST = .5 * (SF + SB); TM = ST < 0   # agreed outline of both views, x = Ward's right on the left
X = lambda px: (px - HW) * S; Yof = lambda py: (YB - py) * S   # window pixel -> metres; NOTE viewer's right is Ward's left = +x in the front view
def edges(row, lo=None, hi=None): r = np.concatenate([[0], TM[row].astype(int), [0]]); d = np.diff(r); return [(X(a), X(b)) for a, b in zip(np.where(d == 1)[0], np.where(d == -1)[0]) if b - a > 4]
def rows(y0, y1): return range(int(round(YB - y1 / S)), int(round(YB - y0 / S)))
def tables():
    T = {}; ys, a0, c0 = [], [], []
    for r in rows(.84, 1.36): e = max(edges(r), key=lambda q: q[1] - q[0]); ys.append(Yof(r)); a0.append((e[1] - e[0]) / 2); c0.append((e[0] + e[1]) / 2)
    ys, a0, c0 = [np.array(q)[::-1] for q in (ys, a0, c0)]; hol = (ys > .84) & (ys < .985)   # the holster widens the outline here
    a0 = np.where(hol, np.interp(ys, [.84, .985], [.207, .198]), a0); c0 = np.where(hol, 0, c0); T['TA'] = tab(np.r_[ys, 1.40, 1.45, 1.50, 1.56], np.r_[ndi.gaussian_filter1d(a0, 1.6), .196, .190, .165, .12]); T['TC'] = tab(np.r_[ys, 1.45, 1.56], np.r_[ndi.gaussian_filter1d(c0, 2), 0, 0])
    for s, nm in ((1, 'p'), (-1, 'm')):  # legs, + is Ward's left
        yy, c, a = [], [], []
        for r in rows(.165, .845):
            e = [q for q in edges(r) if (q[0] + q[1]) * s > 0 and max(abs(q[0]), abs(q[1])) > .1]
            if not e: continue
            e = max(e, key=lambda q: q[1] - q[0]); i, o = (e[0], e[1]) if s > 0 else (-e[1], -e[0]); y = Yof(r)
            if s < 0 and .70 < y < .99: o = None
            yy.append(y); c.append((i, o))
        yy = np.array(yy)[::-1]; ii = np.array([q[0] for q in c])[::-1]; oo = np.array([np.nan if q[1] is None else q[1] for q in c])[::-1]; bad = np.isnan(oo); oo[bad] = np.interp(yy[bad], yy[~bad], oo[~bad]) if s > 0 or bad.any() else 0; ii, oo = [ndi.gaussian_filter1d(q, 4.0) for q in (ii, oo)]
        if s < 0: k = (yy > .69); oo[k] = np.maximum(oo[k], .188 + .02 * (yy[k] - .69) / .15)
        T['LC' + nm] = tab(np.r_[yy, .90, 1.0], np.r_[(ii + oo) / 2, .100, .092]); T['LA' + nm] = tab(np.r_[yy, .90, 1.0], np.r_[(oo - ii) / 2, .098, .100])
        xs, t, b = [], [], []
        for px in range(int(HW + .06 / S), int(HW + .955 / S)):
            col = TM[:, px if s > 0 else 2 * HW - px]; w = np.where(col)[0]; w = w[w < 230 + 200 * (X(px) < .25)]
            if len(w) < 3: continue
            xs.append(X(px)); t.append(Yof(w.min())); b.append(Yof(w.max() + 1))
        xs, t, b = map(np.array, (xs, t, b)); k = xs < .27; b[k] = np.interp(xs[k], [.06, .16, .22, .27], [1.375, 1.385, 1.398, b[~k][0]]); k = xs < .15; t[k] = np.interp(xs[k], [.06, .10, .15], [1.600, 1.590, t[~k][0]]); t, b = ndi.gaussian_filter1d(t, 1.1), ndi.gaussian_filter1d(b, 1.1); T['AT' + nm] = tab(xs, t); T['AB' + nm] = tab(xs, b)
    return T
def relief():  # luminance bands inside the figure, front and rear in window space (rear unflipped: its own viewer orientation)
    out = {}
    for nm, k, cx in (('F', A, cxA), ('B', B, cxB)):
        w = win(k, cx); L = win(g, cx); sat = win(im.max(2) - im.min(2), cx); ke = ndi.binary_erosion(w > .5, iterations=2).astype(np.float32); L = np.where(sat > .16, cv2.blur(L, (13, 13)), L); bl = lambda a, q: cv2.GaussianBlur(a * ke, (0, 0), q) / np.maximum(cv2.GaussianBlur(ke, (0, 0), q), 1e-3); L = np.where(ke > 0, L, bl(L, 4)); b0, b1, b2 = bl(L, 1.0), bl(L, 4.5), bl(L, 17); fade = cv2.GaussianBlur(ke, (0, 0), 2.5) ** 2
        fine = (b0 - b1) / .030; fine = np.clip(np.sign(fine) * np.maximum(np.abs(fine) - .30, 0) * 1.2, -1.4, 1.4) * fade; broad = np.clip((b1 - b2) / .040, -1.3, 1.3) * fade; tone = np.clip(b0 / np.maximum(b2, .02), .45, 2.0); out['fine' + nm] = fine; out['broad' + nm] = broad; out['tone' + nm] = np.where(ke > 0, tone, 1)
    return out
# ---- traced artwork: height (mm) and tone, drawn at K px per sheet pixel in window space
class Art:
    def __init__(s, cx): s.cx = cx; s.w, s.h = 2 * HW * K, 870 * K; s.H = np.zeros((s.h, s.w), np.float32); s.T = np.ones((s.h, s.w), np.float32); s.M = np.zeros((s.h, s.w), np.float32)
    def pts(s, p, crop, curve=True, close=False):
        k, ox, oy = crop; q = np.array([((a / k + ox - s.cx + HW) * K, (b / k + oy) * K) for a, b in p], float)
        if close: q = np.vstack([q, q[:1]])
        if curve and len(q) > 2: t = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; q = PchipInterpolator(t, q)(np.linspace(0, t[-1], max(12, int(t[-1] / 14))))
        return q
    def field(s, q, pad):  # distance and signed side to a polyline inside its bounding box
        x0, y0 = np.maximum(np.floor(q.min(0) - pad), 0).astype(int); x1, y1 = np.ceil(q.max(0) + pad).astype(int); x1, y1 = min(x1, s.w), min(y1, s.h); Y, X_ = np.mgrid[y0:y1, x0:x1].astype(np.float32); d = np.full(X_.shape, 1e9, np.float32); sd = np.zeros_like(d); al = np.zeros_like(d); cum = 0; L = np.hypot(*np.diff(q, axis=0).T)
        for i in range(len(q) - 1):
            a, b = q[i], q[i + 1]; e = b - a; l = e @ e + 1e-9; raw = ((X_ - a[0]) * e[0] + (Y - a[1]) * e[1]) / l; t = np.clip(raw, 0, 1); dx, dy = X_ - a[0] - e[0] * t, Y - a[1] - e[1] * t; r = np.hypot(dx, dy); k = r < d; d[k] = r[k]; sd[k] = np.sign(e[0] * dy - e[1] * dx)[k]; al[k] = (cum + t * L[i])[k]; cum += L[i]
        return (slice(y0, y1), slice(x0, x1)), d * MMP, sd, al * MMP, cum * MMP
    def groove(s, p, crop, w=1.0, depth=.7, tone=.62, pucker=.35, **k): b, d, sd, al, L = s.field(s.pts(p, crop, **k), 40); s.H[b] += -depth * np.exp(-(d / w) ** 2) + pucker * np.exp(-((d - 2.6 * w) / (1.6 * w)) ** 2); s.T[b] *= 1 - (1 - tone) * np.exp(-(d / (w * 1.1)) ** 2)
    def stitch(s, p, crop, off=0, pitch=3.2, tone=1.35, **k): b, d, sd, al, L = s.field(s.pts(p, crop, **k), 30); q = np.exp(-((d * sd - off) / .42) ** 4) * (np.sin(al * 2 * np.pi / pitch) > -.25) * (d < 20); s.H[b] += .22 * q; s.T[b] *= 1 + (tone - 1) * q
    def tape(s, p, crop, w=9., h=.55, tone=1.22, **k): b, d, sd, al, L = s.field(s.pts(p, crop, **k), w * 3 + 8); e = 1 / (1 + np.exp((d - w / 2) / .22)); end = np.clip(np.minimum(al, L - al) / 1.5, 0, 1); e = e * end; s.H[b] += h * e - .25 * np.exp(-((d - w / 2 - .5) / .6) ** 2) * end; s.T[b] *= 1 + (tone - 1) * e
    def fill(s, p, crop, h=1., tone=1., edge=.7, shadow=.35, curve=False): # raised panel with a dark line beneath its rim
        q = s.pts(p, crop, curve=curve, close=True); k = np.zeros((s.h, s.w), np.uint8); cv2.fillPoly(k, [np.round(q * 16).astype(np.int32)], 1, cv2.LINE_8, 4); x0, y0 = np.maximum(q.min(0) - 60, 0).astype(int); x1, y1 = (q.max(0) + 60).astype(int); c = k[y0:y1, x0:x1]; sdv = (ndi.distance_transform_edt(c) - ndi.distance_transform_edt(1 - c)) * MMP; e = 1 / (1 + np.exp(-sdv / edge * 2.2)); b = (slice(y0, y0 + c.shape[0]), slice(x0, x0 + c.shape[1])); s.H[b] += h * e; s.T[b] *= (1 + (tone - 1) * e) * (1 - shadow * np.exp(-((sdv + .9) / 1.2) ** 2))
    def lap(s, p, crop, side=1, h=2.6, fall=26, edge=.8, shadow=.5, curve=True): # one panel overlapping another: a step that relaxes away from the edge
        b, d, sd, al, L = s.field(s.pts(p, crop, curve=curve), fall / MMP * 2.6); q = d * sd * side; end = np.clip(np.minimum(al, L - al) / 12, 0, 1); st = 1 / (1 + np.exp(-q / edge * 2.4)); s.H[b] += h * st * np.exp(-np.maximum(q, 0) / fall) * end; s.T[b] *= 1 - shadow * np.exp(-((q + 1.0) / 1.6) ** 2) * end
    def zip(s, p, crop, teeth=True, w=2.4, cover=5.2, **k):
        b, d, sd, al, L = s.field(s.pts(p, crop, **k), 60); c = np.exp(-(d / cover) ** 6); s.H[b] += -.9 * c; s.T[b] *= 1 - .35 * c
        if teeth: ph = al / 2.9; r = (np.abs(((ph + (sd > 0) * .5) % 1) - .5) < .27) * (d < w) * (d > .15); s.H[b] += 1.3 * r; s.T[b] = np.where(r > 0, 2.6, s.T[b]); s.M[b] = np.maximum(s.M[b], r * .8)
        for o in (cover + .6,): q = np.exp(-((d - o) / .5) ** 2); s.H[b] += .5 * q; s.T[b] *= 1 - .25 * q
    def pull(s, c, crop, ang, L=17., w=6.6):  # slider with tab
        k, ox, oy = crop; x, y = (c[0] / k + ox - s.cx + HW) * K, (c[1] / k + oy) * K; R = int(16 / MMP); x0, y0 = int(x) - R, int(y) - R; Y, X_ = np.mgrid[y0:y0 + 2 * R, x0:x0 + 2 * R].astype(np.float32); u, v = (X_ - x) * MMP, (Y - y) * MMP; a, ca, sa = np.radians(ang), np.cos(np.radians(ang)), np.sin(np.radians(ang)); p, q = u * ca + v * sa, -u * sa + v * ca   # p along the zip, downwards
        bx = lambda px, qy, hx, hy, r: np.hypot(np.maximum(np.abs(px) - hx + r, 0), np.maximum(np.abs(qy) - hy + r, 0)) - r; e = lambda d: 1 / (1 + np.exp(d / .18)); sl = e(bx(p + 4, q, 4.6, 4.2, 1.6)); tb = e(bx(p - 6.5, q, 6.6, 2.9, 1.2)) * (1 - e(bx(p - 9.3, q, 2.4, 1.3, .8))); s_ = np.maximum(sl, tb); b = (slice(y0, y0 + 2 * R), slice(x0, x0 + 2 * R)); s.H[b] += 1.8 * sl + 1.4 * tb; s.T[b] = s.T[b] * (1 - s_) + 3.4 * s_; s.M[b] = np.maximum(s.M[b], s_)
MMP = S * 1000 / K   # millimetres per artwork pixel
TF, HF, TB, HB, LF, LB, HO = (5, 340, 120), (6, 330, 5), (5, 1220, 120), (6, 1210, 5), (4.5, 335, 545), (4.5, 1210 - 1035 / 4.5, 545), (6, 335, 400)
def artwork():
    f, b = Art(cxA), Art(cxB)
    # front of the jacket
    f.groove([(100, 125), (128, 155), (135, 215), (130, 300), (112, 420), (78, 490)], TF, 1.3, 1.6, .5, .9); f.groove([(978, 125), (986, 165), (993, 250), (1001, 340), (1004, 420), (1012, 495)], TF, 1.3, 1.6, .5, .9)
    f.fill([(140, 163), (205, 198), (290, 243), (400, 300), (437, 316), (431, 326), (330, 288), (235, 234), (146, 214)], TF, .7, 1.22, .5, .2); f.lap([(108, 468), (200, 425), (330, 392), (455, 366)], TF, -1, 2.6, 24)
    f.groove([(333, 397), (326, 480), (319, 600), (318, 688)], TF); f.groove([(845, 540), (824, 620), (824, 690)], TF); f.groove([(655, 240), (790, 285), (908, 321), (963, 352), (985, 382)], TF); f.tape([(712, 216), (850, 250), (986, 291)], TF, 9)
    f.fill([(525, 350), (700, 392), (850, 445), (941, 488), (925, 545), (820, 487), (700, 440), (565, 392)], TF, 2.8, 1.06, .7, .55); f.stitch([(570, 380), (700, 425), (822, 472), (918, 527)], TF); f.tape([(706, 455), (650, 672)], TF, 7, .4)
    f.fill([(300, 682), (346, 692), (284, 1000), (263, 1095), (232, 1080)], TF, .8, 1.14, .5, .3); f.zip([(296, 742), (270, 900), (240, 1070)], TF, True, 1.5, 3.0); f.pull((293, 772), TF, 98, 12); f.fill([(805, 690), (835, 683), (852, 800), (896, 1085), (872, 1082), (826, 812)], TF, .8, 1.14, .5, .3); f.zip([(836, 745), (858, 900), (882, 1075)], TF, True, 1.5, 3.0); f.pull((839, 772), TF, 82, 12)
    z = [(430, 225), (470, 332), (560, 560), (620, 740), (668, 900)]; f.zip(z, TF, True, 2.6, 5.4); f.stitch(z, TF, 9.5); f.stitch(z, TF, -9.5); f.pull((437, 240), TF, 68); f.pull((673, 925), TF, 70)
    f.fill([(640, 930), (664, 934), (590, 1236), (562, 1262), (540, 1258)], TF, .9, 1.12, .5, .25); f.fill([(676, 950), (699, 962), (860, 1526), (828, 1534)], TF, .9, 1.12, .5, .25); f.zip([(686, 975), (842, 1520)], TF, True, 1.3, 2.2)
    for q in ([(125, 1348), (200, 1290), (385, 1206), (565, 1232)], [(848, 1482), (990, 1410)]): f.groove(q, TF, .8, .6, .7); f.stitch(q, TF, 1.8)
    f.groove([(-60, 350), (118, 345)], TF, .9); f.groove([(998, 352), (1160, 352)], TF, .9); f.groove([(97, 122), (180, 118), (300, 95)], TF, .9)
    # collar: zip on the under sheet, stitched edge of the wrap
    z = [(496, 690), (511, 760), (524, 835), (546, 887), (560, 940), (572, 975)]; f.zip(z, HF, True, 2.4, 5.0); f.stitch(z, HF, -9.0); f.pull((507, 742), HF, 80); f.stitch([(600, 822), (770, 785), (900, 742), (1000, 688)], HF, 0); f.stitch([(592, 830), (584, 900), (586, 945)], HF, 0); f.stitch([(392, 668), (520, 722), (640, 768), (700, 786)], HF, 0)
    # trousers
    f.groove([(755, 0), (752, 190)], HO, .9); f.stitch([(846, 0), (842, 110), (806, 176), (758, 190)], HO); f.groove([(440, 0), (410, 140), (375, 230), (345, 320), (372, 348)], HO); f.tape([(330, 590), (450, 640), (540, 700), (597, 766)], HO, 7, .5); f.tape([(838, 752), (960, 660), (1080, 582), (1172, 514)], HO, 7, .5); f.groove([(1150, 60), (1163, 300), (1172, 514), (1205, 560)], HO)
    for q in ([(196, 275), (205, 172), (235, 152), (300, 147), (378, 152), (388, 180), (384, 330)], [(702, 300), (704, 185), (735, 160), (800, 152), (880, 149), (900, 190), (905, 330)], [(110, 402), (150, 470), (240, 558)], [(126, 400), (150, 560), (185, 690), (212, 850), (222, 962)], [(940, 440), (900, 480), (832, 522), (828, 700)], [(660, 420), (672, 600), (700, 700)], [(862, 775), (846, 880), (836, 962)]): f.groove(q, LF, 1.0, .9, .55)
    for x0, x1 in ((133, 320), (712, 903)): f.groove([(x0, 916), (x1, 916)], LF, .8, .7, .6)
    for a in ((195, 975), (775, 975)): f.groove([(a[0], 975), (a[0] - 4, 1080), (a[0] - 5, 1160)], LF, .9, .8, .5); f.groove([(a[0] + 72, 975), (a[0] + 74, 1080), (a[0] + 88, 1170)], LF, .9, .8, .5); f.groove([(a[0] - 60, 1230), (a[0] - 15, 1170), (a[0] + 45, 1160), (a[0] + 90, 1176), (a[0] + 118, 1236)], LF, .9, .8, .5)
    # back of the jacket
    b.groove([(552, 345), (553, 590), (556, 900), (556, 1240)], TB); b.stitch([(560, 610), (564, 900), (564, 1230)], TB)
    b.fill([(100, 60), (120, 160), (130, 240), (390, 470), (555, 592), (720, 470), (975, 225), (985, 160), (1000, 60)], TB, 3.4, 1.05, .8, .6); b.fill([(122, 160), (175, 165), (320, 295), (330, 330), (445, 440), (553, 562), (555, 590), (390, 468), (131, 238)], TB, .7, 1.22, .5, .15); b.fill([(985, 150), (930, 165), (795, 290), (780, 330), (660, 440), (557, 562), (556, 590), (720, 468), (974, 224)], TB, .7, 1.22, .5, .15)
    b.tape([(125, 430), (250, 512), (362, 584), (436, 862), (310, 1005)], TB, 8.5, .6, 1.24, curve=False); b.tape([(985, 430), (870, 508), (765, 580), (690, 880), (800, 1008)], TB, 8.5, .6, 1.24, curve=False); b.groove([(312, 1003), (290, 1062), (246, 1240), (192, 1410)], TB); b.groove([(800, 1006), (822, 1062), (856, 1180), (912, 1350)], TB)
    for q in ([(108, 1384), (300, 1464), (482, 1536)], [(640, 1536), (800, 1462), (985, 1370)]): b.groove(q, TB, .8, .6, .7); b.stitch(q, TB, 1.8)
    b.groove([(100, 125), (124, 170), (130, 300), (112, 420), (90, 490)], TB, 1.3, 1.6, .5, .9); b.groove([(985, 122), (976, 200), (981, 400), (1006, 492)], TB, 1.3, 1.6, .5, .9); b.groove([(-60, 358), (122, 346)], TB, .9); b.groove([(984, 330), (1160, 356)], TB, .9)
    for q in ([(1120, 452), (1200, 352), (1300, 266), (1402, 214)], [(1700, 190), (1770, 240), (1860, 322), (1966, 430)]): b.tape(q, LB, 7, .5, 1.2)
    for q in ([(1155, 440), (1215, 700), (1252, 962)], [(1966, 462), (1890, 760), (1868, 962)]): b.groove(q, LB, 1.0, .9, .55)
    for x0, x1 in ((1152, 1355), (1766, 1972)): b.groove([(x0, 916), (x1, 916)], LB, .8, .7, .6)
    for q in ([(1232, 975), (1238, 1100), (1232, 1215)], [(1890, 975), (1893, 1100), (1896, 1215)], [(1160, 1130), (1200, 1110), (1330, 1106)], [(1790, 1106), (1920, 1110), (1956, 1130)]): b.groove(q, LB, .9, .8, .5)
    return f, b
if __name__ == '__main__':
    T = tables(); f, b = artwork(); R = relief(); v = lambda a, lo, hi: (np.clip((a - lo) / (hi - lo), 0, 1) * 255).astype(np.uint8); cv2.imwrite('/home/claude/work/z/art.jpg', cv2.resize(np.concatenate([v(f.H, -2, 5), v(b.H, -2, 5)], 1), None, fx=.36, fy=.36, interpolation=cv2.INTER_AREA)); cv2.imwrite('/home/claude/work/z/rel.jpg', np.concatenate([v(R['fineF'], -1.4, 1.4), v(R['broadF'], -1.4, 1.4)], 1))
