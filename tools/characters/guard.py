"""Prague site guard: olive fatigues, plate vest with pouches, cap, radio, holster (reference 23, left figure)."""
import sys, os, numpy as np
from numba import njit, prange
from sculpt import *; import export
SHIRT, TROUSER, BOOT, SKIN, VEST, POUCH, BELT, CAP, HAIR, EYE, LIP, RADIO, SOLE, STRIPE, METAL, BROW = range(16); NP = 16
T = lambda *p: table(p)
Q_ = stack(T((.90, .160), (1.02, .150), (1.15, .150), (1.25, .166), (1.35, .186), (1.42, .192), (1.48, .174), (1.53, .108), (1.58, .08)), T((.90, .112), (1.02, .113), (1.15, .118), (1.25, .128), (1.35, .136), (1.42, .126), (1.48, .102), (1.53, .082), (1.58, .07)), T((.90, .130), (1.02, .113), (1.15, .108), (1.25, .116), (1.35, .126), (1.42, .124), (1.48, .112), (1.53, .088), (1.58, .07)),
  T((.10, .152), (.32, .145), (.53, .134), (.76, .118), (.88, .098), (.98, .088)), T((.10, .058), (.20, .066), (.32, .071), (.42, .073), (.53, .069), (.64, .080), (.76, .091), (.88, .099), (.98, .10)), T((.10, .062), (.20, .064), (.32, .066), (.42, .070), (.53, .084), (.64, .092), (.76, .100), (.86, .106), (.98, .108)), T((.10, .066), (.20, .072), (.32, .088), (.42, .087), (.53, .070), (.64, .086), (.76, .104), (.86, .126), (.98, .126)), T((.10, -.022), (.32, -.018), (.53, .010), (.76, .004), (.98, 0.)),
  T((.10, .082), (.18, .080), (.24, .072), (.34, .064), (.46, .058), (.56, .056), (.66, .046), (.71, .040)))
