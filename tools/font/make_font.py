"""Draws the original BLACK VEIL typefaces from code: Veil Display (tall, heavy) and Veil Text (wider, medium)."""
import sys, os, math
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.t2CharStringPen import T2CharStringPen
OUT = sys.argv[1]; H = 700; K = .5523
def rpoly(pts):  # [(x,y,r)] -> list of commands with rounded corners
    n = len(pts); out = []
    for i in range(n):
        (x0, y0, _), (x, y, r), (x1, y1, _) = pts[i - 1], pts[i], pts[(i + 1) % n]
        a = (x0 - x, y0 - y); b = (x1 - x, y1 - y); la = math.hypot(*a) or 1; lb = math.hypot(*b) or 1; r = min(r, la * .5 if pts[i - 1][2] else la, lb * .5 if pts[(i + 1) % n][2] else lb)
        if r < 1: out.append(('l', (x, y))); continue
        p = (x + a[0] / la * r, y + a[1] / la * r); q = (x + b[0] / lb * r, y + b[1] / lb * r); c1 = (p[0] + (x - p[0]) * K, p[1] + (y - p[1]) * K); c2 = (q[0] + (x - q[0]) * K, q[1] + (y - q[1]) * K); out.append(('l', p)); out.append(('c', c1, c2, q))
    return out
def area(c):
    p = [k[-1] for k in c]; return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2
class G:
    def __init__(s, w): s.w = w; s.c = []
    def add(s, pts, hole=False):
        pts = [(p + (0,)) if len(p) == 2 else p for p in pts]; a = sum(pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1] for i in range(len(pts)))
        if (a > 0) == hole: pts = pts[::-1]
        s.c.append(rpoly(pts)); return s
    def rect(s, x0, y0, x1, y1, r=(0, 0, 0, 0), hole=False): # bl br tr tl
        return s.add([(x0, y0, r[0]), (x1, y0, r[1]), (x1, y1, r[2]), (x0, y1, r[3])], hole)
