"""Shared sculpting tools: signed-distance helpers (numba), meshing, decimation, occlusion, export."""
import numpy as np, subprocess, os, struct, json, zlib
from numba import njit, prange
from skimage import measure
WORK = os.environ.get('BV_WORK', '/tmp/bvch'); os.makedirs(WORK, exist_ok=True); DEC = os.environ.get('BV_DEC', WORK + '/decimate')
@njit(cache=True, fastmath=True)
def smin(a, b, k):
    h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25
@njit(cache=True, fastmath=True)
def smax(a, b, k): return -smin(-a, -b, k)
@njit(cache=True, fastmath=True)
def ss(a, b, x):
    t = (x - a) / (b - a); t = 0. if t < 0 else (1. if t > 1 else t); return t * t * (3 - 2 * t)
@njit(cache=True, fastmath=True)
def seg(px, py, pz, ax, ay, az, bx, by, bz, ra, rb):  # tapered capsule
    dx, dy, dz = bx - ax, by - ay, bz - az; t = ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / (dx * dx + dy * dy + dz * dz); t = 0. if t < 0 else (1. if t > 1 else t)
    x, y, z = px - ax - dx * t, py - ay - dy * t, pz - az - dz * t; return np.sqrt(x * x + y * y + z * z) - (ra + (rb - ra) * t)
@njit(cache=True, fastmath=True)
def rbox(px, py, pz, cx, cy, cz, hx, hy, hz, r):
    x, y, z = abs(px - cx) - hx + r, abs(py - cy) - hy + r, abs(pz - cz) - hz + r; return np.sqrt(max(x, 0) ** 2 + max(y, 0) ** 2 + max(z, 0) ** 2) + min(max(x, max(y, z)), 0.) - r
@njit(cache=True, fastmath=True)
def rot2(a, b, t): c, s = np.cos(t), np.sin(t); return a * c - b * s, a * s + b * c
@njit(cache=True, fastmath=True)
def ell(px, py, pz, cx, cy, cz, rx, ry, rz):
    x, y, z = (px - cx) / rx, (py - cy) / ry, (pz - cz) / rz; k0 = np.sqrt(x * x + y * y + z * z); k1 = np.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2); return k0 * (k0 - 1.) / (k1 + 1e-9) if k0 > 1e-6 else -min(rx, min(ry, rz))
@njit(cache=True, fastmath=True)
def sup(dx, dz, a, bf, bb, n):  # super-elliptic cross-section with different front/back depth
    b = bf if dz > 0 else bb; k = ((abs(dx) / a) ** n + (abs(dz) / b) ** n) ** (1. / n); 
    if k < 1e-6: return -min(a, b)
    r = np.sqrt(dx * dx + dz * dz); return r * (1. - 1. / k)
@njit(cache=True, fastmath=True)
def lut(t, x0, x1, x):  # linear table lookup
    f = (x - x0) / (x1 - x0) * (t.shape[0] - 1); f = 0. if f < 0 else (t.shape[0] - 1.0001 if f > t.shape[0] - 1.0001 else f); i = int(f); return t[i] + (t[i + 1] - t[i]) * (f - i)
@njit(cache=True, fastmath=True)
def lk(Q, r, x):  # row r of a stacked table: [x0, x1, values...]
    x0, x1 = Q[r, 0], Q[r, 1]; n = Q.shape[1] - 2; f = (x - x0) / (x1 - x0) * (n - 1); f = 0. if f < 0 else (n - 1.0001 if f > n - 1.0001 else f); i = int(f); return Q[r, i + 2] + (Q[r, i + 3] - Q[r, i + 2]) * (f - i)
def stack(*t): return np.array([np.concatenate([[a[1], a[2]], a[0]]) for a in t], np.float64)
@njit(cache=True, fastmath=True)
def tex(im, u, v):
    h, w = im.shape; u = 0. if u < 0 else (w - 1.001 if u > w - 1.001 else u); v = 0. if v < 0 else (h - 1.001 if v > h - 1.001 else v); i, j = int(u), int(v); a, b = u - i, v - j; return (im[j, i] * (1 - a) + im[j, i + 1] * a) * (1 - b) + (im[j + 1, i] * (1 - a) + im[j + 1, i + 1] * a) * b
@njit(cache=True, fastmath=True)
def hsh(i, j, k):
    h = (i * 374761393 + j * 668265263 + k * 1440662683) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; return ((h ^ (h >> 16)) & 0xffffff) / 16777215.
@njit(cache=True, fastmath=True)
def vn(x, y, z):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); a, b, c = x - i, y - j, z - k; a, b, c = a * a * (3 - 2 * a), b * b * (3 - 2 * b), c * c * (3 - 2 * c); r = 0.
    for p in range(2):
        for q in range(2):
            for s in range(2): r += hsh(i + p, j + q, k + s) * (a if p else 1 - a) * (b if q else 1 - b) * (c if s else 1 - c)
    return r * 2 - 1
