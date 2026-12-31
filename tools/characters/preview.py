"""Quick software preview of a sculpt: preview.py mesh.npz out.jpg yaw[,yaw..] [x0,y0,x1,y1 crop in metres]"""
import sys, numpy as np, cv2
from numba import njit
@njit(cache=True)
def rast(p, n, f, W, H):
    zb = np.full((H, W), 1e9); o = np.zeros((H, W, 3))
    for t in range(len(f)):
        a, b, c = p[f[t, 0]], p[f[t, 1]], p[f[t, 2]]; x0, x1 = max(0, int(min(a[0], b[0], c[0]))), min(W - 1, int(max(a[0], b[0], c[0])) + 1); y0, y1 = max(0, int(min(a[1], b[1], c[1]))), min(H - 1, int(max(a[1], b[1], c[1])) + 1); ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(ar) < 1e-9: continue
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                w1 = ((x + .5 - a[0]) * (c[1] - a[1]) - (y + .5 - a[1]) * (c[0] - a[0])) / ar; w2 = ((b[0] - a[0]) * (y + .5 - a[1]) - (b[1] - a[1]) * (x + .5 - a[0])) / ar; w0 = 1 - w1 - w2
                if w0 < 0 or w1 < 0 or w2 < 0: continue
                z = w0 * a[2] + w1 * b[2] + w2 * c[2]
                if z < zb[y, x]: zb[y, x] = z; o[y, x] = n[f[t, 0]] * w0 + n[f[t, 1]] * w1 + n[f[t, 2]] * w2
    return zb, o
def view(v, n, f, yaw, crop, H=900):
    c, s = np.cos(yaw), np.sin(yaw); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); q = v @ R.T; m = n @ R.T; x0, y0, x1, y1 = crop; k = H / (y1 - y0); W = int((x1 - x0) * k); p = np.stack([(q[:, 0] - x0) * k, (y1 - q[:, 1]) * k, -q[:, 2]], 1); z, o = rast(p.astype(np.float64), m.astype(np.float64), f, W, H); l = np.linalg.norm(o, axis=2, keepdims=True); o = o / np.maximum(l, 1e-6); hit = z < 1e8; key = np.array([-.5, .65, .57]); rim = np.array([.8, .3, -.5]); sh = .10 + .62 * np.clip(o @ key, 0, 1) + .35 * np.clip(o @ rim, 0, 1) + .12 * np.clip(o[..., 1], 0, 1); im = np.where(hit, np.clip(sh, 0, 1), .33); return (np.sqrt(im) * 255).astype(np.uint8)
if __name__ == '__main__':
    from sculpt import vnormals; d = np.load(sys.argv[1]); v, f = d['v'], d['f']; n = vnormals(v, f); crop = tuple(map(float, sys.argv[4].split(','))) if len(sys.argv) > 4 else (-1, -.03, 1, 1.9); cv2.imwrite(sys.argv[2], np.concatenate([view(v, n, f, float(a) * np.pi / 180, crop) for a in sys.argv[3].split(',')], 1), [cv2.IMWRITE_JPEG_QUALITY, 85])
