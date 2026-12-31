"""Ward's build driver: gathers inputs, runs the C++ sculptor, fits the outline to the sheet, bakes and exports."""
import os, sys, struct, subprocess, numpy as np, cv2, warnings; warnings.filterwarnings('ignore')
from scipy import ndimage as ndi
import sheet as S, hood, facemap as FM
WORK = os.environ.get('BV_WORK', '/home/claude/work/ch'); T = S.lut
def read(fn):
    d = open(fn, 'rb').read(); o = {}; i = 0
    while i < len(d): nm = d[i:i + 24].split(b'\0')[0].decode(); ty, c, n = struct.unpack('<iii', d[i + 24:i + 36]); i += 36; dt = ('<f4', '<i4', 'u1')[ty]; k = c * n; o[nm] = np.frombuffer(d, dt, k, i).reshape(n, c) if c > 1 else np.frombuffer(d, dt, k, i); i += k * (1 if ty == 2 else 4)
    return o
def stretch(R):  # cloth pulled taut from the nose to the chin and across the cheeks
    R = R.copy(); y0, y1 = [int(np.argmin(np.abs(FM.YY - q))) for q in (-22, -121)]; ay = np.arange(y0, y1 + 1)
    for j in range(FM.NT):
        a = abs(np.degrees(FM.TH[j]))
        if a > 78: continue
        c = R[y0:y1 + 1, j]; h = []
        for i in range(len(c)):
            while len(h) > 1 and (c[h[-1]] - c[h[-2]]) * (i - h[-2]) <= (c[i] - c[h[-2]]) * (h[-1] - h[-2]): h.pop()
            h.append(i)
        e = np.interp(np.arange(len(c)), h, c[h]); w = FM.sst(78, 50, a) * .92; R[y0:y1 + 1, j] = c + (e - c) * w
    jr = np.where(np.abs(np.degrees(FM.TH)) < 62)[0]; X = np.sin(FM.TH[jr]); Z = np.cos(FM.TH[jr])
    for i in range(int(np.argmin(np.abs(FM.YY + 16))), y1):  # and sideways
        x, z = R[i, jr] * X, R[i, jr] * Z; h = []
        for k in range(len(x)):
            while len(h) > 1 and (z[h[-1]] - z[h[-2]]) * (x[k] - x[h[-2]]) <= (z[k] - z[h[-2]]) * (x[h[-1]] - x[h[-2]]): h.pop()
            h.append(k)
        zz = np.interp(x, x[h], z[h]); e = np.hypot(x, zz); w = .55 * FM.sst(-16, -34, FM.YY[i]); R[i, jr] += (e - R[i, jr]) * w
    return R
def inputs(hs=(900, 640)):
    D = S.tables(); f, b = S.artwork(); R = S.relief(); D.update(R); D['artLF'], D['artLB'], D['artHF'], D['artHB'], D['toneAF'], D['toneAB'], D['metF'], D['metB'] = [cv2.GaussianBlur(q, (0, 0), 1.5 / S.MMP) for q in (f.H, b.H)] + [q - cv2.GaussianBlur(q, (0, 0), 1.5 / S.MMP) for q in (f.H, b.H)] + [f.T, b.T, f.M, b.M]
    D['BF'] = T([(.84, .124), (.95, .122), (1.05, .113), (1.15, .110), (1.25, .121), (1.35, .131), (1.42, .127), (1.48, .108), (1.53, .090), (1.62, .080)]); D['BB'] = T([(.84, .156), (.95, .150), (1.05, .128), (1.15, .111), (1.25, .117), (1.35, .126), (1.42, .126), (1.48, .117), (1.53, .100), (1.62, .085)])
    D['LF'] = T([(.10, .058), (.17, .056), (.24, .061), (.32, .063), (.42, .067), (.50, .082), (.555, .086), (.64, .091), (.76, .100), (.86, .107), (.98, .109)]); D['LB'] = T([(.10, .062), (.17, .061), (.24, .068), (.32, .084), (.38, .088), (.45, .079), (.53, .069), (.64, .084), (.76, .104), (.86, .128), (.98, .129)]); D['LZ'] = T([(.10, -.020), (.17, -.020), (.32, -.016), (.53, .008), (.76, .004), (.98, 0.)])
    D['HD'] = T([(.05, .098), (.10, .096), (.15, .091), (.20, .085), (.25, .076), (.30, .069), (.38, .0625), (.46, .0585), (.55, .053), (.63, .0465), (.70, .0405), (.74, .0395)])
    D['HF'] = S.tab(*np.array([(-.24, .975), (-.197, .980), (-.156, 1.030), (-.070, 1.067), (.0, 1.057), (.0095, 1.058), (.058, 1.208), (.131, .9355), (.2037, .973), (.24, .985)]).T, n=700); D['HB'] = S.tab(*np.array([(-.24, .985), (-.207, .978), (-.0532, .904), (-.0066, 1.067), (.0328, .904), (.2048, .9745), (.24, .985)]).T, n=700)
    r = FM.smap(FM.WARD); r = ndi.gaussian_filter(r, (3, 3), mode=('nearest', 'wrap')); r1, _ = FM.features(r, dict(lip=.3, frown=.4, fold=.5, bag=.3)); r1 = ndi.gaussian_filter(stretch(r1), (2, 16), mode=('nearest', 'wrap')); lo = FM.sst(-100, -125, FM.YY)[:, None]; r1 = ndi.gaussian_filter(r1, (9, 9), mode=('nearest', 'wrap')) * (1 - lo) + ndi.gaussian_filter(r1, (22, 24), mode=('nearest', 'wrap')) * lo; D['face'] = np.concatenate([r1, r1[:, :1]], 1)
    for nm, m in zip(('hoodL', 'hoodR'), hood.build(*hs)): D[nm + 'p'], D[nm + 'f'], D[nm + 'r'], D[nm + 't'] = m[0], m[1].astype(np.float32), m[2][:, None], m[3][:, None]
    return D
