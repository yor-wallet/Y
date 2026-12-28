# Hauteur et normales du symbole Amvora, pour le graver en relief sur le bloc (tools/net3d/render.mjs). python3 -I tools/net3d/height.py <dossier de sortie>
import sys, os, numpy as np
from PIL import Image, ImageFilter
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); out = sys.argv[1]
a = Image.open(R + '/assets/brand/amvora-symbol.webp').split()[3]; N = 1024; k = N * .74 / a.height
a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS); m = Image.new('L', (N, N), 0); m.paste(a, ((N - a.width) // 2, (N - a.height) // 2))
h = np.zeros((N, N)); f = np.asarray(m, float) / 255
for r in (4, 9, 16): h += np.asarray(m.filter(ImageFilter.GaussianBlur(r)), float) / 255 / 3
h = np.clip((h - .18) / .64, 0, 1); h = h * h * (3 - 2 * h)
gy, gx = np.gradient(h); s = 26; n = np.dstack([-gx * s, gy * s, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(((n * .5 + .5) * 255).round().astype('uint8')).save(out + '/sym-n.png'); Image.fromarray((h * 255).astype('uint8')).save(out + '/sym-h.png'); m.save(out + '/sym-a.png')
