"""Elias Ward / Wraith field outfit. Proportions, seams and creases follow the supplied T-pose sheet (reference 02)."""
import numpy as np, cv2, sys, os
from numba import njit, prange
from scipy import ndimage as ndi
from sculpt import *
REF = os.environ.get('BV_REF', '/home/claude/ref/ref02.jpg'); S = .002263; YB = 840.
JACKET, TROUSER, BOOT, GLOVE, HOOD, MASK, VISOR, BELT, HOLSTER, MARK, SOLE, AMBER, SHIRT, METAL = range(14)
im = cv2.imread(REF).astype(np.float32) / 255; g = im.mean(2); m = ndi.binary_closing(g < .44, iterations=2); lab, n = ndi.label(m); sz = ndi.sum(m, lab, range(1, n + 1)); bg = np.argsort(-sz)[:2] + 1
masks = [ndi.binary_fill_holes(lab == b) for b in bg]; masks.sort(key=lambda k: np.where(k)[1].mean()); A, B = masks; cxA, cxB = [.5 * (np.where(k)[1].min() + np.where(k)[1].max()) for k in (A, B)]
def interval(k, cx, y):  # interval nearest the centre line in a row (metres)
    r = k[int(round(YB - y / S))].astype(int); d = np.diff(np.concatenate([[0], r, [0]])); s, e = np.where(d == 1)[0] - cx, np.where(d == -1)[0] - cx; return [(a * S, b * S) for a, b in zip(s, e) if b - a > 5]
ys = np.linspace(.84, 1.33, 90); ta, tc = [], []
for y in ys: iv = max(interval(A, cxA, y), key=lambda q: q[1] - q[0]); ib = max(interval(B, cxB, y), key=lambda q: q[1] - q[0]); a = .5 * ((iv[1] - iv[0]) / 2 + (ib[1] - ib[0]) / 2); ta.append(a); tc.append(.5 * (iv[0] + iv[1]))
ta = ndi.gaussian_filter1d(np.array(ta), 2); tc = ndi.gaussian_filter1d(np.array(tc), 3)
TA = table(list(zip(ys, ta)) + [(1.38, .198), (1.43, .200), (1.48, .180), (1.53, .120), (1.58, .085)])
ly = np.linspace(.10, .80, 110); lc, la = [], []
for y in ly: iv = [q for q in interval(A, cxA, y) if q[1] > .05][-1]; ib = [q for q in interval(B, cxB, y) if q[0] < -.05][0]; lc.append(.5 * (.5 * (iv[0] + iv[1]) - .5 * (ib[0] + ib[1]))); la.append(.25 * ((iv[1] - iv[0]) + (ib[1] - ib[0])))
LC = table(list(zip(ly, ndi.gaussian_filter1d(np.array(lc), 2))) + [(.88, .098), (.98, .088)]); LA = table(list(zip(ly, ndi.gaussian_filter1d(np.array(la), 1.5))) + [(.88, .094), (.98, .098)])
ax = np.linspace(.27, .70, 100); ay, ah = [], []
for x in ax:
    q = []
    for s in (-1, 1): c = A[:, int(round(cxA + s * x / S))]; w = np.where(c)[0]; w = w[(w > 150) & (w < 240)]; q.append(((YB - w.max()) * S, (YB - w.min()) * S))
    ay.append(np.mean(q)); ah.append(np.mean([b - a for a, b in q]) / 2)