from numba import njit
@njit(cache=True, fastmath=True)
def silh(p, f, W, H):
    o = np.zeros((H, W), np.uint8)
    for t in range(len(f)):
        a, b, c = f[t]; ax, ay, bx, by, cx, cy = p[a, 0], p[a, 1], p[b, 0], p[b, 1], p[c, 0], p[c, 1]; ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if abs(ar) < 1e-9: continue
        for y in range(max(0, int(min(ay, by, cy))), min(H - 1, int(max(ay, by, cy)) + 1) + 1):
            for x in range(max(0, int(min(ax, bx, cx))), min(W - 1, int(max(ax, bx, cx)) + 1) + 1):
                w1 = ((x + .5 - ax) * (cy - ay) - (y + .5 - ay) * (cx - ax)) / ar; w2 = ((bx - ax) * (y + .5 - ay) - (by - ay) * (x + .5 - ax)) / ar
                if w1 >= -1e-6 and w2 >= -1e-6 and w1 + w2 <= 1 + 1e-6: o[y, x] = 1
    return o
def outline(v, f, q=2): p = np.stack([(S.HW + v[:, 0] / S.S) * q, (S.YB - v[:, 1] / S.S) * q], 1).astype(np.float64); return silh(p, f, 2 * S.HW * q, S.TM.shape[0] * q) > 0
def iou(a, b): return (a & b).sum() / max(1, (a | b).sum())
def report(v, f, tag=''):
    o = outline(v, f, 1); y = lambda a, b: slice(a, b); print('%-10s agreed %.3f | front %.3f | rear %.3f |' % (tag, iou(o, S.TM), iou(o, S.mf), iou(o, S.mb)), ' '.join('%s %.3f' % (n, iou(o[a:b], S.TM[a:b])) for n, a, b in (('hood', 0, 130), ('arms', 130, 220), ('torso', 220, 430), ('legs', 430, 760), ('boots', 760, 850)))); return o
