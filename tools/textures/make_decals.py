"""Paints the decal atlas: stencils, hazard stripes, leaks, signage, screens, leaves."""
import sys, json, numpy as np, cv2
from scipy import ndimage as ndi
from PIL import Image, ImageDraw, ImageFont
sys.argv.append(''); layout = json.load(open(sys.argv[1])); OUT = sys.argv[2]; FD = sys.argv[3]
A = layout['ATLAS']; D = layout['DECALS']; rgb = np.zeros((A, A, 3), np.float32); al = np.zeros((A, A), np.float32); r = np.random.default_rng(9)
disp = lambda s: ImageFont.truetype(f'{FD}/veil-display.otf', s); txt = lambda s: ImageFont.truetype(f'{FD}/veil-text.otf', s)
def noise(h, w, b=2.0, seed=0, ax=1, ay=1, lo=1):
    q = np.random.default_rng(seed).standard_normal((h, w)); F = np.fft.rfft2(q); fy = np.fft.fftfreq(h)[:, None] * h * ay; fx = np.fft.rfftfreq(w)[None] * w * ax; f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1; o = np.fft.irfft2(F * np.where(f < lo, 0, f ** (-b / 2)), s=(h, w)); return o / (o.std() + 1e-9)
def sm(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def put(n, c, a): d = D[n]; rgb[d['y']:d['y'] + d['h'], d['x']:d['x'] + d['w']] = np.clip(c, 0, 1); al[d['y']:d['y'] + d['h'], d['x']:d['x'] + d['w']] = np.clip(a, 0, 1)
def sz(n): return D[n]['h'], D[n]['w']
def text_mask(n, s, f, cy=None, ls=0):
    h, w = sz(n); im = Image.new('L', (w * 2, h * 2)); g = ImageDraw.Draw(im); b = g.textbbox((0, 0), s, font=f); g.text((w - (b[2] - b[0]) / 2 - b[0], (cy if cy is not None else h) - (b[3] - b[1]) / 2 - b[1]), s, font=f, fill=255); return np.asarray(im.resize((w, h), Image.LANCZOS)) / 255.
def worn(h, w, seed, amt=.5): return 1 - sm(noise(h, w, 1.3, seed, lo=2), 1.55 - amt, 2.6 - amt) * .9 - sm(noise(h, w, .5, seed + 1, lo=20), 1.2, 2.4) * .5
for n, s, seed in (('num04', '04', 1), ('num02', '02', 2), ('num07', '07', 3)):
    h, w = sz(n); m = text_mask(n, s, disp(int(h * 2 * 1.30))); y, x = np.mgrid[0:h, 0:w]; b = np.where(m.max(0) > .1)[0]; xs = b.min(), b.max(); mid = (xs[0] + xs[1]) // 2; q = (xs[1] - xs[0]) / 4; t = h * .014
    for cx in (xs[0] + q * .93, xs[1] - q * .60): m = m * (1 - (np.abs(x - cx) < t) * ((y < h * .32) | (y > h * .68)))   # stencil bridges
    put(n, np.ones((h, w, 3)) * np.array([.46, .47, .48]), m * worn(h, w, seed, .55) * .80)
h, w = sz('stripes'); y, x = np.mgrid[0:h, 0:w]; st = (((x + y) / h * 1.0) % 1.0) < .5; c = np.where(st[..., None], np.array([.80, .47, .05]), np.array([.028, .028, .03])); put('stripes', c * (1 + noise(h, w, 1.6, 21)[..., None] * .07), worn(h, w, 22, .5))
h, w = sz('stripesW'); y, x = np.mgrid[0:h, 0:w]; st = (((x * .75 - y) / w * .62) % 1.0) < .5; put('stripesW', np.ones((h, w, 3)) * np.array([.52, .53, .55]), st * worn(h, w, 24, .45) * .85)
for i, n in enumerate(('stain1', 'stain2', 'stain3', 'stain4')):  # leaks running down
    h, w = sz(n); y, x = np.mgrid[0:h, 0:w]; s = noise(h, w, 1.5, 31 + i, .05, 1.0); d = noise(h, w, 1.8, 41 + i); L = (.35 + .65 * np.clip(noise(1, w, 1.2, 51 + i)[0] * .3 + .5, 0, 1))[None]; f = np.exp(-(y / h) / (.42 * L)) * sm(y / h, 0, .02); e = np.sin(np.clip(x / w, 0, 1) * np.pi) ** .8; a = np.clip((s * .5 + .55) * f * 1.25 + d * .05 * f, 0, 1) * e * (1 - sm(y / h, .9, 1)); col = np.array([[.014, .016, .02], [.02, .019, .018], [.03, .024, .017], [.02, .02, .02]][i]); put(n, np.ones((h, w, 3)) * col, a * .92)
h, w = sz('grime'); y, x = np.mgrid[0:h, 0:w]; b = noise(h, w, 1.8, 61); put('grime', np.ones((h, w, 3)) * np.array([.018, .018, .017]), np.clip((sm(y / h, .25, 1) ** 1.4) * (.85 + b * .3), 0, 1) * .85 * np.clip(np.minimum(x, w - x) / 40, 0, 1))
h, w = sz('moss'); y, x = np.mgrid[0:h, 0:w]; b = noise(h, w, 1.5, 65); f2 = noise(h, w, .5, 66, lo=20); a = sm(y / h + b * .16, .35, .85); put('moss', np.dstack([.028 + f2 * .008, .042 + f2 * .012, .018 + f2 * .004]), np.clip(a * (.8 + f2 * .2), 0, 1) * np.clip(np.minimum(x, w - x) / 60, 0, 1) * .9)
h, w = sz('oil'); y, x = np.mgrid[0:h, 0:w]; rr = np.hypot(x / w - .5, y / h - .5) * 2; b = noise(h, w, 2.2, 71); put('oil', np.ones((h, w, 3)) * .012, sm(1 - rr + b * .16, .22, .55) * .55)
h, w = sz('cracks'); b = np.abs(noise(h, w, 2.0, 75, lo=2)); y, x = np.mgrid[0:h, 0:w]; rr = np.hypot(x / w - .5, y / h - .5) * 2; put('cracks', np.ones((h, w, 3)) * .01, np.exp(-(b / .035) ** 2) * sm(1 - rr, .05, .4) * .8)
h, w = sz('line'); y, x = np.mgrid[0:h, 0:w]; put('line', np.ones((h, w, 3)) * np.array([.62, .37, .05]) * (1 + noise(h, w, 1.6, 81)[..., None] * .08), sm(np.minimum(y, h - 1 - y), 3, 8) * worn(h, w, 82, .75) * .82)
h, w = sz('leafA'); c = np.zeros((h * 2, w * 2, 3), np.float32) + np.array([.12, .07, .03], np.float32); a = np.zeros((h * 2, w * 2), np.float32); pal = np.array([[.26, .13, .04], [.20, .11, .04], [.32, .18, .055], [.12, .085, .035], [.10, .11, .035]])
for _ in range(230):
    p = r.normal(.5, .19, 2) * (w * 2, h * 2); L = r.uniform(20, 46); an = r.uniform(0, 6.28); t = np.linspace(0, 6.283, 22); px = np.cos(t) * L * .5; py = np.sin(t) * L * .27 * (1 - .35 * np.cos(t)); q = np.stack([px * np.cos(an) - py * np.sin(an), px * np.sin(an) + py * np.cos(an)], 1) + p; qi = np.round(q).astype(np.int32); cc = pal[r.integers(0, 5)] * r.uniform(.3, 1.05); cv2.fillPoly(c, [qi + 3], (.01, .01, .01), cv2.LINE_AA); cv2.fillPoly(a, [qi + 3], .8, cv2.LINE_AA); cv2.fillPoly(c, [qi], tuple(float(v) for v in cc), cv2.LINE_AA); cv2.fillPoly(a, [qi], 1.0, cv2.LINE_AA); d = np.array([np.cos(an), np.sin(an)]) * L * .5; cv2.line(c, tuple(int(v) for v in p - d), tuple(int(v) for v in p + d), tuple(float(v) for v in cc * 1.6), 2, cv2.LINE_AA)
put('leafA', cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA), cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA))
def tri_sign(n, glyph):
    h, w = sz(n); im = Image.new('RGBA', (w * 4, h * 4)); g = ImageDraw.Draw(im); W, H_ = w * 4, h * 4; g.polygon([(W * .5, H_ * .06), (W * .97, H_ * .92), (W * .03, H_ * .92)], fill=(8, 8, 8, 255)); g.polygon([(W * .5, H_ * .15), (W * .90, H_ * .875), (W * .10, H_ * .875)], fill=(214, 140, 14, 255)); g.polygon([(W * .53, H_ * .32), (W * .36, H_ * .62), (W * .49, H_ * .62), (W * .44, H_ * .82), (W * .64, H_ * .52), (W * .51, H_ * .52)], fill=(8, 8, 8, 255)); q = np.asarray(im.resize((w, h), Image.LANCZOS)) / 255.; put(n, q[..., :3] ** 2.2 * 1.0, q[..., 3] * worn(h, w, 90, .3))
