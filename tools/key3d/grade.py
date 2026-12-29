#!/usr/bin/env python3
"""16.0.0 — étalonnage des films (soie, carte, clé) vers le bleu du site : les violets reviennent autour du bleu de la marque (teinte 222°), les gris, les blancs et les verts ne bougent pas.
   python3 -I tools/key3d/grade.py <sortie.cube>            écrit la table 3D (33³) lue par ffmpeg (-vf lut3d=…)
   python3 -I tools/key3d/grade.py <entrée> <sortie> …      applique la même table à des images fixes (affiches, clé, téléphone)"""
import sys
import numpy as np

def grade(rgb):
    """rgb : float 0–1 (…, 3)"""
    mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn; r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    with np.errstate(divide='ignore', invalid='ignore'):
        h = np.where(d == 0, 0, np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4))) * 60
        s = np.where(mx == 0, 0, d / mx)
    k = np.clip((h - 222) / 8, 0, 1) * np.clip((318 - h) / 18, 0, 1)                  # 222° → 300° ; fondu aux deux bouts
    h2 = h + k * ((222 + (h - 222) * 0.30) - h)
    c = mx * s; x = c * (1 - np.abs((h2 / 60) % 2 - 1)); m = mx - c; z = np.zeros_like(c); i = (h2 // 60).astype(int) % 6
    out = np.stack([np.choose(i, [c, x, z, z, x, c]), np.choose(i, [x, c, c, x, z, z]), np.choose(i, [z, z, x, c, c, x])], -1) + m[..., None]
    return np.clip(out, 0, 1)

if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) == 1 and a[0].endswith('.cube'):
        n = 33; v = np.linspace(0, 1, n); b, g, r = np.meshgrid(v, v, v, indexing='ij'); t = grade(np.stack([r, g, b], -1)).reshape(-1, 3)
        with open(a[0], 'w') as f: f.write('LUT_3D_SIZE 33\n' + '\n'.join('%.6f %.6f %.6f' % tuple(p) for p in t) + '\n')
    elif len(a) >= 2 and len(a) % 2 == 0:
        from PIL import Image
        for i, o in zip(a[::2], a[1::2]):
            im = Image.open(i); al = im.getchannel('A') if im.mode == 'RGBA' else None
            q = Image.fromarray((grade(np.asarray(im.convert('RGB'), dtype=np.float32) / 255) * 255 + 0.5).astype('uint8'))
            if al is not None: q.putalpha(al)
            q.save(o, **({'quality': 92, 'method': 6} if o.endswith('.webp') else {}))
    else: sys.exit(__doc__)