def warp(v, f, prev=None, q=2):  # smooth in-plane field that moves the sculpt's outline onto the sheet's outline
    o = outline(v, f, q); t = cv2.resize(S.ST.astype(np.float32), None, fx=q, fy=q, interpolation=cv2.INTER_CUBIC) * q; H, W = o.shape; cs, _ = cv2.findContours(o.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); gy, gx = np.gradient(cv2.GaussianBlur(t, (0, 0), 2)); so = cv2.GaussianBlur(ndi.distance_transform_edt(~o) - ndi.distance_transform_edt(o), (0, 0), 1.5).astype(np.float32); ny, nx = np.gradient(so); w = np.zeros((H, W), np.float32); U = np.zeros((H, W, 2), np.float32)
    for c in cs:
        c = c[:, 0]
        if len(c) < 60: continue
        x, y = c[:, 0], c[:, 1]; d = t[y, x]; n = np.stack([gx[y, x], gy[y, x]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-6; m = np.stack([nx[y, x], ny[y, x]], 1); m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-6; ok = ((n * m).sum(1) > .45) & (np.abs(d) < 11 * q); ax = np.abs(x / q - S.HW) * S.S; ok &= (ax < .715); dv = -n * d[:, None]; k = max(3, int(5 * q)); num = ndi.gaussian_filter1d(dv * ok[:, None], k, axis=0, mode='wrap'); den = ndi.gaussian_filter1d(ok.astype(float), k, mode='wrap')[:, None]; dv = np.where(den > .15, num / np.maximum(den, .15), 0); U[y, x] = dv * (den > .15); w[y, x] = (den[:, 0] > .15)
    pin = np.zeros((H, W), bool); u = U.copy(); s = w.copy()   # diffuse the boundary moves through the figure
    acc = np.zeros_like(U); wt = np.zeros((H, W), np.float32)
    for sg, a in ((4, 1.), (9, .25), (20, .06), (45, .015)): b = cv2.GaussianBlur(w, (0, 0), sg * q); acc += a * cv2.GaussianBlur(U, (0, 0), sg * q); wt += a * b
    F = acc / (wt[..., None] + 2e-5); F *= np.clip(wt * 4000, 0, 1)[..., None]; F = F[q // 2::q, q // 2::q] / q; F[..., 0] *= S.S; F[..., 1] *= -S.S; return F.astype(np.float32)
def apply(v, F): u, w = S.HW + v[:, 0] / S.S, S.YB - v[:, 1] / S.S; o = v.copy(); o[:, 0] += ndi.map_coordinates(F[..., 0], [w, u], order=1, mode='nearest'); o[:, 1] += ndi.map_coordinates(F[..., 1], [w, u], order=1, mode='nearest'); return o
def sculpt(D, out, sc): S.save_pack(WORK + '/ward.pack', D); r = subprocess.run([WORK + '/ward', 'sculpt', WORK + '/ward.pack', out, str(sc)], capture_output=True, text=True); print(r.stdout[-1400:], r.stderr[-400:]); return read(out)
# ---- materials
REG = 'JACKET TROUSER BOOT GLOVE HOOD LINING MASK VISOR BELT HOLSTER DEVICE SOLE SHIRT METAL FRAME GUN'.split(); R = {k: i for i, k in enumerate(REG)}
COL = dict(JACKET=(.0455, .0445, .0468), TROUSER=(.0395, .0385, .0408), BOOT=(.030, .030, .032), GLOVE=(.033, .033, .036), HOOD=(.0470, .0460, .0484), LINING=(.022, .0215, .023), MASK=(.0215, .021, .0225), VISOR=(.0230, .0185, .0140), BELT=(.030, .030, .033), HOLSTER=(.034, .034, .037), DEVICE=(.038, .038, .041), SOLE=(.022, .022, .023), SHIRT=(.018, .018, .021), METAL=(.075, .075, .082), FRAME=(.022, .022, .024), GUN=(.030, .030, .032))
ROU = dict(JACKET=.60, TROUSER=.68, BOOT=.68, GLOVE=.62, HOOD=.60, LINING=.80, MASK=.86, VISOR=.06, BELT=.56, HOLSTER=.52, DEVICE=.36, SOLE=.72, SHIRT=.85, METAL=.34, FRAME=.40, GUN=.38)
PART = dict(JACKET='coat', TROUSER='leg', BOOT='leg', GLOVE='arm', HOOD='hood', LINING='hood', MASK='head', VISOR='head', BELT='leg', HOLSTER='leg', DEVICE='torso', SOLE='leg', SHIRT='torso', METAL='leg', FRAME='head', GUN='leg')
WEV = dict(JACKET=1, TROUSER=1, BOOT=.12, GLOVE=.28, HOOD=1, LINING=.9, MASK=.95, VISOR=0, BELT=.45, HOLSTER=.08, DEVICE=.06, SOLE=0, SHIRT=1, METAL=0, FRAME=.05, GUN=.05)
def table(d): return np.array([d[k] for k in REG])
def shade(v, n, r): return table(COL)[r], table(ROU)[r], np.where(np.isin(r, [R['VISOR']]), 0., 1.), table(WEV)[r], np.zeros(len(v)), table(PART)[r]
def decal(v, n, r, a):
    met = r >= 103; c = np.where((r == 100)[:, None], np.array([[.82, .165, .020]]), np.where(met[:, None], np.array([[.13, .13, .14]]), np.array([[1., .170, .035]]))); em = np.where(r == 100, .03, np.where(met, 0, np.where(r == 101, .9, 2.4))); part = np.where((r == 100) | (r == 103), 'coat', np.where(r == 101, 'torso', np.where(r == 104, 'hood', 'head'))); return c, np.where(r == 100, .55, np.where(met, .40, .35)), np.zeros(len(v)), np.where(r == 100, .35, 0.), em, part.astype(table(PART).dtype)
def export(src, dst, name, **k):
    import gamemesh, ward_tone; m = {q: np.array(a) for q, a in read(src).items()}; m['maps'] = m['maps'].copy(); ward_tone.project(m, table(COL), warp, skip=[R['LINING']], dbg=True); gamemesh.write(dst, name, m, shade, decal, **k)
if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'draft'
    if mode in ('draft', 'fit', 'all'):
        D = inputs((420, 300)); m = sculpt(D, WORK + '/lo.bin', 2.2); v, f = m['p'], m['f']; report(v, f, 'draft'); tot = np.zeros(S.TM.shape + (2,), np.float32)
        for i in range(3): F = warp(apply(v, tot), f); tot += F * (.95 if i else 1.); report(apply(v, tot), f, 'fit %d' % i)
        np.save(WORK + '/warp.npy', tot); np.savez(WORK + '/lo.npz', v=apply(v, tot), f=f, r=m['r'])
    if mode in ('finish', 'all'):
        D = inputs((900, 640)); D['warp'] = np.load(WORK + '/warp.npy'); S.save_pack(WORK + '/ward.pack', D); r = subprocess.run([WORK + '/ward', 'finish', WORK + '/ward.pack', WORK + '/ward_game.bin', '2048', '1', '1'], capture_output=True, text=True); print(r.stdout[-2600:], r.stderr[-600:])
    if mode in ('export', 'all'): export(WORK + '/ward_game.bin', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/ch/ward.bin'), 'ward')
