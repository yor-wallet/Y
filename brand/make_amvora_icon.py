#!/usr/bin/env python3
"""ICÔNE DE L'APPLICATION — AMVORA (05/12/2026, à la demande du propriétaire).

   Remplace l'icône DYT (couronne + DYT + orbite) par la marque Amvora : le A creux, l'orbite verte (option 3 du propriétaire, 06/12/2026) et son point,
   sur le noir Amvora. Même géométrie que assets/brand/amvora-mark.svg et que l'animation d'ouverture, pour que
   l'icône, le site et le démarrage soient le même dessin.

   L'ANCIENNE ICÔNE N'EST PAS SUPPRIMÉE : brand/dyt-kit/ et brand/make_app_icon.py sont intacts.
   Pour revenir en arrière :  python3 -I brand/make_app_icon.py

   Source de vérité : brand/amvora-kit/*.svg  →  brand/amvora-kit/png/*-1024.png (rendus par Chromium).
   Ne jamais retoucher un PNG à la main : modifier le SVG, puis relancer les deux étapes.

   Étapes (depuis la racine du dépôt) :
     node brand/amvora-kit/render.mjs lime   # SVG -> PNG 1024 (Playwright / Chromium)
     python3 -I brand/make_amvora_icon.py    # PNG 1024 -> tous les assets de l'application

   Sorties
   - logotype des écrans : assets/brand/om-logo-horizontal{,-white}.{png,webp} (noms conservés : les écrans les lisent déjà), dyt-logo-full.png
   - web           : assets/icons/favicon-{16,32,48}.png, icon-{192,512}.png, maskable-512.png,
                     apple-touch-icon-180.png ; favicon.ico et apple-touch-icon.png à la RACINE
   - démarrage iOS : assets/splash/ios-*.jpg (l'icône sur la page Amvora, halo vert)
   - vitrine       : welcome/img/app-icon.webp
   - Android       : drawable-nodpi/ic_launcher_{foreground,background}.png, ic_splash.png,
                     brand/play-store-icon-512.png
   Usage : python3 -I brand/make_amvora_icon.py [--out DOSSIER]   (--out écrit ailleurs : essai à blanc)
   Requiert : Pillow, numpy.
"""
import argparse
import os

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ap = argparse.ArgumentParser()
ap.add_argument('--out', default=ROOT)
OUT = os.path.abspath(ap.parse_args().out)
os.chdir(ROOT)

KIT = 'brand/amvora-kit/lime/png/'
LANCZOS = Image.LANCZOS
PAGE_DARK = (5, 5, 6)        # --page Amvora sombre
PAGE_LIGHT = (243, 243, 245)  # --bg Amvora clair


def master(name):
    return Image.open(f'{KIT}{name}-1024.png').convert('RGBA')


def dest(rel):
    p = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(p) or '.', exist_ok=True)
    return p


def png(img, size, rel):
    img.resize((size, size), LANCZOS).save(dest(rel), 'PNG', optimize=True)


DARK = master('icon-dark')
MASK = master('icon-maskable')
FG = master('icon-fg')
BG = master('icon-bg')
FAV = master('favicon')
FAV16 = master('favicon-16')

# ---------- 2. web (jeu historique, encore servi par les raccourcis du manifest et les anciens liens) ----------
A = 'assets/icons/'
png(FAV16, 16, A + 'favicon-16.png')
for s in (32, 48):
    png(FAV, s, A + f'favicon-{s}.png')
for s in (192, 512):
    png(DARK, s, A + f'icon-{s}.png')
png(MASK, 512, A + 'maskable-512.png')
png(DARK, 180, A + 'apple-touch-icon-180.png')
png(DARK, 180, 'apple-touch-icon.png')
# favicon.ico : les trois tailles dans un seul fichier, la 16 depuis son maître dédié.
# L'image de BASE doit être la plus grande : Pillow écarte toute taille supérieure à elle.
# append_images fournit les deux autres, appariées par leur taille.
FAV.resize((48, 48), LANCZOS).save(
    dest('favicon.ico'), 'ICO',
    sizes=[(16, 16), (32, 32), (48, 48)],
    append_images=[FAV16.resize((16, 16), LANCZOS), FAV.resize((32, 32), LANCZOS)],
)