tri_sign('warnHV', 0); tri_sign('warnBolt', 0)
def plate(n, s, bg, fg, f, bord=True, wear=.25):
    h, w = sz(n); m = text_mask(n, s, f); b = np.zeros((h, w)); b[3:-3, 3:-3] = 1; b[6:-6, 6:-6] = 0; m = np.maximum(m, b * bord); k = noise(h, w, 1.7, sum(map(ord, n)))[..., None] * .05; put(n, np.array(bg)[None, None] * (1 - m[..., None]) * (1 + k) + np.array(fg)[None, None] * m[..., None], np.clip(worn(h, w, len(n) * 7, wear) * 1.05, 0, 1))
W_ = (.62, .62, .6); K_ = (.045, .048, .052); plate('signMaint', 'MAINTENANCE', K_, W_, txt(78)); plate('signServer', 'SERVER ROOM', K_, W_, txt(78)); plate('signSecurity', 'SECURITY', K_, W_, txt(84)); plate('signExit', 'EXIT  ›', (.03, .20, .09), (.75, .78, .74), txt(92)); plate('signLoad', 'LOADING', (.55, .33, .03), (.02, .02, .02), txt(88)); plate('signNoEntry', 'NO ENTRY', (.36, .03, .02), (.72, .7, .66), txt(104)); plate('signLocker', 'LOCKERS', K_, W_, txt(84)); plate('signRelay', 'RELAY STATION 04', K_, W_, txt(136))
h, w = sz('arrow'); im = Image.new('L', (w * 2, h * 2)); g = ImageDraw.Draw(im); g.polygon([(w * 2 * .5, 30), (w * 2 * .86, h * 2 * .45), (w * 2 * .63, h * 2 * .45), (w * 2 * .63, h * 2 - 30), (w * 2 * .37, h * 2 - 30), (w * 2 * .37, h * 2 * .45), (w * 2 * .14, h * 2 * .45)], fill=255); put('arrow', np.ones((h, w, 3)) * np.array([.45, .46, .47]), np.asarray(im.resize((w, h), Image.LANCZOS)) / 255. * worn(h, w, 95, .6) * .75)
for n, lines in (('label1', 5), ('label2', 4), ('label3', 4)):
    h, w = sz(n); im = Image.new('L', (w * 4, h * 4), 200); g = ImageDraw.Draw(im); q = np.random.default_rng(lines + w); y = 22
    while y < h * 4 - 24: L = q.uniform(.4, .85) * w * 4; g.rectangle([18, y, 18 + L, y + 12], fill=30); y += 30
    g.rectangle([w * 4 * .6, h * 4 * .55, w * 4 - 18, h * 4 - 18], fill=40); put(n, np.asarray(im.resize((w, h), Image.LANCZOS))[..., None] / 255. * np.array([.52, .5, .44]) * .8, np.ones((h, w)) * worn(h, w, 101, .4))
