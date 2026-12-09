#!/usr/bin/env python3
"""LOGO AMVORA — version 2D à plat (09/12/2026).
   Demandes du propriétaire : « tu peux changer les couleurs, le design du logo pour un meilleur résultat », puis « enlève le 3D, 2D propre ».
   Les FORMES du logo ne changent pas (mêmes contours, pris pixel par pixel dans le logo détouré) ; seul le rendu passe à plat :
   - plus de relief ni de reflets : chaque zone reçoit un aplat (encre ; teinte claire pour les faces claires du A et des lettres ;
     bleu ; bleu clair pour les reflets bleus) ;
   - plus de lueurs : les halos semi-transparents (sous le cartouche, autour de l'orbite) sont retirés ;
   - cartouche « AMT | Founded by … » : fond encre, texte blanc, filet bleu.
   Deux versions : claire (encre #0F1A1F) et sombre (lettres blanches). Source : brand/originals/amvora-logo-3d-cutout.webp (le logo 3D détouré).
   Sorties : assets/brand/amvora-logo{,-768}.webp (clair, remplace le rendu 3D) et amvora-logo-dark{,-768}.webp (sombre) ;
   le fichier 3D d'origine reste dans brand/originals/ et se régénère avec brand/make_amvora_logo.py.
   Usage : python3 -I brand/make_amvora_logo_flat.py [SOURCE] [DOSSIER]"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); os.chdir(ROOT)
src = sys.argv[1] if len(sys.argv) > 1 else 'brand/originals/amvora-logo-3d-cutout.webp'   # le logo 3D détouré (sortie de make_amvora_logo.py, gardée)
out_dir = sys.argv[2] if len(sys.argv) > 2 else 'assets/brand'
a = np.asarray(Image.open(src).convert('RGBA')).astype(float)
rgb, al = a[..., :3], a[..., 3] / 255
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
L = rgb.mean(2); H, W = al.shape
yy, xx = np.mgrid[0:H, 0:W]
CUT = int(sys.argv[3]) if len(sys.argv) > 3 else 934
pill = (yy >= 830) & (yy <= 975) & (xx >= 280) & (xx <= 1256)
solid = al >= .55
solid = nd.binary_opening(solid, iterations=1) | (solid & pill)
blue = (b > r + 45) & (b > g + 10)
light = L > 165
solid &= yy < CUT                                     # lueur bleue sous le cartouche : retirée
# reflets bleus posés sur les lettres (bas des jambes du A, pieds des A d'AMVORA) : ils deviennent de l'encre, comme la lettre
lab, n = nd.label(solid & blue); area = nd.sum(np.ones_like(al), lab, range(1, n + 1))
for i, sl in enumerate(nd.find_objects(lab)):
    y0, y1 = sl[0].start, sl[0].stop
    if (area[i] < 8000 and y0 >= 350 and y1 <= 470) or (area[i] < 1100 and y0 >= 590 and y1 <= 660):
        blue[lab == i + 1] = False; light[lab == i + 1] = False
def build(ink, ink2, wht, blu, blu2, pillbg):
    o = np.zeros((H, W, 4))
    def put(m, c): o[m, :3] = c; o[m, 3] = 255
    put(solid & ~blue & ~light & ~pill, ink)
    put(solid & ~blue & ~light & pill, pillbg)
    put(solid & ~blue & light & ~pill, ink2)
    put(solid & ~blue & light & pill, wht)
    put(solid & blue & (L < 150), blu)
    put(solid & blue & (L >= 150), blu2)
    return Image.fromarray(o.round().astype(np.uint8), 'RGBA')
def save(img, name):
    img.save(os.path.join(out_dir, name + '.webp'), 'WEBP', lossless=True, quality=100, method=6, exact=True)
    img.resize((768, round(img.height * 768 / img.width)), Image.LANCZOS).save(os.path.join(out_dir, name + '-768.webp'), 'WEBP', lossless=True, quality=100, method=6, exact=True)
os.makedirs(out_dir, exist_ok=True)
save(build((15, 26, 31), (94, 108, 117), (255, 255, 255), (31, 111, 235), (78, 161, 255), (15, 26, 31)), 'amvora-logo')
save(build((255, 255, 255), (168, 182, 199), (255, 255, 255), (64, 140, 255), (120, 186, 255), (28, 38, 52)), 'amvora-logo-dark')
print('ok')
