"""Procedural surface library for BLACK VEIL. Everything here is generated from noise and drawing code.
Outputs per layer: albedo RGB, normal XY, roughness, height/AO  ->  two images per layer (webp):
  <set>_<layer>_a.webp : rgb = albedo (sRGB)      (cut-outs: + alpha)
  <set>_<layer>_n.webp : r,g = normal xy, b = roughness
"""
import sys, os, json, numpy as np, cv2
from scipy import ndimage as ndi
from PIL import Image, ImageDraw, ImageFont
OUT = sys.argv[1]; ONLY = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None; os.makedirs(OUT, exist_ok=True)
def R(s): return np.random.default_rng(s)
def spec(n, beta=2.0, seed=0, lo=1, hi=None, ax=1.0, ay=1.0):  # tileable spectral noise, 0..1-ish
    r = R(seed); w = r.standard_normal((n, n)); F = np.fft.rfft2(w); fy = np.fft.fftfreq(n)[:, None] * n * ay; fx = np.fft.rfftfreq(n)[None, :] * n * ax
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1; A = f ** (-beta / 2); A = np.where(f < lo, 0, A)
    if hi: A = A * np.exp(-(f / hi) ** 2)
    o = np.fft.irfft2(F * A, s=(n, n)); o -= o.mean(); return o / (o.std() + 1e-9)
