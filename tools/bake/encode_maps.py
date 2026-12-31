"""Turns raw baker planes into compact images for the web build."""
import sys, os, numpy as np
from PIL import Image
pre, n, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
rd = lambda e: np.fromfile(pre + e, np.uint8).reshape(n, n)
tot = 0
def save(im, name, q, sub=0):
    global tot
    p = os.path.join(out, name); im.save(p, 'JPEG', quality=q, subsampling=sub, optimize=True); tot += os.path.getsize(p)
save(Image.fromarray(np.dstack([rd('.b0'), rd('.b1'), rd('.b2')])), 'lm_base.jpg', 90)
for g in range(8): save(Image.fromarray(rd(f'.g{g}')), f'lm_g{g}.jpg', 90)
d = Image.fromarray(np.dstack([rd('.d0'), rd('.d1'), rd('.d2')])).resize((n // 2, n // 2), Image.BILINEAR)
save(d, 'lm_dir.jpg', 88); save(Image.fromarray(rd('.wet')).resize((n // 2, n // 2), Image.BILINEAR), 'lm_wet.jpg', 82)
print(f'light maps {tot/1e6:.2f} MB')