AY = table([(.10, 1.440), (.16, 1.452), (.21, 1.462)] + list(zip(ax, ndi.gaussian_filter1d(np.array(ay), 3)))); AH = table([(.10, .080), (.16, .080), (.21, .072)] + list(zip(ax, ndi.gaussian_filter1d(np.array(ah), 2))))
lum = cv2.GaussianBlur(np.where(A | B, g, 0), (0, 0), 1.4); wm = cv2.GaussianBlur((A | B).astype(np.float32), (0, 0), 1.4); lum = np.where(A | B, lum / np.maximum(wm, 1e-3), 0)
def hp(l, s): k = (A | B).astype(np.float32); return np.where(A | B, l - cv2.GaussianBlur(l * k, (0, 0), s) / np.maximum(cv2.GaussianBlur(k, (0, 0), s), 1e-3), 0)
D = np.clip(hp(lum, 15) / .05, -1.6, 1.6); D = cv2.GaussianBlur(D, (0, 0), 1.6).astype(np.float64)
T = lambda *p: table(p); BF = T((.84, .120), (.95, .120), (1.05, .112), (1.15, .110), (1.25, .124), (1.35, .137), (1.42, .130), (1.48, .108), (1.53, .090), (1.58, .082)); BB = T((.84, .150), (.95, .150), (1.05, .126), (1.15, .110), (1.25, .120), (1.35, .131), (1.42, .130), (1.48, .118), (1.53, .098), (1.58, .085))
LF = T((.10, .060), (.20, .058), (.32, .062), (.42, .068), (.53, .086), (.64, .092), (.76, .100), (.86, .106), (.98, .108)); LB = T((.10, .064), (.20, .068), (.32, .086), (.42, .086), (.53, .070), (.64, .086), (.76, .104), (.86, .128), (.98, .128)); LZ = T((.10, -.022), (.32, -.018), (.53, .010), (.76, .004), (.98, 0.))
HF = T((-.24, .980), (-.197, .979), (-.143, 1.030), (-.063, 1.069), (.016, 1.058), (.061, 1.199), (.129, .939), (.2025, .973), (.24, .985)); HB = T((-.24, 1.0), (-.20, .998), (-.052, .905), (-.0057, 1.066), (.0335, .905), (.207, .996), (.24, 1.0))
HA = T((1.48, .120), (1.53, .112), (1.57, .124), (1.60, .132), (1.643, .135), (1.69, .129), (1.735, .113), (1.775, .094), (1.81, .070), (1.838, .044), (1.858, .014))
HZF = T((1.48, .098), (1.53, .124), (1.57, .141), (1.61, .146), (1.65, .143), (1.69, .144), (1.73, .150), (1.765, .155), (1.795, .140), (1.825, .092), (1.845, .045), (1.858, .012)); HZB = T((1.48, .104), (1.53, .114), (1.58, .130), (1.63, .146), (1.69, .154), (1.75, .147), (1.80, .118), (1.835, .078), (1.858, .02))
@njit(cache=True, fastmath=True)
def parts(x, y, z, Q, D, cA, cB, d):
    d[:] = 9.; axx = abs(x); wf = ss(-.05, .05, z); 
    def im(k): # crease height from the reference, front/back blended round the sides
        v = YB - y / S; return (tex(D, cA + x / S, v) * wf + tex(D, cB - x / S, v) * (1 - wf)) * k * (.35 + .65 * abs(2 * wf - 1))
    # ---- jacket
    if y > .86 and y < 1.62:
        a, bf, bb = lk(Q, 0, y), lk(Q, 1, y), lk(Q, 2, y); tr = sup(x, z, a, bf, bb, 2.45); top = 1.532 + .030 * ss(.16, .07, axx) - .018 * ss(.15, .24, axx); tr = smax(tr, y - top, .055)
        if axx > .06:
            yc, hh = lk(Q, 8, axx), lk(Q, 9, axx); dz = z + .012 + .010 * ss(.2, .46, axx) - .016 * ss(.5, .7, axx); hd = hh * (1.02 - .08 * ss(.3, .6, axx)); sl = sup(y - yc, dz, hh, hd, hd, 2.1); el = np.exp(-((axx - .46) / .07) ** 2); sl += -folds(axx * 34, y * 14 + z * 9, 3.) * (.0016 + .0032 * el + .0022 * ss(.6, .7, axx)); sl = smax(sl, axx - .716, .012); sl = smax(sl, .06 - axx, .03); tr = smin(tr, sl, .055)
        if z < 0: tr -= .0055 * ss(-.004, .004, y - 1.363 - .886 * axx) * ss(.235, .21, axx) * ss(1.60, 1.57, y) * ss(-.02, -.06, z)
        he = lk(Q, 10, x) * wf + lk(Q, 11, x) * (1 - wf); hem = he - y; fl = ss(.10, .0, y - he); tr -= .006 * fl; tr = smax(tr, hem, .006); band = ss(.028, .024, y - he); tr -= .0016 * band
        d[0] = tr - im(.0042)
        if x > .15 and x < .30 and y > 1.44: # twin amber strokes over the left shoulder
            q = x - .214 - .30 * (z + .012); sb = min(abs(q), abs(q - .0205)) - .0042; d[11] = min(d[11], max(max(sl - .0022, sb), abs(z + .012) - .052))
        cuff = max(sup(y - lk(Q, 8, axx), z - .004, .0415, .0405, .0405, 2.2), abs(axx - .700) - .014) if axx > .6 else 9.; d[0] = min(d[0], smax(cuff, cuff, .001))
    # ---- shirt / waist under the open jacket
    if y > 1.0 and y < 1.30: d[12] = smax(sup(x, z, .148, .098, .10, 2.3), y - 1.28, .02)
    # ---- trousers
    if y < 1.12 and y > .13:
        hp_ = smax(sup(x, z, .148 + .026 * ss(1.06, .90, y), .104 + .008 * ss(1.0, .9, y), .112 + .022 * ss(1.04, .9, y), 2.3), .845 - y, .05); lg = 9.
        for s in (-1., 1.):
            cx, a = lk(Q, 3, y), lk(Q, 4, y); q = sup(x * s - cx, z - lk(Q, 7, y), a, lk(Q, 5, y), lk(Q, 6, y), 2.15); k = np.exp(-((y - .52) / .10) ** 2); b = ss(.34, .20, y); q -= folds(y * 30 + x * 6 * s, (x * s - cx) * 12 + z * 9, 5. + s) * (.0014 + .0038 * k + .0052 * b) + .004 * b; lg = min(lg, smax(q, y - .99, .04))
        t = smin(hp_, lg, .035); t = smax(t, .172 - y + .008 * np.sin(np.arctan2(z, axx - .15) * 2), .012); t = smax(t, y - 1.10, .01); d[1] = t - im(.0044)
    # ---- belt, holster rig
    if y > .7 and y < 1.12:
        w = sup(x, z, .1525, .1085, .117, 2.3); d[7] = smax(w, abs(y - 1.067) - .0195, .004); d[13] = rbox(x, y, z, .044, 1.067, .112, .030, .022, .008, .005)
        cx, a = lk(Q, 3, y), lk(Q, 4, y); q = sup(-x - cx, z - lk(Q, 7, y), a, lk(Q, 5, y), lk(Q, 6, y), 2.15); st = max(q - .0055, abs(y - .815 - .10 * (-x - .12)) - .017); st = min(st, max(q - .005, abs(y - .755 - .08 * (-x - .12)) - .011)); d[7] = min(d[7], st); d[7] = min(d[7], rbox(x, y, z, -.181, .985, -.004, .006, .085, .019, .004))
        x2, y2 = rot2(x + .204, y - .845, -.045); hb = rbox(x2, y2, z, 0., 0., .004, .0215, .098, .039, .010); hb = smax(hb, -rbox(x2, y2, z, 0., .075, .03, .035, .045, .016, .008), .004); d[8] = min(hb, rbox(x2, y2, z, .016, -.02, .0, .012, .05, .046, .006))
    # ---- boots
    if y < .24:
        for s in (-1., 1.):
            px, pz = x * s - .152, z + .022; px, pz = rot2(px, pz, .20); top = .112 - .052 * ss(.03, .16, pz) - .012 * ss(.16, .20, pz); w = .044 + .012 * ss(-.03, .10, pz) - .018 * ss(.13, .215, pz); c = .068; q = max(abs(px) - w, 0.); f = np.sqrt((px / w) ** 2 * .0 + 0.) ; bx = abs(px + .004) - w; bz = abs(pz - c) - .148; r = .036; hx, hz = max(bx + r, 0.), max(bz + r, 0.); fo = np.sqrt(hx * hx + hz * hz) - r + min(max(bx, bz) + r, 0.); fo = smax(fo, y - top, .035); sh = smax(sup(px, pz - .004, .0505, .056, .058, 2.2), y - .232, .012); bo = smin(fo, sh, .045); bo -= .0012 * np.sin(y * 260) * ss(.02, .06, pz) * ss(.05, .08, y) * ss(.16, .12, y); so = np.sqrt(hx * hx + hz * hz) - r - .0045 + min(max(bx, bz) + r, 0.); so = max(so, abs(y - .012) - .0135); tread = .004 * (np.sin(pz * 210) > .2) * (y < .004); d[2] = min(d[2], max(bo, .018 - y)); d[10] = min(d[10], so + tread)
    # ---- gloves
    if axx > .66 and y > 1.38 and y < 1.52:
        yc = 1.4655; p = rbox(axx, y, z, .772, yc, .004, .048, .0155, .043, .014); p = smin(p, sup(y - yc, z - .002, .030, .034, .034, 2.2) if axx < .74 else 9., .02); p = smax(p, .705 - axx, .01)
        for i in range(4): zf = .034 - i * .0222; L = (.088, .099, .092, .070)[i]; xx = .815 - .004 * abs(i - 1.); f = min(seg(axx, y, z, xx, yc, zf, xx + L * .5, yc - .003, zf * 1.05, .0118, .0106), seg(axx, y, z, xx + L * .5, yc - .003, zf * 1.05, xx + L, yc - .010, zf * 1.08, .0106, .0088)); p = smin(p, f, .009)
        p = smin(p, seg(axx, y, z, .748, yc - .006, .034, .790, yc - .012, .069, .0155, .0135), .018); p = smin(p, seg(axx, y, z, .790, yc - .012, .069, .826, yc - .015, .083, .0132, .0105), .008); p = smin(p, rbox(axx, y, z, .800, yc + .012, .004, .012, .010, .036, .008), .006); d[3] = p
    # ---- hood, collar, mask, visor
    if y > 1.44:
        a, zf, zb = lk(Q, 12, y), lk(Q, 13, y), lk(Q, 14, y); o = sup(x, z, a, zf, zb, 2.12); o = smax(o, y - 1.858, .03); o = smax(o, 1.505 - y - .02 * ss(.0, .1, abs(z)), .02); o -= folds(y * 26 - z * 8, x * 9, 11.) * .0040 * ss(1.72, 1.58, y) * ss(.10, -.03, z) + folds(z * 14 + y * 7, axx * 12, 2.) * .0018; o -= .0052 * folds(y * 21 + x * 5, z * 8 + x * 6, 17.) * ss(1.635, 1.57, y) * ss(.0, .06, z); o -= .0045 * ss(-.003, .003, x * .42 + (y - 1.575)) * ss(.05, .09, z) * ss(1.62, 1.60, y); o -= im(.0042) * ss(.03, -.04, z) + .0012 * np.exp(-(x / .0025) ** 2) * ss(1.7, 1.8, y)
        inn = sup(x, z, a - .0130, zf - .010, zb - .018, 2.12); inn = smax(inn, y - 1.826, .03); inn = smax(inn, 1.588 - y, .02); oy = y - 1.686; ow = .1035 - .030 * ss(-.02, -.10, oy) - .012 * ss(.03, .09, oy); u = np.sqrt((x / ow) ** 2 + (oy / (.093 if oy > 0 else .088 + .012 * x / .1)) ** 2); tun = smax((u - 1) * .085, .0 - z, .03); d[4] = smax(o, -smin(inn, tun, .012), .007); lip = max(abs((u - 1) * .085 - .013) - .013, abs(o + .001) - .0034); d[4] = min(d[4], lip if z > .01 else 9.)
        hd = ell(x, y, z, 0., 1.725, -.012, .080, .104, .098); hd = smin(hd, ell(x, y, z, 0., 1.668, .026, .064, .082, .074), .035); hd = smin(hd, ell(x, y, z, 0., 1.618, .052, .038, .030, .038), .03); hd = smin(hd, seg(x, y, z, 0., 1.700, .094, 0., 1.668, .099, .008, .0125), .034); hd = smin(hd, seg(x, y, z, 0., 1.50, -.02, 0., 1.63, .0, .068, .060), .03); hd -= folds(y * 24 + x * 5, z * 9 + 2, 6.) * .0022 * ss(1.67, 1.61, y); d[5] = hd
        no = .011 * np.exp(-(x / .013) ** 2); vy = abs(y - 1.7155 - no * .45) - (.0215 - no * .45); v = sup(x, z - .006, .0815, .1055, .10, 2.35); d[6] = max(max(abs(v) - .0035, vy), .012 - z); fr = max(max(abs(v) - .0055, abs(vy + .001) - .0026), .008 - z); d[7] = min(d[7], fr); d[7] = min(d[7], max(max(abs(v + .001) - .003, abs(y - 1.716) - .013), z - .016)); d[11] = 9.
        by = 1.535; bz = -.1215 - .10 * (y - by) * 0 + .16 * (y - by) * (y > by); d[9] = rbox(x, y, z, -.0055, by - .012, bz, .0168, .047, .0085, .006); d[9] = min(d[9], rbox(x, y, z, -.0055, by + .048, bz + .012, .0135, .030, .006, .003)); d[11] = min(d[11], rbox(x, y, z, -.0055, 1.522, bz - .0086, .0040, .0165, .0024, .001))