for n in ('paper1', 'paper2', 'paper3'):
    h, w = sz(n); im = Image.new('L', (w * 4, h * 4), 235); g = ImageDraw.Draw(im); q = np.random.default_rng(len(n) + w + h + ord(n[-1])); g.rectangle([30, 28, w * 4 * .6, 58], fill=20); y = 92
    if n != 'paper2': g.rectangle([30, y, w * 4 - 30, y + h * 4 * .34], fill=90); g.polygon([(40, y + h * 1.30), (w * 1.6, y + h * .5), (w * 2.4, y + h * 1.0), (w * 3.4, y + h * .3), (w * 4 - 40, y + h * 1.30)], fill=50); y += h * 4 * .34 + 24
    while y < h * 4 - 30: L = q.uniform(.45, .9) * (w * 4 - 60); f = 25 if q.random() < .22 else 120; g.rectangle([30, y, 30 + L, y + (16 if f == 25 else 7)], fill=f); y += 26
    put(n, np.asarray(im.resize((w, h), Image.LANCZOS))[..., None] / 255. * np.array([.66, .62, .52]), np.ones((h, w)))
def screen(n, fn):
    h, w = sz(n); im = Image.new('RGB', (w * 3, h * 3), (2, 5, 8)); fn(ImageDraw.Draw(im), w * 3, h * 3); q = np.asarray(im.resize((w, h), Image.LANCZOS)) / 255.; put(n, q ** 2.2, np.ones((h, w)))
