"""Encodes the raw panorama buffers. rgb = sqrt(linear / 2)."""
import sys, numpy as np
from PIL import Image
src, out, sw, sh, cw, ch = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:7])
s = np.fromfile(src + '/sky.raw', np.float32).reshape(sh, sw, 3); n = np.random.default_rng(1).uniform(-.5, .5, s.shape[:2])[..., None] / 255
Image.fromarray((np.clip(np.sqrt(s / 2) + n, 0, 1) * 255 + .5).astype(np.uint8)).save(out + '/sky.webp', quality=88, method=6)
c = np.fromfile(src + '/city.raw', np.float32).reshape(ch, cw, 4); rgb = np.sqrt(np.clip(c[..., :3], 0, 2) / 2)
# bleed colour into transparent texels
import cv2
a = c[..., 3:4]; col = rgb * a; w = a.copy(); 
for k in (3, 9, 27): b = cv2.blur(col, (k, k)); wb = cv2.blur(w, (k, k))[..., None]; fill = b / np.maximum(wb, 1e-4); m = (a < .02); rgb = np.where(m & (wb > 1e-3), fill, rgb)
Image.fromarray((np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)]) * 255 + .5).astype(np.uint8), 'RGBA').save(out + '/city.webp', quality=90, method=6, exact=True)