def glyphs(W, S, T, R):
    g = {}; r = max(0, R - S * .82); W2 = W * .98; m = H / 2
    def O(w=W): return G(w).rect(0, 0, w, H, (R,) * 4).rect(S, T, w - S, H - T, (r,) * 4, True)
    def leg(q, x0, x1, y0=0, y1=H, s=S): q.add([(x0, y0), (x0 + s, y0), (x1 + s, y1), (x1, y1)]); return q
    a = G(W * 1.10); w = a.w; ap = S * .60; leg(a, 0, w / 2 - ap); leg(a, w - S, w / 2 + ap - S); a.rect(w * .2, 128, w * .8, 128 + T); g['A'] = a
    b = G(W); mm = m + 8; b.rect(0, 0, W, mm + T * .5, (0, R, R * .8, 0)).rect(0, mm - T * .5, W * .965, H, (0, R * .8, R, 0)).rect(S, T, W - S, mm - T * .5, (0, r, r, 0), True).rect(S, mm + T * .5, W * .965 - S, H - T, (0, r, r, 0), True); g['B'] = b
    yt, yb = H * .64, H * .36; g['C'] = G(W).add([(W, yt), (W, H, R), (0, H, R), (0, 0, R), (W, 0, R), (W, yb), (W - S, yb), (W - S, T, r), (S, T, r), (S, H - T, r), (W - S, H - T, r), (W - S, yt)])
    g['D'] = G(W).rect(0, 0, W, H, (0, R, R, 0)).rect(S, T, W - S, H - T, (0, r, r, 0), True)
    e = G(W * .86); w = e.w; e.rect(0, 0, S, H).rect(0, 0, w, T).rect(0, H - T, w, H).rect(0, m - T / 2, w * .9, m + T / 2); g['E'] = e
    f = G(W * .83); w = f.w; f.rect(0, 0, S, H).rect(0, H - T, w, H).rect(0, m - T / 2 - 10, w * .9, m + T / 2 - 10); g['F'] = f
    g['G'] = G(W).add([(W, yt + 10), (W, H, R), (0, H, R), (0, 0, R), (W, 0, R), (W, m + T * .35), (W * .5, m + T * .35), (W * .5, m - T * .65), (W - S, m - T * .65), (W - S, T, r), (S, T, r), (S, H - T, r), (W - S, H - T, r), (W - S, yt + 10)])
    g['H'] = G(W * 1.0).rect(0, 0, S, H).rect(W - S, 0, W, H).rect(0, m - T / 2, W, m + T / 2); g['I'] = G(S).rect(0, 0, S, H)
    w = W * .86; g['J'] = G(w).add([(w, H), (w, 0, R), (0, 0, R), (0, H * .30), (S, H * .30), (S, T, r), (w - S, T, r), (w - S, H)])
    k = G(W * 1.05); w = k.w; k.rect(0, 0, S, H); k.add([(S * .9, m - S * .95), (S * .9, m + S * .35), (w - S * 1.12, H), (w - S * .02, H), (S * 1.55, m + S * .05)]); k.add([(S * 1.32, m + S * .62), (w - S * 1.08, 0), (w + S * .06, 0), (S * 2.1, m + S * 1.05)]); g['K'] = k
    g['L'] = G(W * .82).rect(0, 0, S, H).rect(0, 0, W * .82, T)
    w = W * 1.38; q = G(w).rect(0, 0, S, H).rect(w - S, 0, w, H); d = S * .98; q.add([(S * .2, H), (S * 1.12, H), (w / 2 + d * .42, H * .20), (w / 2 - d * .42, H * .20)]).add([(w - S * .2, H), (w - S * 1.12, H), (w / 2 - d * .42, H * .20), (w / 2 + d * .42, H * .20)]); g['M'] = q
    w = W * 1.06; g['N'] = G(w).rect(0, 0, S, H).rect(w - S, 0, w, H).add([(S * .15, H), (S * 1.1, H), (w - S * .15, 0), (w - S * 1.1, 0)])
    g['O'] = O(); p = G(W * .97); w = p.w; p.rect(0, 0, S, H).rect(0, m - T * .85, w, H, (0, R, R, 0)).rect(S, m + T * .15, w - S, H - T, (0, r, r, 0), True); g['P'] = p
    q = O(); q.add([(W * .52, H * .17), (W * .52 + S * .95, H * .17), (W * 1.04, -46), (W * 1.04 - S * .95, -46)]); g['Q'] = q
    q = G(W); q.rect(0, 0, S, H).rect(0, m - T * .7, W * .98, H, (0, R, R, 0)).rect(S, m + T * .3, W * .98 - S, H - T, (0, r, r, 0), True).add([(W * .34, m), (W * .34 + S * 1.04, m), (W * 1.02, 0), (W * 1.02 - S * 1.08, 0)]); g['R'] = q
    h1, h2 = m - T / 2, m + T / 2; g['S'] = G(W).add([(W, H * .69), (W, H, R), (0, H, R), (0, h1 + 6, R), (W - S, h1 + 6, r), (W - S, T, r), (S, T, r), (S, H * .31), (0, H * .31), (0, 0, R), (W, 0, R), (W, h2 + 6, R), (S, h2 + 6, r), (S, H - T, r), (W - S, H - T, r), (W - S, H * .69)])
    w = W * .94; g['T'] = G(w).rect(0, H - T, w, H).rect(w / 2 - S / 2, 0, w / 2 + S / 2, H); g['U'] = G(W).add([(0, H), (0, 0, R), (W, 0, R), (W, H), (W - S, H), (W - S, T, r), (S, T, r), (S, H)])
    q = G(W * 1.08); w = q.w; ap = S * .60; q.add([(0, H), (S, H), (w / 2 - ap + S, 0), (w / 2 - ap, 0)]).add([(w - S, H), (w, H), (w / 2 + ap, 0), (w / 2 + ap - S, 0)]); g['V'] = q
    q = G(W * 1.58); w = q.w; s = S * .92
    for a0, a1 in ((0, w * .235), (w - s, w - w * .235 - s)): q.add([(a0, H), (a0 + s, H), (a1 + s, 0), (a1, 0)])
    q.add([(w / 2 - s / 2, H * .92), (w / 2 + s / 2, H * .92), (w * .235 + s * .95, 0), (w * .235, 0)]).add([(w / 2 - s / 2, H * .92), (w / 2 + s / 2, H * .92), (w - w * .235, 0), (w - w * .235 - s * .95, 0)]); g['W'] = q
    q = G(W * 1.08); w = q.w; q.add([(0, 0), (S * 1.08, 0), (w, H), (w - S * 1.08, H)]).add([(0, H), (S * 1.08, H), (w, 0), (w - S * 1.08, 0)]); g['X'] = q
    q = G(W * 1.08); w = q.w; q.rect(w / 2 - S / 2, 0, w / 2 + S / 2, H * .42).add([(0, H), (S * 1.05, H), (w / 2 + S / 2, H * .36), (w / 2 - S / 2, H * .36)]).add([(w, H), (w - S * 1.05, H), (w / 2 - S / 2, H * .36), (w / 2 + S / 2, H * .36)]); g['Y'] = q
    w = W * .92; g['Z'] = G(w).rect(0, H - T, w, H).rect(0, 0, w, T).add([(0, T * .9), (S * 1.12, T * .9), (w, H - T * .9), (w - S * 1.12, H - T * .9)])
    D = W * .98; g['0'] = O(D); q = G(W * .62); w = q.w; q.rect(w - S, 0, w, H).add([(w - S * .6, H), (w - S * .6, H - T * 1.1), (0, H * .70), (0, H * .70 + T * 1.05), (w - S, H)]); g['1'] = q
    g['2'] = G(D).add([(0, H * .68), (0, H, R), (D, H, R), (D, H * .56, R * .7), (S * 1.15, T), (D, T), (D, 0), (0, 0), (0, T * .9), (D - S, H * .52, r), (D - S, H - T, r), (S, H - T, r), (S, H * .68)])
    q = G(D); q.add([(0, H * .69), (0, H, R), (D * .97, H, R), (D * .97, m + 6, R * .8), (D * .8, m + 6), (D, m + 6, R * .8), (D, 0, R), (0, 0, R), (0, H * .31), (S, H * .31), (S, T, r), (D - S, T, r), (D - S, h1 + 6, r), (D * .30, h1 + 6), (D * .30, h2 + 6), (D * .97 - S, h2 + 6, r), (D * .97 - S, H - T, r), (S, H - T, r), (S, H * .69)]); g['3'] = q
    w = W * 1.05; g['4'] = G(w).rect(w - S * 1.55, 0, w - S * .55, H).rect(0, H * .19, w, H * .19 + T).add([(0, H * .19 + T * .5), (S * 1.04, H * .19 + T * .5), (w - S * .62, H), (w - S * 1.62, H)])
    g['5'] = G(D).add([(D * .95, H), (0, H), (0, H * .44), (S, H * .44), (S, H * .50, r * .6), (D - S, H * .50, r), (D - S, T, r), (S, T, r), (S, H * .30), (0, H * .30), (0, 0, R), (D, 0, R), (D, H * .50 + T, R), (S, H * .50 + T), (S, H - T), (D * .95, H - T)])
    q = G(D).add([(D, H * .70), (D, H, R), (0, H, R), (0, 0, R), (D, 0, R), (D, H * .55, R), (S, H * .55), (S, H - T, r), (D - S, H - T, r), (D - S, H * .70)]).rect(S, T, D - S, H * .55 - T, (r,) * 4, True); g['6'] = q
    w = W * .9; g['7'] = G(w).rect(0, H - T, w, H).add([(w * .16, 0), (w * .16 + S * 1.06, 0), (w, H - T * .5), (w - S * 1.08, H - T * .5)])
    q = G(D).rect(0, 0, D, mm + T * .5, (R, R, R * .8, R * .8)).rect(D * .02, mm - T * .5, D * .98, H, (R * .8, R * .8, R, R)).rect(S, T, D - S, mm - T * .5, (r,) * 4, True).rect(S * 1.02, mm + T * .5, D - S * 1.02, H - T, (r,) * 4, True); g['8'] = q
    q = G(D).add([(0, H * .30), (0, 0, R), (D, 0, R), (D, H, R), (0, H, R), (0, H * .45, R), (D - S, H * .45), (D - S, T, r), (S, T, r), (S, H * .30)]).rect(S, H * .45 + T, D - S, H - T, (r,) * 4, True); g['9'] = q
    dt = S * 1.02; g['.'] = G(dt).rect(0, 0, dt, dt); g[','] = G(dt).add([(0, dt), (dt, dt), (dt, dt * .3), (dt * .35, -dt * .8), (0, -dt * .8), (dt * .2, 0), (0, 0)]); g[':'] = G(dt).rect(0, H * .1, dt, H * .1 + dt).rect(0, H * .58, dt, H * .58 + dt); g['-'] = G(W * .62).rect(0, m - T * .5, W * .62, m + T * .5); g['\u2013'] = G(W * .95).rect(0, m - T * .5, W * .95, m + T * .5); g['\u2014'] = G(W * 1.7).rect(0, m - T * .5, W * 1.7, m + T * .5)
    g['/'] = G(W * .78).add([(0, -40), (S * .8, -40), (W * .78, H + 40), (W * .78 - S * .8, H + 40)]); ap = [(0, H), (dt * .9, H), (dt * .9, H * .84), (dt * .45, H * .70), (0, H * .70), (dt * .25, H * .84), (0, H * .84)]; g['\u2019'] = G(dt * .9).add(ap); g["'"] = G(dt * .8).rect(0, H * .72, dt * .8, H); g['"'] = G(dt * 2.1).rect(0, H * .72, dt * .8, H).rect(dt * 1.3, H * .72, dt * 2.1, H)
    g['\u201d'] = G(dt * 2.2).add(ap).add([(x + dt * 1.25, y) for x, y in ap]); lq = [(dt * .9 - x, H * 1.7 - y) for x, y in ap]; g['\u201c'] = G(dt * 2.2).add(lq).add([(x + dt * 1.25, y) for x, y in lq]); g['\u2018'] = G(dt * .9).add(lq)
    g['!'] = G(dt).rect(0, 0, dt, dt).add([(dt * .08, dt * 1.6), (dt * .92, dt * 1.6), (dt, H), (0, H)]); q = G(D * .95); w = q.w; q.add([(0, H * .68), (0, H, R), (w, H, R), (w, H * .50, R * .7), (w * .5 + S * .5, H * .36, 10), (w * .5 + S * .5, dt * 1.6), (w * .5 - S * .5, dt * 1.6), (w * .5 - S * .5, H * .42, 10), (w - S, H * .56, r * .6), (w - S, H - T, r), (S, H - T, r), (S, H * .68)]).rect(w * .5 - dt / 2, 0, w * .5 + dt / 2, dt); g['?'] = q
    g['+'] = G(W * .9).rect(0, m - T * .5, W * .9, m + T * .5).rect(W * .45 - T * .5, m - W * .45, W * .45 + T * .5, m + W * .45); g['('] = G(W * .5).add([(W * .5, H + 30), (S * .5, H + 30, R), (0, H - 60, 60), (0, 60, 60), (S * .5, -30, R), (W * .5, -30), (W * .5, T - 40), (S, T, r), (S, H - T, r), (W * .5, H - T + 40)]); g[')'] = G(W * .5).add([(W * .5 - x, y, rr) for x, y, rr in [(W * .5, H + 30, 0), (S * .5, H + 30, R), (0, H - 60, 60), (0, 60, 60), (S * .5, -30, R), (W * .5, -30, 0), (W * .5, T - 40, 0), (S, T, r), (S, H - T, r), (W * .5, H - T + 40, 0)]])
    c = S * .86; w = W * .62; g['\u203a'] = G(w).add([(0, m + W * .62), (c, m + W * .62), (w, m), (c, m - W * .62), (0, m - W * .62), (w - c, m)]); g['\u2039'] = G(w).add([(w, m + W * .62), (w - c, m + W * .62), (0, m), (w - c, m - W * .62), (w, m - W * .62), (c, m)]); g['%'] = G(W * 1.7).rect(0, H * .5, W * .72, H, (R * .7,) * 4).rect(S * .72, H * .5 + T * .72, W * .72 - S * .72, H - T * .72, (r * .5,) * 4, True).rect(W * .98, 0, W * 1.7, H * .5, (R * .7,) * 4).rect(W * .98 + S * .72, T * .72, W * 1.7 - S * .72, H * .5 - T * .72, (r * .5,) * 4, True).add([(W * .36, 0), (W * .36 + S * .8, 0), (W * 1.34, H), (W * 1.34 - S * .8, H)]); g['\u00b7'] = G(dt).rect(0, m - dt / 2, dt, m + dt / 2); g['&'] = O(W); g['|'] = G(S * .6).rect(0, -60, S * .6, H + 60); g['\u00d7'] = G(W * .9).add([(0, m - W * .45), (S * .9, m - W * .45), (W * .9, m + W * .45), (W * .9 - S * .9, m + W * .45)]).add([(0, m + W * .45), (S * .9, m + W * .45), (W * .9, m - W * .45), (W * .9 - S * .9, m - W * .45)]); return g