def nz(x, k=.5): return np.clip(x * .25 * k / .5 + .5, 0, 1)
def sm(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def blur(x, s): return ndi.gaussian_filter(x, s, mode='wrap')
def normal(h, strength):  # height in px units
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * strength; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * strength
    l = np.sqrt(gx * gx + gy * gy + 1); return -gx / l, gy / l  # +y up in texture space (v grows downward)
def cavity(h, s): return np.clip((h - blur(h, s)), -1, 1)
def save(name, rgb, h, rough, ns=1.0, alpha=None, q=88):
    if ONLY and name not in ONLY: return
    nx, ny = normal(h, ns); a = (np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8)
    n = np.dstack([nx * .5 + .5, ny * .5 + .5, np.clip(rough, 0.02, 1)]); n = (np.clip(n, 0, 1) * 255 + .5).astype(np.uint8)
    if alpha is not None: Image.fromarray(np.dstack([a, (np.clip(alpha, 0, 1) * 255).astype(np.uint8)]), 'RGBA').save(f'{OUT}/{name}_a.webp', quality=q, method=6, exact=True)
    else: Image.fromarray(a).save(f'{OUT}/{name}_a.webp', quality=q, method=6)
    Image.fromarray(n).save(f'{OUT}/{name}_n.webp', quality=q, method=6); print(name, end=' ', flush=True)
def tint(g, c0, c1): g = g[..., None]; return np.array(c0)[None, None] * (1 - g) + np.array(c1)[None, None] * g
def yy_xx(n): return np.mgrid[0:n, 0:n] / n
def seam(coord, w):  # distance to nearest integer line, 1 at line
    d = np.abs(coord - np.round(coord)); return np.clip(1 - d / w, 0, 1)

# ---------------------------------------------------------------- concrete family
def concrete_base(n, seed, bugs=600):
    big = spec(n, 2.2, seed, 1, 14); mid = spec(n, 1.6, seed + 1, 4, 90); fine = spec(n, .7, seed + 2, 40)
    h = big * .5 + mid * .35 + fine * .22; b = np.zeros((n, n)); r = R(seed + 3)
    for _ in range(bugs): # bug holes
        x, y = r.integers(0, n, 2); rad = r.gamma(1.3, .9) * n / 1024 + .8
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                if -9 < x + ox < n + 9 and -9 < y + oy < n + 9: cv2.circle(b, (int(x + ox), int(y + oy)), int(round(rad)), 1.0, -1, cv2.LINE_AA)
    return h, blur(b, .6), big, mid, fine
def concrete_wall(n=1024):  # vertical board-marked cast concrete
    y, x = yy_xx(n); r = R(5); boards = 20; e = np.concatenate([[0], np.cumsum(r.uniform(.75, 1.3, boards))]); e /= e[-1]; idx = np.clip(np.searchsorted(e, x[0], side='right') - 1, 0, boards - 1); off = r.uniform(-1, 1, boards)[idx]; pos = (x[0] - e[idx]) / (e[idx + 1] - e[idx]); edge = np.minimum(pos, 1 - pos) * (e[idx + 1] - e[idx]) * n
    h, bugs, big, mid, fine = concrete_base(n, 10, 900); grain = spec(n, 1.3, 40, 3, 260, ax=.16, ay=2.6); gap = np.exp(-(edge / 1.5) ** 2)[None, :]; lift = np.linspace(0, 1, n)[:, None]
    H = off[None, :] * 1.1 + grain * .55 + h * .5 - gap * 3.2 - bugs * 3.4
    joint = np.maximum(seam(y * 2, .0035), 0); H -= joint * 3
    streak = nz(spec(n, 1.6, 61, 1, 70, ax=.05, ay=1.0), 1.0); g = .5 + big * .09 + mid * .06 + off[None, :] * .05 + grain * .05 + fine * .025 - bugs * .28 - gap * .2 - joint * .18 - sm(streak, .55, .95) * .16
    col = tint(np.clip(g, 0, 1), (.155, .16, .168), (.44, .445, .45)); warm = nz(spec(n, 2, 71, 1, 9))[..., None]; col = col * (1 + (warm - .5) * np.array([.10, .02, -.08])); rough = np.clip(.72 + mid * .05 - sm(streak, .5, .9) * .14 + bugs * .1, .3, 1); save('H0', col, H, rough, .55, q=86)
def concrete_panel(n=1024):  # smooth panels with tie holes, interior
    y, x = yy_xx(n); h, bugs, big, mid, fine = concrete_base(n, 110, 520); j = np.maximum(seam(x * 2, .0028), seam(y * 2, .0028)); H = h * .42 - bugs * 2.6 - j * 4.5; hole = np.zeros((n, n))
    for cx in (.09, .41, .59, .91):
        for cy in (.12, .38, .62, .88): hole = np.maximum(hole, 1 - sm(np.hypot(x - cx, y - cy) * n, 7, 9.5))
    H -= hole * 7; pan = R(3).uniform(-1, 1, (2, 2))[(y * 2).astype(int) % 2, (x * 2).astype(int) % 2]; stain = nz(spec(n, 2.4, 123, 1, 24), 1.1); drip = nz(spec(n, 1.6, 131, 1, 50, ax=.06, ay=1), 1); g = .52 + pan * .05 + big * .1 + mid * .045 + fine * .02 - bugs * .24 - j * .28 - hole * .36 - sm(stain, .62, .98) * .16 - sm(drip, .66, 1) * .12
    col = tint(np.clip(g, 0, 1), (.15, .152, .155), (.43, .43, .425)); rough = np.clip(.66 + mid * .06 - sm(stain, .55, .9) * .12, .3, 1); save('H1', col, H, rough, .5, q=86)
def slab(n=1024):  # wet exterior slabs: roughness carries the puddles
    y, x = yy_xx(n); h, bugs, big, mid, fine = concrete_base(n, 210, 700); agg = spec(n, .35, 215, 60); j = np.maximum(seam(x * 1, .0022), seam(y * 1, .0022)); crack = spec(n, 1.7, 219, 2, 120); ck = np.exp(-(np.abs(crack) / .018) ** 2) * sm(nz(spec(n, 2, 221, 1, 6)), .55, .8); low = nz(big * .8 + spec(n, 2.2, 231, 1, 9) * .7, 1.0); H = h * .3 + agg * .55 - j * 6 - ck * 2.2 - bugs * 1.4
    g = .5 + big * .08 + mid * .07 + agg * .075 - j * .3 - ck * .22 - bugs * .14; col = tint(np.clip(g, 0, 1), (.085, .09, .098), (.27, .275, .28)); pud = sm(1 - low, .46, .66); rough = np.clip(.44 + mid * .05 + agg * .05 - pud * .40, .03, 1); H = H * (1 - pud * .93); save('H2', col, H, rough, .62, q=88)
def floor_in(n=1024):  # worn power-floated concrete
    y, x = yy_xx(n); h, bugs, big, mid, fine = concrete_base(n, 310, 160); j = np.maximum(seam(x * 1, .0016), seam(y * 1, .0016)); sc = np.zeros((n, n)); r = R(33)
    for _ in range(260): a = r.uniform(0, 6.28); L = r.gamma(2, 26); p = r.uniform(0, n, 2); cv2.line(sc, tuple(int(v) for v in p), (int(p[0] + np.cos(a) * L), int(p[1] + np.sin(a) * L)), float(r.uniform(.2, 1)), 1, cv2.LINE_AA)
    swirl = spec(n, 2.6, 341, 1, 30); wear = nz(spec(n, 2.1, 351, 1, 10)); H = h * .16 - j * 5 - sc * .5 - bugs * .8; g = .5 + big * .085 + mid * .05 + swirl * .04 + fine * .02 - j * .32 + sc * .06; col = tint(np.clip(g, 0, 1), (.10, .102, .105), (.29, .288, .28)); rough = np.clip(.30 + mid * .05 + sc * .15 - sm(wear, .45, .75) * .17 + fine * .02, .06, 1); save('H3', col, H, rough, .5, q=88)
def metal_dark(n=1024):  # powder-coated steel, scuffed edges and drips
    big = spec(n, 2.2, 410, 1, 8); mid = spec(n, 1.4, 411, 6, 120); fine = spec(n, .1, 412, 90); r = R(44); sc = np.zeros((n, n)); 
    for _ in range(420): a = r.normal(1.57, .5) if r.random() < .5 else r.uniform(0, 6.28); L = r.gamma(1.6, 24); p = r.uniform(0, n, 2); cv2.line(sc, tuple(int(v) for v in p), (int(p[0] + np.cos(a) * L), int(p[1] + np.sin(a) * L)), float(r.uniform(.15, 1)), 1, cv2.LINE_AA)
    chip = sm(spec(n, 1.2, 415, 8, 160), 2.35, 2.9); drip = nz(spec(n, 1.6, 416, 1, 60, ax=.05, ay=1)); g = .5 + big * .08 + mid * .05 + fine * .025 - sm(drip, .6, 1) * .15; col = tint(np.clip(g, 0, 1), (.092, .097, .106), (.235, .243, .26)); col = col * (1 - sc[..., None] * .0) + sc[..., None] * .09 + chip[..., None] * np.array([.20, .17, .14]); H = fine * .34 + mid * .12 - chip * 2.2 - sc * .8; rough = np.clip(.46 + mid * .05 + fine * .03 - sc * .12 + chip * .2 + sm(drip, .55, .95) * -.1, .12, 1); save('H4', col, H, rough, .42, q=86)
def leaf_shape(L, w, a, k=22, lob=0.0):
    t = np.linspace(0, 2 * np.pi, k, endpoint=False); px = np.cos(t) * L * .5; py = np.sin(t) * w * .5 * (1 - .35 * np.cos(t)) * (1 + lob * np.cos(5 * t)); return np.stack([px * np.cos(a) - py * np.sin(a), px * np.sin(a) + py * np.cos(a)], 1)
def ground(n=1024):  # soil, moss and leaf litter
    r = R(55); base = spec(n, 1.7, 510, 2, 200); fine = spec(n, .5, 511, 60); moss = sm(spec(n, 2, 512, 1, 20), .1, 1.2)[..., None]
    col = tint(nz(base + fine * .5, .9), (.035, .028, .022), (.13, .10, .072)); col = col * (1 - moss * .75) + moss * .75 * tint(nz(fine), (.03, .045, .018), (.085, .115, .045)); H = (base * 1.2 + fine * .9 + moss[..., 0] * 1.5).astype(np.float32); img = col.astype(np.float32).copy()
    pal = np.array([[.30, .15, .05], [.22, .12, .045], [.36, .21, .07], [.14, .09, .04], [.24, .18, .06]])
    for _ in range(420):
        c = r.integers(0, n, 2); L = r.uniform(14, 34); a = r.uniform(0, 6.28); p = leaf_shape(L, L * r.uniform(.42, .6), a); cc = pal[r.integers(0, 5)] * r.uniform(.35, 1); hv = float(r.uniform(2, 5))
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                q = p + c + (ox, oy)
                if q.max() < 0 or q.min() > n: continue
                qi = np.round(q).astype(np.int32); cv2.fillPoly(img, [qi], tuple(float(v) for v in cc), cv2.LINE_AA); cv2.fillPoly(H, [qi], hv, cv2.LINE_AA); d = np.array([np.cos(a), np.sin(a)]) * L * .45; m = c + (ox, oy); cv2.line(img, tuple(int(v) for v in m - d), tuple(int(v) for v in m + d), tuple(float(v) for v in cc * .55), 1, cv2.LINE_AA)
    save('H5', img, H, np.clip(.8 + fine * .05, 0, 1), .5, q=84)

# ---------------------------------------------------------------- standard 512 layers
def simple(name, seed, c0, c1, rough, n=512, grain=.3, big_=.1, ns=.4, chips=0, chipc=(.2, .17, .14), scr=0, rv=.05, q=84):
    big = spec(n, 2.2, seed, 1, 8); mid = spec(n, 1.4, seed + 1, 6, 80); fine = spec(n, .1, seed + 2, 60); g = .5 + big * big_ + mid * .05 + fine * .03; col = tint(np.clip(g, 0, 1), c0, c1); H = fine * grain + mid * .15; ro = rough + mid * rv + fine * .02
    if scr:
        r = R(seed + 9); sc = np.zeros((n, n))
        for _ in range(scr): a = r.uniform(0, 6.28); L = r.gamma(1.6, 16); p = r.uniform(0, n, 2); cv2.line(sc, tuple(int(v) for v in p), (int(p[0] + np.cos(a) * L), int(p[1] + np.sin(a) * L)), float(r.uniform(.2, 1)), 1, cv2.LINE_AA)
        col = col + sc[..., None] * np.array(c1) * .5; H = H - sc * .7; ro = ro - sc * .1
    if chips: ch = sm(spec(n, 1.2, seed + 5, 6, 120), chips, chips + .5); col = col * (1 - ch[..., None]) + ch[..., None] * np.array(chipc); H = H - ch * 2; ro = ro + ch * .2
    save(name, col, H, np.clip(ro, .04, 1), ns, q=q); return
def crate_tex(): simple('S0', 600, (.098, .106, .088), (.215, .226, .19), .50, grain=.75, ns=.5, scr=160, chips=2.5, chipc=(.18, .18, .15))
def galv(n=512):  # spangled zinc
    r = R(620); pts = r.uniform(0, n, (260, 2)); y, x = np.mgrid[0:n, 0:n]; from scipy.spatial import cKDTree
    P = np.concatenate([pts + (a, b) for a in (-n, 0, n) for b in (-n, 0, n)]); v = np.tile(r.uniform(-1, 1, 260), 9); _, i = cKDTree(P).query(np.stack([x.ravel(), y.ravel()], 1)); sp = v[i].reshape(n, n); big = spec(n, 2.2, 621, 1, 8); fine = spec(n, .1, 622, 60); g = .5 + sp * .1 + big * .1 + fine * .02; save('S1', tint(np.clip(g, 0, 1), (.20, .205, .215), (.48, .49, .50)), fine * .15 + blur(sp, 1) * .3, np.clip(.36 + sp * .07 + big * .05, .1, 1), .3)
def steel(n=512): simple('S2', 640, (.05, .05, .056), (.13, .132, .14), .5, grain=.4, chips=1.75, chipc=(.15, .075, .035), rv=.07)
def rubber(): simple('S3', 660, (.022, .022, .024), (.05, .05, .053), .56, grain=.6)
def yellow(): simple('S4', 680, (.42, .24, .03), (.66, .42, .06), .42, grain=.15, big_=.12, chips=1.9, chipc=(.09, .07, .055), scr=60)
def wood(n=512):
    g = spec(n, 1.5, 700, 2, 200, ax=.08, ay=2.2) ; big = spec(n, 2, 701, 1, 6); H = g * .9; c = .5 + g * .13 + big * .08; save('S5', tint(np.clip(c, 0, 1), (.10, .065, .04), (.33, .235, .15)), H, np.clip(.72 + g * .04, 0, 1), .5)
def tarp(n=512):
    y, x = np.mgrid[0:n, 0:n]; w = np.sin(x * np.pi / 4) * np.sign(np.sin(y * np.pi / 4)) * .5; w = w + np.cos(y * np.pi / 4) * .3; big = spec(n, 2.4, 720, 1, 12); wr = spec(n, 1.9, 721, 2, 40); g = .5 + big * .1 + w * .05; save('S6', tint(np.clip(g, 0, 1), (.055, .06, .05), (.145, .15, .125)), w * .5 + wr * 1.6, np.clip(.46 + big * .06, .1, 1), .4)
def fabric(n=512):  # plain weave
    y, x = np.mgrid[0:n, 0:n]; p = 8; a = (np.floor(x / p) + np.floor(y / p)) % 2; u = np.sin((x % p) / p * np.pi); v = np.sin((y % p) / p * np.pi); h = np.where(a > 0, u ** .6 * (.6 + .4 * v), v ** .6 * (.6 + .4 * u)); f = spec(n, .4, 740, 30); big = spec(n, 2.2, 741, 1, 12); g = .32 + h * .32 + f * .05 + big * .05; save('S7', tint(np.clip(g, 0, 1), (.045, .045, .05), (.205, .205, .215)), h * 2.2 + f * .35, np.clip(.84 - h * .08, .1, 1), .5)
def plaster(): simple('S8', 760, (.2, .2, .2), (.36, .355, .35), .85, grain=.5)
def tile(n=512):
    y, x = yy_xx(n); j = np.maximum(seam(x * 2, .012), seam(y * 2, .012)); r = R(781); tv = r.uniform(-1, 1, (2, 2))[(y * 2).astype(int) % 2, (x * 2).astype(int) % 2]; big = spec(n, 2.2, 780, 1, 9); fine = spec(n, .4, 782, 40); g = .5 + tv * .09 + big * .08 + fine * .04; col = tint(np.clip(g, 0, 1), (.075, .08, .086), (.205, .21, .218)) * (1 - j[..., None] * .55); save('S9', col, -sm(j, 0, .6) * 3 + fine * .15, np.clip(.26 + big * .08 + tv * .04 + j * .4, .05, 1), .6)
def rack(n=512):
    y, x = yy_xx(n); u = (y * 12) % 1; k = np.floor(y * 12); f = spec(n, .3, 800, 40); slot = sm(np.abs(u - .5), .40, .47); ven = (np.sin(x * n * np.pi / 3) > .1) * (np.sin(y * n * np.pi / 3) > .1) * (np.abs(x - .5) < .40) * (np.abs(u - .5) < .24) * ((k % 3) != 1); dr = ((k % 3) == 1) * (np.abs((x * 8) % 1 - .5) < .42) * (np.abs(u - .5) < .34) * (np.abs(x - .5) < .44); g = .42 + f * .03 - slot * .32 - ven * .3 + dr * .16; save('S10', tint(np.clip(g, 0, 1), (.012, .013, .015), (.105, .11, .12)), -slot * 5 - ven * 2.4 + dr * 2, np.clip(.45 + ven * .3 - dr * .1, .1, 1), .5)
def louver(n=512):
    y, x = yy_xx(n); u = (y * 8) % 1; h = np.where(u < .7, u / .7, (1 - u) / .3); f = spec(n, .8, 820, 20); g = .22 + h * .5 + f * .03 - (u > .72) * .3; save('S11', tint(np.clip(g, 0, 1), (.03, .032, .035), (.215, .22, .23)), h * 14, np.clip(.5 + f * .04, .1, 1), .6)
def dish(n=512):  # riveted aluminium panels
    y, x = yy_xx(n); j = np.maximum(seam(x * 1, .012), seam(y * 1, .012)); j2 = np.maximum(seam(x * 2, .006), seam(y * 3, .006)); big = spec(n, 2.1, 840, 1, 10); mid = spec(n, 1.4, 841, 6, 80); drip = nz(spec(n, 1.6, 843, 1, 40, ax=.06, ay=1)); g = .56 + big * .035 + mid * .02 - sm(drip, .55, .95) * .07 - j * .30 - j2 * .08; save('S12', tint(np.clip(g, 0, 1), (.20, .215, .23), (.55, .57, .59)), -j * 4 - j2 * 1.5, np.clip(.42 + mid * .05 + sm(drip, .5, 1) * .15, .1, 1), .5)
def carpet(): simple('S13', 860, (.028, .031, .037), (.10, .108, .124), .95, grain=1.5, ns=.6, big_=.05)
def bark(n=512):
    g = spec(n, 1.5, 880, 2, 120, ax=.35, ay=2.0); r2 = np.abs(g); f = spec(n, .6, 881, 30); save('S14', tint(np.clip(.2 + r2 * .35 + f * .05, 0, 1), (.022, .018, .015), (.145, .115, .09)), r2 * 4 + f * .5, np.clip(.86 - r2 * .05, 0, 1), .6)
def roof(n=512):
    y, x = yy_xx(n); j = seam(x * 2, .012); a = spec(n, .25, 900, 50); big = spec(n, 2.1, 901, 1, 7); pud = sm(nz(-big + spec(n, 2, 903, 1, 5) * .4), .55, .75); g = .5 + a * .1 + big * .1 - j * .25; save('S15', tint(np.clip(g, 0, 1), (.045, .047, .052), (.165, .168, .178)), (a * .9 - j * 3) * (1 - pud * .9), np.clip(.62 + a * .05 - pud * .52, .05, 1), .55)
def plain(n=512): f = spec(n, .5, 920, 20); save('S16', np.clip(.75 + f * .02, 0, 1)[..., None] * np.ones(3), f * .1, np.clip(.55 + f * .02, 0, 1), .3)
def brushed(n=512): g = spec(n, .8, 940, 2, None, ax=.03, ay=1.5); save('S17', tint(np.clip(.5 + g * .09, 0, 1), (.28, .285, .295), (.55, .555, .565)), g * .3, np.clip(.3 + g * .04, .05, 1), .3)
def cabinet(): simple('S18', 960, (.125, .132, .138), (.255, .265, .272), .44, grain=.35, big_=.1, chips=2.6, chipc=(.12, .09, .07), scr=90)
# cut-outs
def chain(n=512):  # diamond mesh, one cell pair per tile
    S = 4; m = n * 2; y, x = np.mgrid[0:m, 0:m] / m; k = 5; a = np.abs(((x + y) * k) % 1 - .5) * 2; b = np.abs(((x - y) * k) % 1 - .5) * 2; w = .17; la = sm(a, 1 - w, 1 - w * .45); lb = sm(b, 1 - w, 1 - w * .45); al = np.maximum(la, lb); over = (np.floor((x + y) * k * 2) % 2) > 0; h = np.where(over, la * 1.0 + lb * .6, lb * 1.0 + la * .6); al = cv2.resize(al, (n, n), interpolation=cv2.INTER_AREA); h = cv2.resize(h, (n, n), interpolation=cv2.INTER_AREA); save('S19', tint(np.clip(.4 + h * .3, 0, 1), (.10, .105, .115), (.26, .27, .285)), h * 5, np.full((n, n), .4), .6, alpha=al)
def grating(n=512):
    y, x = yy_xx(n); bx = np.abs((x * 14) % 1 - .5) * 2; bz = np.abs((y * 5) % 1 - .5) * 2; a = np.maximum(sm(bx, .60, .70), sm(bz, .82, .88)); h = np.maximum(sm(bx, .6, .75), sm(bz, .82, .92) * .8); f = spec(n, 1, 990, 10); save('S20', tint(np.clip(.5 + f * .1, 0, 1), (.085, .088, .095), (.21, .215, .225)), h * 4, np.clip(.38 + f * .05, .1, 1), .5, alpha=a)
def leaves(n=512):  # 2x2 atlas of leaf sprays
    r = R(1000); m = n * 2; col = np.zeros((m, m, 3), np.float32) + np.array([.05, .07, .028], np.float32); al = np.zeros((m, m), np.float32); H = np.zeros((m, m), np.float32); c = m // 2
    for qx in range(2):
        for qy in range(2):
            o = np.array([qx * c + c / 2, qy * c + c / 2]); tw = [];
            for b in range(7):
                a = r.uniform(0, 6.28); L = r.uniform(.2, .40) * c; p0 = o; p1 = o + np.array([np.cos(a), np.sin(a)]) * L; cv2.line(col, tuple(int(v) for v in p0), tuple(int(v) for v in p1), (.075, .058, .035), 3, cv2.LINE_AA); cv2.line(al, tuple(int(v) for v in p0), tuple(int(v) for v in p1), 1.0, 3, cv2.LINE_AA)
                for i in range(9): t = r.uniform(.25, 1.05); q = p0 + (p1 - p0) * t; tw.append((q, a + r.uniform(-1.3, 1.3)))
            for q, a in tw:
                L = r.uniform(.12, .19) * c; w = L * r.uniform(.46, .62); ctr = q + np.array([np.cos(a), np.sin(a)]) * L * .45; e = np.abs(ctr - o) + L * .55
                if e.max() > c / 2 - 4: ctr = o + (ctr - o) * ((c / 2 - 4 - L * .55) / np.abs(ctr - o).max())
                p = np.round(leaf_shape(L, w, a, 20) + ctr).astype(np.int32); g = r.uniform(.45, 1.25); base = np.array([.075, .115, .035]) if r.random() < .85 else np.array([.17, .12, .035]); cc = base * g; cv2.fillPoly(col, [p], tuple(float(v) for v in cc), cv2.LINE_AA); cv2.fillPoly(al, [p], 1.0, cv2.LINE_AA); cv2.fillPoly(H, [p], float(r.uniform(2, 8)), cv2.LINE_AA); d = np.array([np.cos(a), np.sin(a)]) * L * .46; cv2.line(col, tuple(int(v) for v in ctr - d), tuple(int(v) for v in ctr + d), tuple(float(v) for v in cc * 1.7), 1, cv2.LINE_AA)
    rs = lambda z: cv2.resize(z, (n, n), interpolation=cv2.INTER_AREA); save('S21', rs(col), rs(H), np.full((n, n), .42), .5, alpha=rs(al))
def lattice(n=512):  # one bay: X brace + horizontal, clamp in u handled by legs
    m = n * 2; al = np.zeros((m, m), np.float32); w = 22
    for a, b in (((0, 0), (m, m)), ((m, 0), (0, m)), ((0, 0), (m, 0)), ((0, m), (m, m)), ((0, m // 2), (m, m // 2))): cv2.line(al, a, b, 1.0, w, cv2.LINE_AA)
    al = cv2.resize(al, (n, n), interpolation=cv2.INTER_AREA); f = spec(n, 1.5, 1020, 2, 60); save('S22', tint(np.clip(.5 + f * .12, 0, 1), (.045, .047, .055), (.12, .125, .14)), blur(al, 3) * 6, np.clip(.45 + f * .05, .1, 1), .5, alpha=al)
def grass(n=512):
    r = R(1040); m = n * 2; col = np.zeros((m, m, 3), np.float32) + np.array([.05, .07, .025], np.float32); al = np.zeros((m, m), np.float32)
    for cell in range(4):
        x0 = cell * m // 4; w = m // 4
        for _ in range(26):
            bx = x0 + w / 2 + r.normal(0, w * .16); lean = r.normal(0, w * .28); hgt = r.uniform(.35, .97) * m; pts = []; 
            for t in np.linspace(0, 1, 9): pts.append((np.clip(bx + lean * t * t, x0 + 3, x0 + w - 3), m - hgt * t))
            c = np.array([.09, .125, .04]) * r.uniform(.4, 1.25) if r.random() < .75 else np.array([.16, .13, .06]) * r.uniform(.5, 1.1)
            for i in range(8): th = int(max(1, (1 - i / 8) * 9)); cv2.line(col, tuple(int(v) for v in pts[i]), tuple(int(v) for v in pts[i + 1]), tuple(float(v) for v in c * (.5 + .6 * i / 8)), th, cv2.LINE_AA); cv2.line(al, tuple(int(v) for v in pts[i]), tuple(int(v) for v in pts[i + 1]), 1.0, th, cv2.LINE_AA)
    rs = lambda z: cv2.resize(z, (n, n), interpolation=cv2.INTER_AREA); save('S23', rs(col), np.zeros((n, n)), np.full((n, n), .6), .5, alpha=rs(al))
def mesh(n=512):  # expanded metal
    y, x = np.mgrid[0:n, 0:n] / n; k = 6; a = np.abs(((x * 1.0 + y * .5) * k * 2) % 1 - .5) * 2; b = np.abs(((x * 1.0 - y * .5) * k * 2) % 1 - .5) * 2; al = np.maximum(sm(a, .72, .82), sm(b, .72, .82)); f = spec(n, 1, 1060, 10); save('S24', tint(np.clip(.5 + f * .1, 0, 1), (.08, .08, .085), (.20, .20, .205)), al * 4, np.full((n, n), .42), .5, alpha=al)

if __name__ == '__main__':
    for f in (concrete_wall, concrete_panel, slab, floor_in, metal_dark, ground, crate_tex, galv, steel, rubber, yellow, wood, tarp, fabric, plaster, tile, rack, louver, dish, carpet, bark, roof, plain, brushed, cabinet, chain, grating, leaves, lattice, grass, mesh): f()
    print()
