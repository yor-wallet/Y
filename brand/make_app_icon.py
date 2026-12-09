#!/usr/bin/env python3
"""ICÔNE D'APPLICATION AMVORA — logo officiel du propriétaire (20.1.1.25, 09/12/2026).

Demande du propriétaire : « voici le logo officiel de l'icône de l'app … rendre encore plus présentable mon app à l'ouverture ».
Source : brand/originals/amvora-app-icon-owner.jpg (tuile au dégradé violet → turquoise, symbole blanc). Le symbole n'est PAS redessiné :
il est détouré tel quel (masque de blancheur, adouci puis net à 4×) et posé sur le dégradé mesuré dans l'image (ajustement par moindres carrés,
degré 2) — sans l'ombre portée ni le fond blanc de la photo (rendu 2D à plat de l'application), plein cadre pour que chaque système arrondisse lui-même.

Sorties (racine du dépôt, ou --out DOSSIER pour un essai à blanc)
  web      assets/icons/favicon-{16,32,48}.png (symbole plus grand), icon-{192,512}.png (coins arrondis), maskable-512.png (plein cadre, zone sûre 80 %),
           apple-touch-icon-180.png et apple-touch-icon.png (plein cadre, iOS arrondit lui-même), favicon.ico (16, 32, 48)
           + les anciens noms dyt-icone-*.png (le gabarit de confirmation de l'authentification Supabase charge dyt-icone-192.png)
  ouverture assets/brand/amvora-app-tile.webp (tuile sans symbole) + amvora-glyph.webp (symbole blanc seul) : l'écran d'ouverture les anime séparément
  iPhone   assets/splash/ios-*.jpg (24 images) : fond nuit + halo violet / turquoise + la tuile au centre, comme l'écran d'ouverture (identiques en clair et en sombre)
  vitrine  welcome/img/app-icon.webp (96 points × 3)
  Android  drawable-nodpi/ic_launcher_foreground.png (symbole blanc, zone sûre 66 %) + ic_launcher_background.png (dégradé), ic_splash.png (= premier plan),
           brand/play-store-icon-512.png

Usage (racine du dépôt) :  python3 -I -W ignore brand/make_app_icon.py [--out DOSSIER]      Besoin : Pillow, numpy
Ne pas lancer brand/make_assets.py ni brand/make_dyt.py : anciens générateurs, ils écraseraient l'icône."""
import argparse, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ap = argparse.ArgumentParser(); ap.add_argument('--out', default=ROOT); OUT = os.path.abspath(ap.parse_args().out)
os.chdir(ROOT)
LANCZOS = Image.LANCZOS
NAVY = (7, 10, 19)                                      # #070A13, le fond sombre de l'application

# ---------- 0. lecture du logo du propriétaire ----------
SRC = np.asarray(Image.open('brand/originals/amvora-app-icon-owner.jpg').convert('RGB')).astype(np.float32)
TX0, TY0, TX1, TY1 = 232, 230, 1306, 1306               # la tuile dans la photo (mesurée : saturation > 60)
GX0, GY0, GX1, GY1 = 517, 446, 1019, 1091               # le symbole (blancheur > 200, avec une marge de 8 px)
TS = TX1 - TX0
mn = SRC.min(2)

# symbole : masque de blancheur, agrandi 4×, adouci puis rendu net (bords francs, sans les artefacts JPEG ni le léger relief)
a = np.clip((mn[GY0:GY1, GX0:GX1] - 150) / 80, 0, 1)
g = Image.fromarray((a * 255).astype(np.uint8)).resize(((GX1 - GX0) * 4, (GY1 - GY0) * 4), Image.BICUBIC).filter(ImageFilter.GaussianBlur(3.0))
ga = np.asarray(g).astype(np.float32) / 255
ga = np.clip((ga - .5) / .16 + .5, 0, 1); ga = ga * ga * (3 - 2 * ga)
GLYPH = Image.fromarray((ga * 255).astype(np.uint8))   # masque L du symbole à 4×
bb = GLYPH.point(lambda v: 255 if v > 8 else 0).getbbox(); GLYPH = GLYPH.crop(bb)
GLYPH_H = (bb[3] - bb[1]) / 4 / TS                      # hauteur du symbole / côté de la tuile, comme sur le logo (≈ 0,585)

# dégradé : moindres carrés (degré 2) sur le fond de la tuile, loin des coins arrondis et de l'ombre du symbole
yy, xx = np.mgrid[TY0 + 60:TY1 - 60:3, TX0 + 60:TX1 - 60:3]
keep = ~((xx > GX0 - 70) & (xx < GX1 + 70) & (yy > GY0 - 50) & (yy < GY1 + 90))
yy, xx = yy[keep], xx[keep]
u, v = (xx - TX0) / TS, (yy - TY0) / TS
A = np.stack([np.ones_like(u), u, v, u * u, v * v, u * v], 1)
COEF = np.linalg.lstsq(A, SRC[yy, xx], rcond=None)[0]   # 6 × 3
RES = np.abs(A @ COEF - SRC[yy, xx]).mean()

def gradient(side):
    v, u = np.mgrid[0:side, 0:side].astype(np.float32) / max(side - 1, 1)
    lo = 60 / TS; u = lo + u * (1 - 2 * lo); v = lo + v * (1 - 2 * lo)   # pas d'extrapolation au-delà de la zone mesurée (coins trop saturés)
    B = np.stack([np.ones_like(u), u, v, u * u, v * v, u * v], -1)
    return Image.fromarray(np.clip(B @ COEF, 0, 255).astype(np.uint8))