def build(name, W, S, T, R, sb, space, path):
    g = glyphs(W, S, T, R); order = ['.notdef', 'space'] + ['g%04x' % ord(c) for c in g]; cmap = {32: 'space', 0xa0: 'space'}; cs, mt = {}, {}
    p = T2CharStringPen(space, None); cs['.notdef'] = p.getCharString(); mt['.notdef'] = (space, 0); p = T2CharStringPen(space, None); cs['space'] = p.getCharString(); mt['space'] = (space, 0)
    tight = {'A': .25, 'V': .25, 'T': .4, 'Y': .25, 'L': .75, 'J': .7, 'X': .4, '/': .5, '7': .7, 'K': .75, 'W': .4, 'F': .8, 'P': .85}
    for c, q in g.items():
        n = 'g%04x' % ord(c); k = sb * tight.get(c, 1); adv = int(q.w + k * 2); p = T2CharStringPen(adv, None); o = lambda z: (round(z[0] + k), round(z[1]))
        for ct in q.c:
            p.moveTo(o(ct[0][-1])); 
            for m in ct[1:]: (p.lineTo(o(m[1])) if m[0] == 'l' else p.curveTo(o(m[1]), o(m[2]), o(m[3])))
            if ct[0][0] == 'c': pass
            p.closePath()
        cs[n] = p.getCharString(); mt[n] = (adv, int(k)); cmap[ord(c)] = n
        if c.isalpha() and c.isupper(): cmap[ord(c.lower())] = n
    fb = FontBuilder(1000, isTTF=False); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupCFF(name.replace(' ', ''), {'FullName': name}, cs, {}); fb.setupHorizontalMetrics(mt); fb.setupHorizontalHeader(ascent=820, descent=-180); fb.setupNameTable({'familyName': name, 'styleName': 'Regular', 'copyright': 'Original typeface made for BLACK VEIL'}); fb.setupOS2(sTypoAscender=820, sTypoDescender=-180, usWinAscent=880, usWinDescent=220, sCapHeight=700, sxHeight=700); fb.setupPost(); fb.save(path + '.otf'); fb.font.flavor = 'woff'; fb.font.save(path + '.woff'); print(name, os.path.getsize(path + '.woff'))
build('Veil Display', 268, 104, 92, 100, 21, 165, f'{OUT}/veil-display')
build('Veil Text', 322, 84, 76, 128, 34, 210, f'{OUT}/veil-text')
