"""Sculpt -> game mesh: decimated LODs, skin weights, material colours, occlusion."""
import numpy as np
from sculpt import *; import rig
def enc(c): return np.clip(np.round(np.sqrt(np.clip(np.asarray(c, float), 0, 4) / 4) * 255), 0, 255).astype(np.uint8)
def lod(v, f, n, tag, shade, imp=None):  # shade(v,n) -> rgb, rough, proj, emis, ao[, weave]; imp = importance per vertex
    hv, hn = v, vnormals(v, f)
    if len(f) > n: v, f = decimate(v, f, n, tag, None if imp is None else imp(v))
    from scipy.spatial import cKDTree
    dd, ii = cKDTree(hv).query(v, k=5); g0 = vnormals(v, f); q = hn[ii]; al = np.clip((q * g0[:, None]).sum(2), 0, 1); w_ = al / (dd + 1e-3); nr = (q * w_[..., None]).sum(1); ln = np.linalg.norm(nr, axis=1, keepdims=True); nr = np.where(ln > 1e-6, nr / np.maximum(ln, 1e-9), g0)
    r_ = shade(v, nr); rgb, ro, pj, em, ao, part = r_[:6]; wv = r_[6] if len(r_) > 6 else np.ones(len(v)); j, w = rig.weights(v, part)
    order = np.argsort(f.min(1), kind='stable'); f = f[order]; used, inv = np.unique(f.ravel(), return_index=False, return_inverse=True); f = inv.reshape(-1, 3); v, nr, rgb, ro, pj, em, ao, j, w, wv = [a[used] for a in (v, nr, rgb, ro, pj, em, ao, j, w, wv)]
    lo, hi = v.min(0), v.max(0); P = np.round((v - lo) / (hi - lo) * 65535).astype(np.uint16); N = np.zeros((len(v), 4), np.int8); N[:, :3] = np.clip(np.round(nr * 127), -127, 127); N[:, 3] = np.clip(np.round(np.clip(em, 0, 8) / 8 * 127), 0, 127); C = np.zeros((len(v), 8), np.uint8); C[:, :3] = enc(rgb); C[:, 3] = np.clip(ro * 255, 0, 255); C[:, 4] = np.clip(pj * 255, 0, 255); C[:, 5] = np.clip(ao * 255, 0, 255); C[:, 6] = np.clip(wv * 255, 0, 255)
    return dict(n=len(v), ni=int(f.size), lo=lo.tolist(), hi=hi.tolist()), dict(p=(P, 3), n=(N, 4), c=(C, 8), j=(j, 4), w=(w, 4), i=(f.astype(np.uint16).ravel(), 3))
def write(path, name, lods, extra=None):
    meta = dict(name=name, bones=[dict(n=b[0], p=b[1], o=list(b[2])) for b in rig.BONES], lods=[], **(extra or {})); secs = {}
    for i, (m, s) in enumerate(lods): meta['lods'].append(m); secs.update({f'{i}.{k}': a for k, a in s.items()})
    container(path, meta, secs)
