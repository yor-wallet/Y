#!/usr/bin/env python3
"""ICÔNE DE L'APPLICATION — AMVORA (05/12/2026, à la demande du propriétaire).

   Remplace l'icône DYT (couronne + DYT + orbite) par la marque Amvora : le A creux, l'orbite rouge et son point,
   sur le noir Amvora. Même géométrie que assets/brand/amvora-mark.svg et que l'animation d'ouverture, pour que
   l'icône, le site et le démarrage soient le même dessin.

   L'ANCIENNE ICÔNE N'EST PAS SUPPRIMÉE : brand/dyt-kit/ et brand/make_app_icon.py sont intacts.
   Pour revenir en arrière :  python3 -I brand/make_app_icon.py

   Source de vérité : brand/amvora-kit/*.svg  →  brand/amvora-kit/png/*-1024.png (rendus par Chromium).
   Ne jamais retoucher un PNG à la main : modifier le SVG, puis relancer les deux étapes.

   Étapes (depuis la racine du dépôt) :
     node brand/amvora-kit/render.mjs        # SVG -> PNG 1024 (Playwright / Chromium)
     python3 -I brand/make_amvora_icon.py    # PNG 1024 -> tous les assets de l'application

   Sorties
   - PWA / e-mails : assets/amvora/icons/icon-{180,192,512}.png + maskable-512.png
   - web           : assets/icons/favicon-{16,32,48}.png, icon-{192,512}.png, maskable-512.png,
                     apple-touch-icon-180.png ; favicon.ico et apple-touch-icon.png à la RACINE
   - démarrage iOS : assets/splash/ios-*.jpg (l'icône sur la page Amvora, halo rouge)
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

KIT = 'brand/amvora-kit/png/'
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

# ---------- 1. PWA + e-mails (le jeu réellement servi : manifest, apple-touch, gabarits d'e-mail) ----------
AMV = 'assets/amvora/icons/'
for s in (180, 192, 512):
    png(DARK, s, AMV + f'icon-{s}.png')
png(MASK, 512, AMV + 'maskable-512.png')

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
                            (229, 20, 27), .22 if dark else .07))
    s_ = int(min(W, H) * .30)
    c.alpha_composite(DARK.resize((s_, s_), LANCZOS), ((W - s_) // 2, cy - s_ // 2))
    c.convert('RGB').save(dest('assets/splash/' + f), quality=88, optimize=True, progressive=True)

# ---------- 5. vitrine ----------
DARK.resize((192, 192), LANCZOS).save(dest('welcome/img/app-icon.webp'), 'WEBP', quality=90, method=6)

print('icône Amvora écrite dans', OUT)