def cctv(g, w, h):
    q = np.random.default_rng(5); pw, ph = w / 3, h / 2
    for i in range(3):
        for j in range(2):
            x, y = i * pw + 6, j * ph + 6; X, Y = x + pw - 12, y + ph - 12; b = q.integers(40, 74); g.rectangle([x, y, X, Y], fill=(b, int(b * 1.15), int(b * 1.3))); vx, vy = x + (X - x) * q.uniform(.35, .65), y + (Y - y) * .36; f = lambda u: tuple(int(v * u) for v in (b, b * 1.15, b * 1.3))
            g.polygon([(x, Y), (vx - 16, vy + 14), (vx + 16, vy + 14), (X, Y)], fill=f(1.65)); g.polygon([(x, y), (vx - 16, vy - 10), (vx + 16, vy - 10), (X, y)], fill=f(.55)); g.rectangle([vx - 16, vy - 10, vx + 16, vy + 14], fill=f(2.0)); g.line([(x, y), (vx - 16, vy - 10)], fill=f(1.9), width=2); g.line([(X, y), (vx + 16, vy - 10)], fill=f(1.9), width=2)
            for k in range(3): u = .3 + k * .25; g.rectangle([vx - 6 * u * 4, y + (vy - y) * (1 - u) - 2, vx + 6 * u * 4, y + (vy - y) * (1 - u) + 2], fill=(225, 238, 245))
            g.rectangle([x + 6, Y - 18, x + 60, Y - 8], fill=f(2.6))
def plan(g, w, h):
    c = (90, 185, 235); g.rectangle([0, 0, w, h], fill=(3, 13, 24)); 
    for x in range(0, w, 34): g.line([(x, 0), (x, h)], fill=(7, 26, 42))
    for y in range(0, h, 34): g.line([(0, y), (w, y)], fill=(7, 26, 42))
    for q in ([.30, .12, .52, .5], [.52, .12, .78, .34], [.52, .34, .78, .72], [.30, .5, .52, .88], [.18, .3, .30, .82], [.78, .22, .9, .6]): g.rectangle([q[0] * w, q[1] * h, q[2] * w, q[3] * h], outline=c, width=4)
    for x, y in ((.4, .3), (.65, .22), (.62, .55), (.41, .7), (.24, .55)): g.ellipse([x * w - 9, y * h - 9, x * w + 9, y * h + 9], fill=(255, 168, 44))
    g.rectangle([.03 * w, .1 * h, .13 * w, .16 * h], fill=c); [g.rectangle([.03 * w, (.24 + i * .09) * h, (.08 + (i * 37 % 5) * .012) * w, (.27 + i * .09) * h], fill=(44, 98, 130)) for i in range(7)]
