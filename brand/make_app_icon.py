#!/usr/bin/env python3
"""ICÔNE D'APPLICATION AMVORA — style « Solo Leveling » (20.1.1.19, 09/12/2026).

Demande du propriétaire : « j'ai bien dit : rien de l'ancien » — l'icône de l'application, le favicon, les écrans de démarrage iPhone et les couleurs
du manifeste n'ont plus rien de l'ancien rendu (kit DYT 3D, puis logo AMVORA TECHNOLOGIES large sur fond blanc, illisible en petit).
L'icône est l'EMBLÈME du nouveau logo (monogramme A en cristal, orbite et étincelle, cercle magique) sur le fond nuit de l'application,
dessiné par brand/make_amvora_logo_solo.py (mêmes formes, mêmes couleurs) ; aucune lettre : un monogramme se lit à 16 px.

Sorties (racine du dépôt, ou --out DOSSIER pour un essai à blanc)
  web      assets/icons/favicon-{16,32,48}.png (monogramme + orbite seuls), icon-{192,512}.png (coins arrondis), maskable-512.png (plein cadre, zone sûre 80 %),
           apple-touch-icon-180.png et apple-touch-icon.png à la racine (plein cadre, iOS arrondit lui-même), favicon.ico (16, 32, 48)
           + les anciens noms dyt-icone-*.png (le gabarit de confirmation de l'authentification Supabase charge dyt-icone-192.png : même image, plus de DYT)
  iPhone   assets/splash/ios-*.jpg (24 images) : fond nuit + halo + logo blanc, comme l'écran d'ouverture de l'application (toujours sombre) ;
           les variantes « light » sont donc identiques aux « dark » : un seul enchaînement, sans éclair clair puis sombre
  vitrine  welcome/img/app-icon.webp (96 points × 3)
  Android  drawable-nodpi/ic_launcher_foreground.png + ic_launcher_background.png (couches adaptatives 432 px, zone sûre 66 %), ic_splash.png (= premier plan),
           brand/play-store-icon-512.png
Sources vectorielles : brand/originals/amvora-icon-*.svg

Usage (racine du dépôt) :  python3 -I brand/make_app_icon.py [--out DOSSIER]      Besoin : Pillow, numpy ; Chromium via tools/render-svg.mjs
Ne pas lancer brand/make_assets.py ni brand/make_dyt.py : anciens générateurs, ils écraseraient l'icône."""
import argparse, os, sys
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import make_amvora_logo_solo as L                      # noqa: E402  (formes et palette du logo)

ap = argparse.ArgumentParser(); ap.add_argument('--out', default=ROOT); OUT = os.path.abspath(ap.parse_args().out)
os.chdir(ROOT)
LANCZOS = Image.LANCZOS
NAVY = (7, 10, 19)                                      # #070A13, le fond sombre de l'application

# cadrages (coordonnées du logo : monogramme centré en x = 768, y ≈ 296)
CX, CY = 768, 298
def square(side, cx=CX, cy=CY): return (cx - side / 2, cy - side / 2, side, side)
VB_ANY = square(780)         # icône « any » et apple-touch : le cercle magique occupe ~76 % du côté, le A 45 %
VB_MASK = square(1000)       # maskable : tout le motif tient dans le cercle de zone sûre (80 %)
VB_SMALL = square(720, cy=292)   # favicon : monogramme + orbite seuls, plus gros


def bg_svg(vb):
    """Fond nuit + lueur cobalt au centre + touche violette en bas à droite (aplats doux, aucun relief)."""
    x, y, w, h = vb
    return ('<defs><radialGradient id="ib1" cx=".5" cy=".46" r=".62"><stop offset="0" stop-color="#2D4FE8" stop-opacity=".46"/><stop offset=".55" stop-color="#1B2A8A" stop-opacity=".2"/><stop offset="1" stop-color="#070A13" stop-opacity="0"/></radialGradient>'
            '<radialGradient id="ib2" cx=".84" cy=".9" r=".55"><stop offset="0" stop-color="#7A4DFF" stop-opacity=".36"/><stop offset="1" stop-color="#7A4DFF" stop-opacity="0"/></radialGradient></defs>'
            '<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#070A13"/><rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="url(#ib1)"/><rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="url(#ib2)"/>'
            % (x, y, w, h, x, y, w, h, x, y, w, h))


def icon_svg(vb, bare=False, ball_k=.58, background=True):
    svg = L.build('sombre', emblem_only=True, vb=vb, ball_k=ball_k, bare=bare)
    if not background: return svg
    head, rest = svg.split('>', 1)
    return head + '>' + bg_svg(vb) + rest


def render(name, vb, px, **kw):
    """Rend l'icône à px × px (opaque si background) via Chromium ; la source SVG est écrite dans brand/originals/."""
    return L.render(icon_svg(vb, **kw), name, int(vb[2]), int(vb[3]), px / vb[2])


def rounded(im, frac=.2237):
    w, h = im.size; k = 4
    m = Image.new('L', (w * k, h * k), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * k - 1, h * k - 1), radius=int(w * k * frac), fill=255)
    out = im.convert('RGBA'); out.putalpha(m.resize((w, h), LANCZOS)); return out


