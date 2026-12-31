"""Shared skeleton (true horizontal T-pose) and analytic skin weights for every human in the game."""
import numpy as np
BONES = [('hips', -1, (0, .98, 0)), ('spine', 0, (0, 1.10, -.005)), ('spine2', 1, (0, 1.24, -.005)), ('chest', 2, (0, 1.37, -.01)), ('neck', 3, (0, 1.53, -.015)), ('head', 4, (0, 1.61, 0.)),
  ('clavL', 3, (.045, 1.478, -.012)), ('armL', 6, (.185, 1.466, -.014)), ('foreL', 7, (.46, 1.4655, -.018)), ('handL', 8, (.715, 1.4655, 0)), ('fingL', 9, (.808, 1.4655, .003)), ('thumbL', 9, (.75, 1.457, .036)),
  ('clavR', 3, (-.045, 1.478, -.012)), ('armR', 12, (-.185, 1.466, -.014)), ('foreR', 13, (-.46, 1.4655, -.018)), ('handR', 14, (-.715, 1.4655, 0)), ('fingR', 15, (-.808, 1.4655, .003)), ('thumbR', 15, (-.75, 1.457, .036)),
  ('thighL', 0, (.098, .93, 0)), ('shinL', 18, (.134, .53, .008)), ('footL', 19, (.152, .112, -.022)), ('toeL', 20, (.172, .03, .095)), ('thighR', 0, (-.098, .93, 0)), ('shinR', 22, (-.134, .53, .008)), ('footR', 23, (-.152, .112, -.022)), ('toeR', 24, (-.172, .03, .095)),
  ('tailBL', 0, (.09, 1.075, -.115)), ('tailBR', 0, (-.09, 1.075, -.115)), ('tailFL', 0, (.12, 1.085, .10)), ('tailFR', 0, (-.12, 1.085, .10))]
I = {b[0]: i for i, b in enumerate(BONES)}
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def weights(v, part):  # part: 'torso' 'coat' 'hood' 'head' 'leg' 'arm' per vertex
    x, y, z = v.T; n = len(v); W = np.zeros((n, len(BONES))); ax = np.abs(x); L = x > 0; s = lambda b: np.where(L, I[b + 'L'], I[b + 'R']); r = np.arange(n)
    def add(m, bone, w): np.add.at(W, (r[m], (bone[m] if isinstance(bone, np.ndarray) else np.full(m.sum(), I[bone]))), w[m])
    P = np.array(part); torso = np.isin(P, ['torso', 'coat']); arm = np.where(torso | (P == 'arm'), ss(.135, .235, ax) * ss(1.33, 1.41, y), 0); arm = np.where(P == 'arm', 1., arm); clav = np.where(torso, ss(.05, .15, ax) * ss(1.38, 1.46, y) * (1 - arm), 0); body = 1 - arm - clav
    e, h, f = ss(.405, .515, ax), ss(.700, .730, ax), ss(.797, .828, ax); th = np.where((P == 'arm') & (ax > .735), ss(.036, .056, z), 0); m = torso | (P == 'arm'); add(m, s('arm'), arm * (1 - e)); add(m, s('fore'), arm * e * (1 - h)); add(m, s('hand'), arm * h * (1 - f) * (1 - th)); add(m, s('fing'), arm * h * f * (1 - th)); add(m, s('thumb'), arm * h * th); add(m, s('clav'), clav)
    a, b, c = ss(1.02, 1.13, y), ss(1.15, 1.28, y), ss(1.28, 1.40, y); tail = np.where(P == 'coat', ss(1.075, .95, y) * .92, 0); hip = body * (1 - a); add(torso, 'hips', hip * (1 - tail)); add(torso, 'spine', body * a * (1 - b)); add(torso, 'spine2', body * a * b * (1 - c)); add(torso, 'chest', body * a * b * c)
    fb, lr = ss(-.04, .04, z), ss(-.012, .012, x); q = hip * tail; add(torso, 'tailFL', q * fb * lr); add(torso, 'tailFR', q * fb * (1 - lr)); add(torso, 'tailBL', q * (1 - fb) * lr); add(torso, 'tailBR', q * (1 - fb) * (1 - lr))
    hd = P == 'hood'; t1, t2 = ss(1.495, 1.565, y), ss(1.56, 1.65, y); add(hd, 'chest', 1 - t1); add(hd, 'neck', t1 * (1 - t2)); add(hd, 'head', t1 * t2); hd = P == 'head'; t2 = ss(1.53, 1.62, y); add(hd, 'neck', 1 - t2); add(hd, 'head', t2)
    lg = P == 'leg'; sl = ss(-.03, .03, x); tt = ss(1.0, .87, y); k, an = ss(.595, .465, y), ss(.155, .095, y); fx, fz = ax - .152, z + .022; pz = fz * np.cos(.2) + fx * np.sin(.2); to = ss(.095, .135, pz) * (y < .12)
    for sd, w in (('L', sl), ('R', 1 - sl)): add(lg, 'thigh' + sd, w * tt * (1 - k)); add(lg, 'shin' + sd, w * tt * k * (1 - an)); add(lg, 'foot' + sd, w * tt * k * an * (1 - to)); add(lg, 'toe' + sd, w * tt * k * an * to)
    add(lg, 'hips', 1 - tt); o = np.argsort(-W, axis=1)[:, :4]; w4 = np.take_along_axis(W, o, 1); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-9); q = np.round(w4 * 255).astype(int); q[:, 0] += 255 - q.sum(1); return o.astype(np.uint8), np.clip(q, 0, 255).astype(np.uint8)