@njit(cache=True, fastmath=True)
def parts(x, y, z, Q, var, d):
    d[:] = 9.; axx = abs(x); yc = 1.4655
    if y > .92 and y < 1.62: # shirt
        a, bf, bb = lk(Q, 0, y), lk(Q, 1, y), lk(Q, 2, y); tr = sup(x, z, a, bf, bb, 2.45); top = 1.530 + .030 * ss(.16, .07, axx) - .016 * ss(.15, .24, axx); tr = smax(tr, y - top, .055)
        if axx > .06:
            hh = lk(Q, 8, axx); dz = z + .012 + .010 * ss(.2, .46, axx) - .016 * ss(.5, .7, axx); sl = sup(y - yc, dz, hh, hh, hh, 2.1); el = np.exp(-((axx - .46) / .08) ** 2); sl -= folds(axx * 30, y * 13 + z * 10, 3. + (x > 0)) * (.0028 + .0050 * el + .0030 * ss(.58, .69, axx)); sl = smax(sl, axx - .708, .010); sl = smax(sl, .06 - axx, .03); tr = smin(tr, sl, .055)
        tr -= folds(y * 22 + x * 8, x * 7 + z * 7, 9.) * .0034 * ss(1.18, 1.05, y); d[SHIRT] = smax(tr, 1.0 - y, .01)
        col = max(sup(x, z + .006, .076, .078, .076, 2.1), abs(y - 1.535) - .024); d[SHIRT] = min(d[SHIRT], col); cuff = max(sup(y - yc, z, .0405, .0405, .0405, 2.2), abs(axx - .692) - .017) if axx > .6 else 9.; d[SHIRT] = min(d[SHIRT], cuff)
        if x < 0: st = max(sup(y - yc, z + .016, .0715, .0715, .0715, 2.1), min(abs(axx - .292), abs(axx - .318)) - .0075); d[STRIPE] = max(st, z - .02) if y > yc - .03 else 9.
    if y > 1.08 and y < 1.60: # vest
        a, bf, bb = lk(Q, 0, y), lk(Q, 1, y), lk(Q, 2, y); v = sup(x, z, min(a, .178) + .019, bf + .024, bb + .022, 2.7); v = smax(v, 1.125 - y - .012 * ss(.05, .15, axx), .012); v = smax(v, y - 1.445, .018); arm = axx - (.180 - .060 * ss(1.30, 1.42, y)); v = smax(v, arm if y > 1.27 else -.05, .016); strap = max(abs(axx - .098) - .026, max(smax(sup(x, z, a, bf, bb, 2.45), y - 1.548, .05) - .016, 1.40 - y)); web = .0024 * (np.sin((y - 1.13) * 2 * np.pi / .036) > .1) * ss(1.27, 1.28, y) * ss(1.43, 1.42, y) * ss(.14, .13, axx); d[VEST] = min(v - web, strap)
        for i in range(4): px = (-.108, -.036, .036, .108)[i]; zz_ = .146 - 2.1 * px * px; an = -px * 2.6; qx, qz = rot2(x - px, z - zz_, an); p = rbox(qx, y, qz, 0., 1.196, .006, .0325, .050, .020, .006); fl = rbox(qx, y, qz, 0., 1.232, .009, .0342, .017, .0205, .005); st = rbox(qx, y, qz, 0., 1.205, .029, .006, .028, .0022, .001); d[POUCH] = min(d[POUCH], min(p, min(fl, st)))
        d[POUCH] = min(d[POUCH], rbox(x, y, z, 0., 1.305, -.152, .098, .098, .022, .012)); d[POUCH] = min(d[POUCH], rbox(x, y, z, 0., 1.372, -.158, .101, .030, .022, .008)); d[RADIO] = min(rbox(x, y, z, .104, 1.395, .158, .0215, .046, .0155, .005), seg(x, y, z, .116, 1.43, .156, .118, 1.545, .150, .0055, .0042)); d[RADIO] = min(d[RADIO], rbox(x, y, z, .101, 1.398, .174, .014, .016, .003, .001))
    if y < 1.10 and y > .13: # trousers with cargo pockets
        hp_ = smax(sup(x, z, .152 + .024 * ss(1.04, .90, y), .106 + .008 * ss(1.0, .9, y), .114 + .020 * ss(1.04, .9, y), 2.3), .845 - y, .05); lg = 9.
        for s in (-1., 1.):
            cx, a = lk(Q, 3, y), lk(Q, 4, y); q = sup(x * s - cx, z - lk(Q, 7, y), a, lk(Q, 5, y), lk(Q, 6, y), 2.15); k = np.exp(-((y - .52) / .11) ** 2); b = ss(.36, .20, y); q -= folds(y * 27 + x * 6 * s, (x * s - cx) * 11 + z * 9, 5. + s * 2) * (.0034 + .0055 * k + .0070 * b) + .005 * b; q = smax(q, y - .99, .04); pk = rbox(x * s, y, z, cx + a - .004 + .006, .700, -.002, .022, .082, .070, .014); fl = rbox(x * s, y, z, cx + a + .004, .768, -.002, .021, .021, .073, .008); lg = min(lg, min(smin(q, pk, .012), fl))
        t = smin(hp_, lg, .035); t = smax(t, .172 - y + .008 * np.sin(np.arctan2(z, axx - .15) * 2), .012); d[TROUSER] = smax(t, y - 1.07, .01)
        w = sup(x, z, .163, .117, .126, 2.3); d[BELT] = smax(w, abs(y - 1.040) - .0235, .004); d[METAL] = rbox(x, y, z, 0., 1.040, .120, .026, .021, .006, .004); d[BELT] = min(d[BELT], rbox(x, y, z, -.176, .945, .0, .020, .085, .036, .010)); d[BELT] = min(d[BELT], rbox(x, y, z, -.180, 1.030, -.012, .015, .036, .020, .008)); d[BELT] = min(d[BELT], rbox(x, y, z, .170, 1.020, .03, .022, .042, .030, .008)); d[BELT] = min(d[BELT], rbox(x, y, z, .160, 1.024, -.058, .020, .036, .024, .008)); d[BELT] = min(d[BELT], rbox(x, y, z, -.128, 1.02, .095, .026, .034, .020, .008))
    if y < .24:
        for s in (-1., 1.):
            px, pz = rot2(x * s - .152, z + .022, .20); top = .114 - .050 * ss(.03, .16, pz) - .010 * ss(.16, .20, pz); w = .046 + .012 * ss(-.03, .10, pz) - .016 * ss(.13, .215, pz); bx = abs(px + .004) - w; bz = abs(pz - .068) - .150; r = .037; hx, hz = max(bx + r, 0.), max(bz + r, 0.); fo = np.sqrt(hx * hx + hz * hz) - r + min(max(bx, bz) + r, 0.); fo = smax(fo, y - top, .032); sh = smax(sup(px, pz - .004, .053, .059, .061, 2.2), y - .232, .012); bo = smin(fo, sh, .045); lace = .0022 * np.sin(y * 330 + pz * 90) * ss(.022, .008, abs(px)) * ss(.0, .03, pz) * ss(.06, .09, y); bo -= lace; so = np.sqrt(hx * hx + hz * hz) - r - .0055 + min(max(bx, bz) + r, 0.); so = max(so, abs(y - .013) - .0145); tr2 = .004 * (np.sin(pz * 200) > .1) * (y < .004); d[BOOT] = min(d[BOOT], max(bo, .018 - y)); d[SOLE] = min(d[SOLE], so + tr2)
    if axx > .66 and y > 1.38 and y < 1.52: # bare hands
        p = rbox(axx, y, z, .770, yc, .004, .046, .0135, .040, .013); p = smin(p, sup(y - yc, z - .002, .0245, .029, .029, 2.2) if axx < .74 else 9., .02); p = smax(p, .690 - axx, .01)
        for i in range(4): zf = .032 - i * .0208; L = (.084, .094, .087, .066)[i]; xx = .811 - .004 * abs(i - 1.); p = smin(p, min(seg(axx, y, z, xx, yc, zf, xx + L * .5, yc - .003, zf * 1.05, .0100, .0092), seg(axx, y, z, xx + L * .5, yc - .003, zf * 1.05, xx + L, yc - .010, zf * 1.08, .0092, .0075)), .008)
        p = smin(p, seg(axx, y, z, .746, yc - .006, .032, .788, yc - .012, .066, .0140, .0120), .016); p = smin(p, seg(axx, y, z, .788, yc - .012, .066, .822, yc - .015, .080, .0118, .0092), .008); d[SKIN] = min(d[SKIN], p)
    if y > 1.46: # head
        n = seg(x, y, z, 0., 1.47, -.028, 0., 1.63, -.010, .0565, .0505); n = smin(n, seg(axx, y, z, .028, 1.50, .030, .052, 1.625, -.030, .012, .014), .025); h = ell(x, y, z, 0., 1.716, -.016, .0745, .096, .0965); f = ell(x, y, z, 0., 1.664, .024, .0545, .082, .0690); h = smin(h, f, .035); h = smin(h, ell(x, y, z, 0., 1.6065, .066, .0190, .0150, .0180), .028)
        h = smin(h, seg(axx, y, z, .052, 1.640, -.006, .020, 1.604, .056, .0150, .0120), .026); h = smin(h, ell(axx, y, z, .0435, 1.677, .056, .0165, .0110, .0180), .022); h = smin(h, ell(axx, y, z, .022, 1.7175, .0825, .0230, .0068, .0095), .014); ex, ey, ez = .0312, 1.6985, .0735; h = smax(h, -ell(axx, y, z, ex, ey - .001, .1000, .0165, .0088, .0150), .012)
        h = smin(h, seg(x, y, z, 0., 1.7085, .0880, 0., 1.6705, .1075, .0052, .0078), .012); h = smin(h, ell(axx, y, z, .0100, 1.6650, .0985, .0058, .0048, .0075), .007); h = smin(h, ell(x, y, z, 0., 1.6435, .0880, .0190, .0045, .0085), .008); h = smin(h, ell(x, y, z, 0., 1.6345, .0870, .0165, .0052, .0085), .008); h = smax(h, -(max(abs(y - 1.6392 + 2.2 * x * x) - .0006, max(axx - .0235, .07 - z))), .003); h = smax(h, -seg(x, y, z, 0., 1.657, .1030, 0., 1.648, .0985, .0028, .0028), .005)
        r_ = np.sqrt((axx - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2); up = ey + .0052 - 26. * (axx - ex - .001) ** 2; lo_ = ey - .0042 + 16. * (axx - ex) ** 2; lidd = max(abs(r_ - .0136) - .0013, min(up - y, y - lo_) if (y < up and y > lo_) else -.01); h = smin(h, max(lidd, .062 - z), .004); h = smin(h, n, .03); ear = ell(axx, y, z, .0765, 1.688, -.010, .0065, .0285, .0175); ear = smax(ear, -ell(axx, y, z, .0840, 1.690, -.006, .0060, .0190, .0105), .004); h = smin(h, ear, .008); d[SKIN] = min(d[SKIN], h); d[EYE] = r_ - .0126
        hr = max(ell(x, y, z, 0., 1.718, -.018, .0790, .0990, .0985), max(1.655 - y + .55 * (z + .03) * (z > -.03), z - .030 - .5 * max(0., y - 1.76))); 
        if var == 0:
            c = ell(x, y, z, 0., 1.729, -.010, .0845, .1010, .1045); c = smax(c, y - (1.8240 + .08 * z - 1.0 * z * z - 1.3 * x * x), .016); c = smax(c, 1.7300 - y - .06 * (z - .02), .005); c -= .0020 * (abs(y - 1.7395) < .009); u = np.sqrt((x / .068) ** 2 + ((z - .070) / .102) ** 2); by = 1.7405 - .30 * (z - .09) - 6.5 * x * x; br = max((u - 1.) * .06, max(abs(y - by) - .0026, .060 - z)); d[CAP] = min(c, br); d[HAIR] = max(hr, y - 1.742)
        else: d[HAIR] = hr - .0016 * vn(x * 160, y * 90, z * 160)
        d[RADIO] = min(d[RADIO], ell(x, y, z, -.0830, 1.690, .002, .007, .011, .011)); d[RADIO] = min(d[RADIO], seg(x, y, z, -.082, 1.672, .0, -.062, 1.560, -.045, .0022, .0022))
@njit(parallel=True, cache=True, fastmath=True)
def field(lo, nx, ny, nz, h, Q, var):
    o = np.empty((nx, ny, nz), np.float32)
    for i in prange(nx):
        d = np.empty(NP)
        for j in range(ny):
            for k in range(nz): parts(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h, Q, var, d); o[i, j, k] = d.min()
    return o
@njit(parallel=True, cache=True, fastmath=True)
def info(v, n, Q, var):
    r = np.empty(len(v), np.int32); ao = np.empty(len(v), np.float32)
    for i in prange(len(v)):
        d = np.empty(NP); parts(v[i, 0], v[i, 1], v[i, 2], Q, var, d); r[i] = np.argmin(d); s = 1.
        for h, w in ((.010, .35), (.026, .35), (.06, .35)): parts(v[i, 0] + n[i, 0] * h, v[i, 1] + n[i, 1] * h, v[i, 2] + n[i, 2] * h, Q, var, d); s -= w * max(0., 1. - max(0., d.min()) / h)
        ao[i] = max(.12, s)
    return r, ao
COL = np.array([(.105, .097, .060), (.098, .089, .057), (.030, .029, .028), (.44, .285, .20), (.070, .069, .045), (.084, .080, .052), (.026, .026, .027), (.088, .084, .055), (.035, .025, .018), (.42, .40, .38), (.33, .175, .14), (.022, .022, .024), (.018, .018, .019), (.50, .52, .55), (.07, .07, .075), (.035, .025, .018)]); RO = np.array([.80, .80, .46, .50, .72, .74, .50, .76, .60, .18, .42, .45, .75, .7, .35, .7]); PART = np.array(['torso', 'leg', 'leg', 'arm', 'torso', 'torso', 'leg', 'head', 'head', 'head', 'head', 'torso', 'leg', 'torso', 'leg', 'head']); WV = np.array([1, 1, 0, 0, .9, .9, .3, 1, 0, 0, 0, 0, 0, .5, 0, 0.])
def make(var, out, skin, hair):
    lo, hi, h = (-.955, -.008, -.235), (.955, 1.86, .26), .0042; vol = grid_eval(field, lo, hi, h, (Q_, var)); v, f = mesh_from(vol, lo, h); v, f = keep_big(v, f, 200); print('raw', len(f)); np.savez(f'{WORK}/{out}_hi.npz', v=v, f=f)
    def shade(v, n):
        r, ao = info(v.astype(np.float64), n.astype(np.float64), Q_, var); rgb = COL[r].copy(); x, y, z = v.T; ax = np.abs(x); sk = r == SKIN; hd = sk & (y > 1.55) & (ax < .12); rgb[sk] *= np.array(skin); S = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1); st = S(1.665, 1.640, y) * S(.0, .04, z) + S(1.66, 1.63, y) * S(.045, .055, ax); st = np.where(hd & (y > 1.575), np.clip(st, 0, 1), 0) * .42; rgb = rgb * (1 - st[:, None]) + st[:, None] * rgb * np.array([.50, .50, .56]); ck = np.exp(-((ax - .042) / .016) ** 2 - ((y - 1.668) / .018) ** 2) * hd; rgb = rgb * (1 + ck[:, None] * np.array([.12, -.06, -.06])); lid = np.exp(-((ax - .0312) / .017) ** 2 - ((y - 1.6985) / .0095) ** 2) * hd; rgb = rgb * (1 - .42 * lid[:, None]); lp = np.exp(-(x / .019) ** 4 - ((y - 1.6392) / .0062) ** 2) * hd * (z > .07); rgb = rgb * (1 - lp[:, None] * np.array([.18, .42, .36])); bw = (np.abs(y - 1.7180 + .16 * np.maximum(0, ax - .036)) < .0040) & (ax > .012) & (ax < .050) & (z > .055) & hd; rgb[bw] = np.array(hair) * 1.15; ey = r == EYE; ir = ey & (np.hypot(ax - .0312, y - 1.6985) < .0064); rgb[ir] = (.045, .04, .035); hh = np.isin(r, [HAIR, BROW]); rgb[hh] = np.array(hair); part = PART[r].astype(object); part[sk & (y > 1.47) & (ax < .15)] = 'head'; part[(r == RADIO) & (y > 1.55)] = 'head'; return rgb, RO[r], np.zeros(len(v)), np.zeros(len(v)), ao, part.astype(str), WV[r]
    def imp(v): x, y, z = v.T; ax = np.abs(x); w = np.ones(len(v)); w = np.where((y > 1.56) & (ax < .13), 26., w); w = np.where((y > 1.60) & (y < 1.74) & (z > .03) & (ax < .08), 90., w); w = np.where(ax > .71, 5., w); return w
    export.write(f'{OUT}/{out}.bin', out, [export.lod(v, f, c, f'g{var}{c}', shade, imp) for c in (28000, 8000, 2300)])
if __name__ == '__main__':
    OUT = sys.argv[1]; make(0, 'guard', (1, 1, 1), (.030, .021, .015)); make(1, 'guard2', (.62, .54, .50), (.012, .010, .009))
