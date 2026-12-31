"""Packs a baked character (output of core/finish.hpp) into the game's container plus greyscale detail maps."""
import numpy as np
from PIL import Image
from sculpt import container
import rig
def enc(c): return np.clip(np.round(np.sqrt(np.clip(np.asarray(c, float), 0, 1)) * 255), 0, 255).astype(np.uint8)
def smooth_weights(v, f, W, it=3, k=.5):  # diffuse skin weights over the surface; welds split vertices first
    q = np.round(v * 2e5).astype(np.int64); u, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.ravel(); n = len(u); w = np.zeros((n, W.shape[1])); np.add.at(w, inv, W); c = np.bincount(inv, minlength=n)[:, None]; w /= c; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); a, b = inv[e[:, 0]], inv[e[:, 1]]; d = np.bincount(a, minlength=n) + np.bincount(b, minlength=n)
    for _ in range(it): s = np.zeros_like(w); np.add.at(s, a, w[b]); np.add.at(s, b, w[a]); w = w * (1 - k) + k * s / np.maximum(d, 1)[:, None]
    return w[inv]
def section(v, n, uv, f, rgb, ro, mp, ao, wv, em, part, fixed=None):
    j, w = rig.weights(v, part); W = np.zeros((len(v), len(rig.BONES))); np.put_along_axis(W, j.astype(int), w / 255., 1) if True else None; np.add.at(W, (np.arange(len(v))[:, None], j.astype(int)), 0); arm = (np.abs(v[:, 0]) > .74); S = smooth_weights(v, f, W, 3); W = np.where(arm[:, None], W, S)
    if fixed is not None: W[fixed[0]] = fixed[1]
    o = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o, 1); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-9); q = np.round(w4 * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    lo, hi = v.min(0), v.max(0); P = np.round((v - lo) / (hi - lo) * 65535).astype(np.uint16); N = np.zeros((len(v), 4), np.int8); N[:, :3] = np.clip(np.round(n * 127), -127, 127); N[:, 3] = np.clip(np.round(np.clip(em, 0, 8) / 8 * 127), 0, 127); C = np.zeros((len(v), 8), np.uint8); C[:, :3] = enc(rgb); C[:, 3] = np.clip(ro * 255, 0, 255); C[:, 4] = np.clip(mp * 255, 0, 255); C[:, 5] = np.clip(ao * 255, 0, 255); C[:, 6] = np.clip(wv * 255, 0, 255); U = np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)
    order = np.argsort(f.min(1), kind='stable'); f = f[order]; seen = np.full(len(v), -1); r = f.ravel(); u, first = np.unique(r, return_index=True); rank = np.argsort(first); seen[u[rank]] = np.arange(len(u)); keep = u[rank]; f = seen[f]; P, N, C, U, o, q = [a[keep] for a in (P, N, C, U, o, q)]; big = len(keep) > 65535; return dict(n=len(keep), ni=int(f.size), lo=lo.tolist(), hi=hi.tolist(), big=big), dict(p=(P, 3), n=(N, 4), c=(C, 8), u=(U, 2), j=(o.astype(np.uint8), 4), w=(np.clip(q, 0, 255).astype(np.uint8), 4), i=(f.astype(np.uint32 if big else np.uint16).ravel(), 3))
def write(path, name, m, shade, decal=None, extra=None, lods=None, quality=(80, 84)):
    meta = dict(name=name, bones=[dict(n=b[0], p=b[1], o=list(b[2])) for b in rig.BONES], lods=[], atlas=1, **(extra or {})); secs = {}; i = 0
    while f'{i}.p' in m and (lods is None or i < lods):
        v, n, uv, f, r, ao = [m[f'{i}.{k}'] for k in ('p', 'n', 'uv', 'f', 'r', 'ao')]; v = v.astype(float); rgb, ro, mp, wv, em, part = shade(v, n, r); ao = np.clip(.10 + .90 * np.clip((ao - .12) / .80, 0, 1) ** .9, 0, 1)
        if decal is not None and 'd.p' in m:
            dv, dn, df, dr, da = [m['d.' + k] for k in ('p', 'n', 'f', 'r', 'a')]; q = decal(dv, dn, dr, da); b = len(v); v = np.vstack([v, dv]); n = np.vstack([n, dn]); uv = np.vstack([uv, np.zeros((len(dv), 2))]); f = np.vstack([f, df + b]); rgb, ro, mp, wv, em = [np.concatenate([x, y]) for x, y in zip((rgb, ro, mp, wv, em), q[:5])]; part = np.concatenate([part, q[5]]); ao = np.r_[ao, np.ones(len(dv))]
        me, s = section(v, n, uv, f.astype(np.int64), rgb, ro, mp, ao, wv, em, part); meta['lods'].append(me); secs.update({f'{i}.{k}': a for k, a in s.items()}); print(f'  {name} lod{i}: {me["ni"] // 3} tris, {me["n"]} verts'); i += 1
    container(path, meta, secs); im = m['maps']; S = im.shape[0]; im = im.reshape(S, S, 3); import os
    for k, (t, q) in enumerate((('l', quality[0]), ('x', quality[1]), ('y', quality[1]))):
        a = im[..., 0] * .5 if k == 0 else im[..., k] * .5 + .5; fn = path[:-4] + '_' + t + '.webp'; Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'L').convert('RGB').save(fn, quality=q, method=6); print(' ', os.path.basename(fn), round(os.path.getsize(fn) / 1e3), 'KB')