def dest(rel):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True); return p


def png(im, rel, size=None):
    if size and im.size != (size, size): im = im.resize((size, size), LANCZOS)
    im.save(dest(rel), 'PNG', optimize=True)


# ---------- 1. rendus ----------
any1024 = render('amvora-icon-any', VB_ANY, 1024).convert('RGB')
mask1024 = render('amvora-icon-maskable', VB_MASK, 1024).convert('RGB')
small512 = render('amvora-icon-small', VB_SMALL, 512, bare=True, ball_k=.8).convert('RGB')
fg864 = render('amvora-icon-android-fg', VB_MASK, 864, background=False)                        # transparent : le fond est la couche « background »
bg432 = L.render('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 432 432" width="432" height="432">' + bg_svg((0, 0, 432, 432)) + '</svg>', 'amvora-icon-android-bg', 432, 432, 1).convert('RGB')

# ---------- 2. web ----------
A = 'assets/icons/'
for s in (16, 32, 48): png(rounded(small512.resize((s, s), LANCZOS), .2), A + f'favicon-{s}.png')
for s in (192, 512): png(rounded(any1024.resize((s, s), LANCZOS)), A + f'icon-{s}.png')
png(mask1024.resize((512, 512), LANCZOS), A + 'maskable-512.png')
apple = any1024.resize((180, 180), LANCZOS)
png(apple, A + 'apple-touch-icon-180.png'); png(apple, 'apple-touch-icon.png')
ico = [rounded(small512.resize((s, s), LANCZOS), .2) for s in (16, 32, 48)]
ico[-1].save(dest('favicon.ico'), format='ICO', sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:-1])
# anciens noms (gabarit de confirmation Supabase, vieux e-mails) : même image
for s in (192, 512): png(rounded(any1024.resize((s, s), LANCZOS)), A + f'dyt-icone-{s}.png')
for s in (192, 512): png(mask1024.resize((s, s), LANCZOS), A + f'dyt-icone-maskable-{s}.png')
png(apple, A + 'dyt-icone-180.png'); png(rounded(small512.resize((32, 32), LANCZOS), .2), A + 'dyt-icone-32.png')

# ---------- 3. Android ----------
R = 'android/app/src/main/res/'
fg = fg864.resize((432, 432), LANCZOS)
fg.save(dest(R + 'drawable-nodpi/ic_launcher_foreground.png'), 'PNG', optimize=True)
fg.save(dest(R + 'drawable-nodpi/ic_splash.png'), 'PNG', optimize=True)                          # Android 12 : le premier plan dans le cercle central
bg432.save(dest(R + 'drawable-nodpi/ic_launcher_background.png'), 'PNG', optimize=True)
mask1024.resize((512, 512), LANCZOS).save(dest('brand/play-store-icon-512.png'), 'PNG', optimize=True)

# ---------- 4. écrans de démarrage iPhone (même image en « light » et « dark » : l'écran d'ouverture est toujours sombre) ----------
logo = Image.open('assets/brand/amvora-logo-dark.webp').convert('RGBA')
box = logo.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox(); logo = logo.crop(box)   # le logo sans ses marges transparentes
yy, xx = None, None
def splash(W, H):
    cx, cy = W / 2, H * .44
    lw = min(W, H) * .80                                  # largeur du logo (≈ 300 pt sur 375 pt, comme l'écran d'ouverture)
    lh = lw * logo.height / logo.width
    cy = min(cy, H / 2 - lh * .1)
    yg, xg = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.hypot(xg - cx, (yg - cy) * 1.0) / (min(W, H) * .62)          # halo : cobalt au centre, violet à la lisière, comme .amsp-halo
    base = np.zeros((H, W, 3), np.float32); base[:] = NAVY
    k1 = np.clip(1 - d, 0, 1) ** 1.6; k2 = np.clip(1 - np.abs(d - .55) / .55, 0, 1) ** 2
    base += k1[..., None] * (np.array([60, 100, 240], np.float32) - base) * .55
    base += k2[..., None] * (np.array([122, 77, 255], np.float32) - base) * .16
    im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).convert('RGBA')
    im.alpha_composite(logo.resize((int(lw), int(lh)), LANCZOS), (int(cx - lw / 2), int(cy - lh / 2)))
    return im.convert('RGB')
cache = {}
for f in sorted(os.listdir('assets/splash')):
    if not (f.startswith('ios-') and f.endswith('.jpg')): continue
    W, H = Image.open('assets/splash/' + f).size
    if (W, H) not in cache: cache[(W, H)] = splash(W, H)
    cache[(W, H)].save(dest('assets/splash/' + f), quality=90, optimize=True, progressive=True)

# ---------- 5. vitrine ----------
rounded(any1024.resize((288, 288), LANCZOS)).save(dest('welcome/img/app-icon.webp'), 'WEBP', quality=92, method=6)   # dessiné 96 points → 3 pixels par point
print('icône Amvora (emblème Solo Leveling) écrite dans', OUT)