@njit(parallel=True, cache=True, fastmath=True)
def field(lo, nx, ny, nz, h, Q, D, cA, cB):
    o = np.empty((nx, ny, nz), np.float32)
    for i in prange(nx):
        d = np.empty(14)
        for j in range(ny):
            for k in range(nz): parts(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h, Q, D, cA, cB, d); o[i, j, k] = d.min()
    return o
@njit(parallel=True, cache=True, fastmath=True)
def info(v, n, Q, D, cA, cB):  # region and sdf occlusion per vertex
    r = np.empty(len(v), np.int32); ao = np.empty(len(v), np.float32)
    for i in prange(len(v)):
        d = np.empty(14); parts(v[i, 0], v[i, 1], v[i, 2], Q, D, cA, cB, d); r[i] = np.argmin(d); s = 1.
        for h, w in ((.012, .35), (.03, .35), (.07, .35)): parts(v[i, 0] + n[i, 0] * h, v[i, 1] + n[i, 1] * h, v[i, 2] + n[i, 2] * h, Q, D, cA, cB, d); s -= w * max(0., 1. - max(0., d.min()) / h)
        ao[i] = max(.12, s)
    return r, ao
ARGS = (stack(TA, BF, BB, LC, LA, LF, LB, LZ, AY, AH, HF, HB, HA, HZF, HZB), D, float(cxA), float(cxB))
if __name__ == '__main__':
    h = float(sys.argv[1]) if len(sys.argv) > 1 else .0045; bust = len(sys.argv) > 2 and sys.argv[2] == 'bust'; lo, hi = ((-.36, 1.22, -.235), (.36, 1.87, .255)) if bust else ((-.97, -.008, -.235), (.97, 1.87, .255)); vol = grid_eval(field, lo, hi, h, ARGS); v, f = mesh_from(vol, lo, h); v, f = keep_big(v, f, 300); print('raw', len(v), len(f)); np.savez(WORK + ('/ward_bust.npz' if bust else '/ward_hi.npz'), v=v, f=f)