# ---------- 3. Android ----------
R = 'android/app/src/main/res/'
png(FG, 432, R + 'drawable-nodpi/ic_launcher_foreground.png')
png(BG, 432, R + 'drawable-nodpi/ic_launcher_background.png')
png(FG, 432, R + 'drawable-nodpi/ic_splash.png')   # Android 12 : l'avant tient dans le cercle central
png(DARK, 512, 'brand/play-store-icon-512.png')

# ---------- 4. démarrage iOS ----------
def bloom(w, h, cx, cy, radius, rgb, peak):
    """Halo radial doux (le même que le fond de l'icône), en float pour éviter les cercles d'escalier."""
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - cx) / radius) ** 2 + ((yy - cy) / radius) ** 2)
    a = np.clip(1.0 - d, 0.0, 1.0) ** 2.2 * peak
    out = np.zeros((h, w, 4), np.uint8)
    out[..., 0], out[..., 1], out[..., 2] = rgb
    out[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


for f in sorted(os.listdir('assets/splash')):
    if not (f.startswith('ios-') and f.endswith('.jpg')):
        continue
    W, H = Image.open('assets/splash/' + f).size
    dark = f.endswith('-dark.jpg')
    c = Image.new('RGBA', (W, H), (PAGE_DARK if dark else PAGE_LIGHT) + (255,))
    cy = int(H * .47)
    c.alpha_composite(bloom(W, H, W // 2, cy, max(W, H) * .52,
                            (208, 245, 29), .20 if dark else .07))
    s_ = int(min(W, H) * .30)
    c.alpha_composite(DARK.resize((s_, s_), LANCZOS), ((W - s_) // 2, cy - s_ // 2))
    c.convert('RGB').save(dest('assets/splash/' + f), quality=88, optimize=True, progressive=True)

# ---------- 5. vitrine ----------
DARK.resize((288, 288), LANCZOS).save(dest('welcome/img/app-icon.webp'), 'WEBP', quality=90, method=6)

# ---------- 6. logotype horizontal (écrans de connexion, présentation, compte, accueil) ----------
for src, name in (('logo-horizontal-white', 'om-logo-horizontal-white'), ('logo-horizontal', 'om-logo-horizontal')):
    im = master(src)
    im.resize((720, 168), LANCZOS).save(dest(f'assets/brand/{name}.png'), 'PNG', optimize=True)
    if 'white' in name:
        im.resize((720, 168), LANCZOS).save(dest(f'assets/brand/{name}.webp'), 'WEBP', quality=92, method=6)
master('logo-horizontal-white').resize((1370, 319), LANCZOS).save(dest('assets/brand/dyt-logo-full.png'), 'PNG', optimize=True)

# ---------- 7. marque seule des en-têtes (assets/brand/logo-mark{,-light}.svg, lue par css/noirjaune.css) ----------
import re
_src = open('brand/amvora-kit/lime/icon-fg.svg', encoding='utf-8').read()
_defs = re.search(r'<defs>.*?</defs>', _src, re.S).group(0)
_g = re.search(r'<g transform="translate\(277 316\) scale\(3.92\)">(.*?)\n</g>', _src, re.S).group(1)
for _dark, _name in ((False, 'logo-mark'), (True, 'logo-mark-light')):
    _d = _defs
    if _dark:   # fond clair : lettre sombre, orbite plus profonde
        _d = (_d.replace('stop-color="#FFFFFF"/>', 'stop-color="#3A3E48"/>').replace('stop-color="#F2F4F8"', 'stop-color="#23262D"')
                .replace('stop-color="#C8CFDC"', 'stop-color="#14161A"').replace('#E9FF7E', '#A8CC00').replace('#D0F51D', '#7FA000').replace('#9BC400', '#5F7A00'))
    open(dest(f'assets/brand/{_name}.svg'), 'w', encoding='utf-8').write(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 6 124 88" width="124" height="88">\n<!-- AMVORA (option 3) : marque A + orbite verte, fond transparent (généré). -->\n' + _d + '\n' + _g + '\n</svg>\n')

print('icône Amvora écrite dans', OUT)