@njit(cache=True, fastmath=True)
def folds(u, v, seed):  # directional cloth creases, about -1..1 (u across the crease, v along)
    w = vn(u * .6 + seed, v * .5, seed * 1.7) * 1.3; a = 1 - abs(vn(u * 1.0 + w, v * .33 + seed, 3.1 + seed)) * 2.2; b = 1 - abs(vn(u * 2.1 - w * .7, v * .55 + 9 + seed, 7.7)) * 2.2; return a * .65 + b * .35
def table(pts, n=256):  # [(x, val)] -> (lut, x0, x1), smooth
    from scipy.interpolate import PchipInterpolator
    p = np.array(sorted(pts), np.float64); x = np.linspace(p[0, 0], p[-1, 0], n); return PchipInterpolator(p[:, 0], p[:, 1])(x), p[0, 0], p[-1, 0]
def grid_eval(fn, lo, hi, h, args):
    n = [int(np.ceil((b - a) / h)) + 1 for a, b in zip(lo, hi)]; print('grid', n, np.prod(n) / 1e6, 'M'); return fn(np.array(lo, float), n[0], n[1], n[2], h, *args)
def mesh_from(vol, lo, h):
    v, f, _, _ = measure.marching_cubes(vol, 0., allow_degenerate=False); v = v * h + np.array(lo); f = f.copy()  # descent winding already faces outward for negative-inside fields
    return v.astype(np.float32), f.astype(np.int32)
def keep_big(v, f, minf=400):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(v); g = coo_matrix((np.ones(len(f) * 3), (f.ravel(), np.roll(f, 1, 1).ravel())), shape=(n, n)); k, l = connected_components(g, directed=False); c = np.bincount(l[f[:, 0]], minlength=k); ok = c >= minf; f = f[ok[l[f[:, 0]]]]; u, i = np.unique(f, return_inverse=True); return v[u], i.reshape(-1, 3).astype(np.int32)
def decimate(v, f, n, tag='m', w=None):
    os.makedirs(WORK, exist_ok=True); a, b = f'{WORK}/{tag}_in.bin', f'{WORK}/{tag}_out.bin'
    with open(a, 'wb') as o: o.write(struct.pack('<ii', len(v), len(f))); o.write(v.astype('<f4').tobytes()); o.write(f.astype('<i4').tobytes()); o.write((np.ones(len(v)) if w is None else w).astype('<f4').tobytes())
    print(subprocess.run([DEC, a, b, str(n), str(.25 if n > 14000 else .02 if n > 5000 else -.3), str(.04 if n > 14000 else .006 if n > 5000 else .0005)], capture_output=True, text=True).stdout.strip()); d = open(b, 'rb').read(); nv, nt = struct.unpack('<ii', d[:8]); return np.frombuffer(d, '<f4', nv * 3, 8).reshape(-1, 3).copy(), np.frombuffer(d, '<i4', nt * 3, 8 + nv * 12).reshape(-1, 3).copy()
def vnormals(v, f):
    a = v[f[:, 0]]; n = np.cross(v[f[:, 1]] - a, v[f[:, 2]] - a); o = np.zeros_like(v); 
    for k in range(3): np.add.at(o, f[:, k], n)
    return o / (np.linalg.norm(o, axis=1, keepdims=True) + 1e-12)
def zz(a, stride):  # same delta + byte-plane coding as tools/level/pack.mjs
    a = np.asarray(a).reshape(-1, stride); bs = a.dtype.itemsize; bits = bs * 8; m = (1 << bits) - 1; u = a.astype(np.int64) & m; d = np.diff(np.vstack([np.zeros((1, stride), np.int64), u]), axis=0) & m; s = np.where(d >= 1 << (bits - 1), d - (1 << bits), d); z = ((s << 1) ^ (s >> 63)) & m; out = []
    for c in range(stride):
        for b in range(bs): out.append(((z[:, c] >> (8 * b)) & 255).astype(np.uint8))
    return np.concatenate(out).tobytes()
def container(path, meta, secs):  # secs: name -> (array, stride)
    T = {'uint8': 'u8', 'int8': 'i8', 'uint16': 'u16', 'int16': 'i16', 'uint32': 'u32'}; off = 0; d = []; blobs = []
    for n, (a, st) in secs.items(): b = zz(a, st); d.append(dict(name=n, type='delta', el=T[a.dtype.name], stride=st, count=int(a.size), off=off, len=len(b))); off += len(b); blobs.append(b)
    j = json.dumps(dict(meta=meta, dir=d), separators=(',', ':')).encode(); raw = struct.pack('<I', len(j)) + j + b''.join(blobs); c = zlib.compressobj(9, zlib.DEFLATED, -15); z = c.compress(raw) + c.flush(); open(path, 'wb').write(b'BVP1' + struct.pack('<I', len(raw)) + z); print(os.path.basename(path), round((len(z) + 8) / 1e3), 'KB')
