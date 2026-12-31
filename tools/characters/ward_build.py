"""Builds Ward's game mesh and projected material maps."""
import sys, numpy as np, cv2, os
import ward as W; from ward import *; import export; from preview import rast
OUT = sys.argv[1]; hi = np.load(WORK + '/ward_hi.npz'); v, f = hi['v'], hi['f']
COL = {JACKET: (.050, .051, .057), TROUSER: (.043, .044, .049), BOOT: (.030, .030, .032), GLOVE: (.032, .032, .035), HOOD: (.050, .051, .057), MASK: (.020, .020, .023), VISOR: (.012, .011, .010), BELT: (.040, .040, .043), HOLSTER: (.036, .036, .039), MARK: (.030, .030, .033), SOLE: (.022, .022, .023), AMBER: (1., .50, .10), SHIRT: (.020, .020, .023), METAL: (.10, .10, .11)}
RO = {JACKET: .62, TROUSER: .70, BOOT: .42, GLOVE: .48, HOOD: .62, MASK: .85, VISOR: .07, BELT: .55, HOLSTER: .42, MARK: .40, SOLE: .7, AMBER: .5, SHIRT: .85, METAL: .34}
PART = {JACKET: 'coat', TROUSER: 'leg', BOOT: 'leg', GLOVE: 'arm', HOOD: 'hood', MASK: 'head', VISOR: 'head', BELT: 'leg', HOLSTER: 'leg', MARK: 'torso', SOLE: 'leg', AMBER: 'head', SHIRT: 'torso', METAL: 'leg'}
def shade(v, n):
    r, ao = info(v.astype(np.float64), n.astype(np.float64), *ARGS); up = v[:, 1] > 1.6; rgb = np.array([COL[i] for i in range(14)])[r]; ro = np.array([RO[i] for i in range(14)])[r]; pj = np.isin(r, [JACKET, TROUSER, HOOD, BELT, HOLSTER, METAL, BOOT]).astype(float); em = np.where(r == AMBER, np.where((v[:, 0] > .12), .62, 5.5), 0.); wv = np.array([1, 1, .15, .25, 1, 1, 0, .4, .1, .1, 0, 0, 1, 0.])[r]; part = np.array([PART[i] for i in range(14)], dtype=object)[r]; part = np.where((r == AMBER) & ~up, 'torso', part); part = np.where((r == BELT) & up, 'head', part); return rgb, ro, pj, em, ao, part.astype(str), wv
# ---- maps: 2048x1024, left half = front view, right half = back view
N = 1024; X0, X1, Y0, Y1 = -1., 1., -.02, 1.90; n = vnormals(v, f); sx, sy = N / (X1 - X0), N / (Y1 - Y0); al, nm = [], []
for side in (0, 1):
    s = 1 if side == 0 else -1; p = np.stack([(v[:, 0] * s - X0) * sx, (Y1 - v[:, 1]) * sy, -v[:, 2] * s], 1); z, o = rast(p.astype(np.float64), n.astype(np.float64), f, N, N); hit = z < 1e8; o /= np.maximum(np.linalg.norm(o, axis=2, keepdims=True), 1e-6)
    yy, xx = np.mgrid[0:N, 0:N]; mx, my = X0 + (xx + .5) / sx, Y1 - (yy + .5) / sy; cx = cxA if side == 0 else cxB; U, V_ = (cx + mx / S).astype(np.float32), (YB - my / S).astype(np.float32); smp = lambda a: cv2.remap(a.astype(np.float32), U, V_, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    k = (A if side == 0 else B).astype(np.float32); ke = cv2.erode(k, np.ones((3, 3))); lin = np.power(np.clip(im[..., ::-1], 0, 1), 2.2); L = lin.mean(2); bl = lambda a, q: cv2.GaussianBlur(a * ke, (0, 0), q) / np.maximum(cv2.GaussianBlur(ke, (0, 0), q), 1e-3); big = bl(L, 24); flat = np.clip(L / np.maximum(big, .004), .35, 2.6); sat = lin.max(2) - lin.min(2); amb = (sat > .12) & (lin[..., 0] > .22); amb = cv2.dilate(amb.astype(np.uint8), np.ones((2, 2))).astype(np.float32); flat = np.where(amb > 0, 1, flat)
    det = np.where(k > 0, g, 0); fine = np.where(ke > 0, det - bl(det, 4.0), 0); fine = np.where(amb > 0, 0, np.clip(fine, -.12, .12)); H = cv2.GaussianBlur(smp(fine), (0, 0), .7) * 26; gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * .5; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * .5
    ms = cv2.GaussianBlur(smp(ke), (0, 0), 1.); wA = np.clip(ms * 1.6 - .55, 0, 1); F = smp(flat) * wA + (1 - wA); base = np.array(COL[JACKET]) * 1.0; a = np.clip(F, .4, 2.2)[..., None] ** .85 * base; am = np.clip(smp(amb) * 1.3, 0, 1)[..., None] * (hit[..., None]); a = a * (1 - am) + am * np.array([.92, .43, .045])
    nx, ny, nz = o[..., 0] * s, o[..., 1], np.abs(o[..., 2]); nx = nx - gx * wA * nz; ny = ny + gy * wA * nz  # screen-space bump added to the sculpted normal
    q = np.sqrt(nx * nx + ny * ny + nz * nz + 1e-9); nx, ny = nx / q * s, ny / q; ro = np.clip(.63 - (F - 1) * .22, .3, .85); ro = np.where(am[..., 0] > .5, .4, ro); wh = hit.astype(np.float32)
    def grow(c):
        c = c * wh[..., None]; w = wh.copy()
        for q2 in (3, 7, 15, 31): b = cv2.blur(c, (q2, q2)); bw = cv2.blur(w, (q2, q2)); e = (w < .5) & (bw > 1e-3); c[e] = (b[e] / bw[e][:, None]); w[e] = 1
        return c
    al.append(grow(a.astype(np.float32))); nm.append(grow(np.dstack([nx * .5 + .5, ny * .5 + .5, ro]).astype(np.float32)))
AL = np.concatenate(al, 1); NM = np.concatenate(nm, 1); NM[NM.sum(2) == 0] = (.5, .5, .62); from PIL import Image
Image.fromarray((np.clip(np.power(np.clip(AL, 0, 1) , 1 / 2.2), 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + '/ward_a.webp', quality=90, method=6); Image.fromarray((np.clip(NM, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + '/ward_n.webp', quality=92, method=6)
def imp(v): x, y, z = v.T; ax = np.abs(x); w = np.ones(len(v)); w = np.where((y > 1.56) & (z > .0) & (ax < .14), 12., w); w = np.where(ax > .71, 4., w); return w
export.write(OUT + '/ward.bin', 'ward', [export.lod(v, f, c, f'w{c}', shade, imp) for c in (32000, 10000, 2800)], dict(proj=[X0, X1, Y0, Y1]))