def wave(g, w, h):
    q = np.random.default_rng(8); g.rectangle([0, 0, w, h], fill=(3, 16, 26)); g.rectangle([14, 14, w - 14, 54], fill=(12, 58, 82)); n = 120; x0, x1 = 30, w - 30
    for i in range(n): t = i / n; e = (np.exp(-((t - .28) / .1) ** 2) + .85 * np.exp(-((t - .55) / .13) ** 2) + .5 * np.exp(-((t - .84) / .06) ** 2)); a = (.05 + e * q.uniform(.25, 1)) * h * .29; x = x0 + (x1 - x0) * t; g.line([(x, h * .53 - a), (x, h * .53 + a)], fill=(120, 214, 255), width=5)
    g.line([(x0 + (x1 - x0) * .46, 70), (x0 + (x1 - x0) * .46, h - 80)], fill=(255, 168, 44), width=4); g.rectangle([30, h - 56, w * .55, h - 38], fill=(40, 120, 160)); g.rectangle([w * .72, h - 60, w - 30, h - 34], fill=(200, 120, 24))
def log(g, w, h):
    q = np.random.default_rng(12); g.rectangle([0, 0, w, h], fill=(4, 12, 14)); g.rectangle([18, 18, w * .5, 44], fill=(90, 170, 170))
    for i in range(14): y = 70 + i * 28; g.rectangle([18, y, 90, y + 12], fill=(170, 110, 30)); g.rectangle([110, y, 110 + q.uniform(.2, .75) * (w - 150), y + 12], fill=(60, 118, 122))
screen('scrCCTV', cctv); screen('scrPlan', plan); screen('scrWave', wave); screen('scrLog', log); screen('scrOff', lambda g, w, h: (g.rectangle([0, 0, w, h], fill=(9, 12, 14)), g.rectangle([w * .44, h * .47, w * .56, h * .5], fill=(140, 40, 24))))
h, w = sz('blueprint'); im = Image.new('RGB', (w * 3, h * 3)); plan(ImageDraw.Draw(im), w * 3, h * 3); q = (np.asarray(im.resize((w, h), Image.LANCZOS)) / 255.); put('blueprint', q[..., ::1] ** 1.6 * .7 + np.array([.02, .045, .085]), np.ones((h, w)))
h, w = sz('keypad'); im = Image.new('RGB', (w * 4, h * 4), (12, 13, 15)); g = ImageDraw.Draw(im); g.rectangle([28, 24, w * 4 - 28, 120], fill=(6, 30, 20)); g.ellipse([w * 2 - 16, 56, w * 2 + 16, 88], fill=(255, 60, 30)); [g.rounded_rectangle([34 + c * 66, 160 + q * 84, 34 + c * 66 + 50, 160 + q * 84 + 60], 8, fill=(96, 100, 108)) for c in range(3) for q in range(4)]; put('keypad', (np.asarray(im.resize((w, h), Image.LANCZOS)) / 255.) ** 2.2, np.ones((h, w)))
h, w = sz('leds'); put('leds', np.zeros((h, w, 3)), np.zeros((h, w)))
# bleed colour under transparent texels so mips stay clean
out = np.dstack([np.clip(rgb, 0, 1) ** (1 / 2.2), al]); Image.fromarray((out * 255 + .5).astype(np.uint8), 'RGBA').save(OUT, quality=90, method=6, exact=True); print('decals ok')