def glyph(h):
    """Symbole blanc (RGBA) de h pixels de haut."""
    w = round(h * GLYPH.width / GLYPH.height)
    m = GLYPH.resize((w, h), LANCZOS)
    im = Image.new('RGBA', (w, h), (255, 255, 255, 0)); im.putalpha(m); return im

def icon(side, frac=None, background=True):
    frac = frac or GLYPH_H
    im = gradient(side).convert('RGBA') if background else Image.new('RGBA', (side, side), (0, 0, 0, 0))
    g = glyph(round(side * frac)); im.alpha_composite(g, ((side - g.width) // 2, (side - g.height) // 2)); return im

def rounded(im, frac=.2237):
    """Coins arrondis transparents (icônes « any », vitrine) ; rendu à 4× pour un bord net."""
    w, h = im.size; k = 4
    m = Image.new('L', (w * k, h * k), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * k - 1, h * k - 1), radius=w * k * frac, fill=255)
    out = im.convert('RGBA'); out.putalpha(Image.composite(out.getchannel('A'), Image.new('L', (w, h), 0), m.resize((w, h), LANCZOS))); return out

def dest(rel):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True); return p

def png(im, rel):
    im.save(dest(rel), 'PNG', optimize=True)

# ---------- 1. rendus ----------
any1024 = icon(1024).convert('RGB')                     # le logo tel quel, plein cadre
mask1024 = icon(1024, .52).convert('RGB')               # maskable : symbole dans le cercle de sécurité (80 %)
small512 = icon(512, .74).convert('RGB')                # favicons : symbole agrandi, lisible à 16 px
fg864 = icon(864, .46, background=False)                # Android : premier plan transparent (zone sûre 66 %)
bg432 = gradient(432)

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
TILE = rounded(any1024)
def splash(W, H):
    cx, cy = W / 2, H * .44
    lw = min(W, H) * .30                                  # la tuile : ≈ 112 pt sur 375 pt, comme l'écran d'ouverture
    yg, xg = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.hypot(xg - cx, yg - cy) / (min(W, H) * .62)    # halo : violet du logo au centre, turquoise à la lisière, comme .amsp-halo
    base = np.zeros((H, W, 3), np.float32); base[:] = NAVY
    k1 = np.clip(1 - d, 0, 1) ** 1.6; k2 = np.clip(1 - np.abs(d - .55) / .55, 0, 1) ** 2
    base += k1[..., None] * (np.array([80, 76, 214], np.float32) - base) * .50
    base += k2[..., None] * (np.array([32, 190, 180], np.float32) - base) * .14
    im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).convert('RGBA')
    im.alpha_composite(TILE.resize((int(lw), int(lw)), LANCZOS), (int(cx - lw / 2), int(cy - lw / 2)))
    return im.convert('RGB')
cache = {}
for f in sorted(os.listdir('assets/splash')):
    if not (f.startswith('ios-') and f.endswith('.jpg')): continue
    W, H = Image.open('assets/splash/' + f).size
    if (W, H) not in cache: cache[(W, H)] = splash(W, H)
    cache[(W, H)].save(dest('assets/splash/' + f), quality=90, optimize=True, progressive=True)

# ---------- 5. vitrine ----------
rounded(any1024.resize((288, 288), LANCZOS)).save(dest('welcome/img/app-icon.webp'), 'WEBP', quality=92, method=6)   # dessiné 96 points → 3 pixels par point

# ---------- 6. écran d'ouverture de l'application (tuile et symbole séparés, animés par css/amvora-splash.css) ----------
rounded(gradient(384)).save(dest('assets/brand/amvora-app-tile.webp'), 'WEBP', quality=94, method=6)          # 128 points × 3
glyph(round(384 * GLYPH_H)).save(dest('assets/brand/amvora-glyph.webp'), 'WEBP', quality=96, method=6, exact=True)
_sym = glyph(720); _sym.save(dest('assets/brand/amvora-symbol.webp'), 'WEBP', lossless=True, method=6, exact=True)
# les trois pièces du symbole (corps, aile gauche, aile droite), même toile : l'application les assemble en mouvement
def _pieces(im):
    from scipy import ndimage as nd
    a = np.asarray(im)[..., 3]; lab, n = nd.label(a > 40); assert n == 3, n
    near = nd.distance_transform_edt(lab == 0, return_distances=False, return_indices=True)   # chaque pixel d'anticrénelage va à la pièce la plus proche
    owner = lab[near[0], near[1]]; sizes = [(lab == i).sum() for i in (1, 2, 3)]
    order = sorted((1, 2, 3), key=lambda i: (-sizes[i - 1] if i == 1 else 0, nd.center_of_mass(lab == i)[1]))
    body = max((1, 2, 3), key=lambda i: sizes[i - 1]); wings = sorted([i for i in (1, 2, 3) if i != body], key=lambda i: nd.center_of_mass(lab == i)[1])
    for name, i in (('body', body), ('wl', wings[0]), ('wr', wings[1])):
        out = np.asarray(im).copy(); out[..., 3] = np.where(owner == i, a, 0)
        Image.fromarray(out, 'RGBA').save(dest('assets/brand/amvora-sym-%s.webp' % name), 'WEBP', lossless=True, method=6, exact=True)
_pieces(_sym)   # 20.1.1.27 : symbole seul (masque CSS, rempli au dégradé) dans l'application
print('icône Amvora (logo officiel du propriétaire) écrite dans', OUT, '· écart moyen du dégradé : %.1f / 255' % RES, '· symbole : %.3f du côté' % GLYPH_H)
