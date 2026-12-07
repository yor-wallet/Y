#!/usr/bin/env python3
"""LOGO AMVORA (07/12/2026) : le logo envoyé par le propriétaire remplace l'ancienne marque « A + orbite verte » partout.

   Consignes du propriétaire : « لا تغير شيء منه » / « نفس ما عطيتك ادمجها » — NE RIEN CHANGER au logo ; puis « enlève l'arrière-plan
   blanc, plus proprement, et anime-le ». Donc : l'image entière (A, AMVORA, TECHNOLOGIES, devise, cartouche « AMT | Founded by … »),
   mêmes pixels, mêmes couleurs, seul le FOND BLANC est retiré :
   - fond = blanc touchant le bord + grandes plages blanches + creux blancs des lettres (entourés de noir ou de bleu) ;
     les reflets blancs (entourés d'argent) et le texte blanc du cartouche noir restent ;
   - bord : bande de 3 px où l'opacité vient du « démélange » (pixel = couleur du logo sur blanc) : bords lisses, sans liseré blanc ;
   - les lueurs bleues posées sur le blanc (sous le cartouche) gardent leur couleur avec leur transparence.
   Pas de variante de couleur : sur le thème sombre, le logo reçoit seulement un halo (css/amvora-logo.css).
   Les icônes carrées posent le logo entier, centré, sur blanc (aucun pixel du logo n'est coupé).

   Source : brand/originals/amvora-logo-owner-20261207.png (le fichier envoyé, copié octet pour octet).
   Sorties
   - écrans         : assets/brand/amvora-logo.webp (1536 px, la taille d'origine, sans perte), amvora-logo-768.webp
   - icônes web     : assets/icons/favicon-{16,32,48}.png, icon-{192,512}.png, maskable-512.png, apple-touch-icon-180.png ;
                      favicon.ico et apple-touch-icon.png à la racine ; welcome/img/app-icon.webp
   - démarrage iOS  : assets/splash/ios-*.jpg (le logo sur sa carte blanche)
   - Android        : drawable-nodpi/ic_launcher_{foreground,background}.png, ic_splash.png, brand/play-store-icon-512.png
   Usage : python3 -I brand/make_amvora_logo.py [--out DOSSIER]      Requiert : Pillow, numpy, scipy."""
import argparse, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ap = argparse.ArgumentParser(); ap.add_argument('--out', default=ROOT); OUT = os.path.abspath(ap.parse_args().out)
os.chdir(ROOT)
SRC = 'brand/originals/amvora-logo-owner-20261207.png'
L = Image.LANCZOS
ORIG = Image.open(SRC).convert('RGB')
BG = (255, 255, 255)


def cutout(rgb):
    c = np.asarray(rgb).astype(float); mn = c.min(2); nearw = mn >= 238
    lab, n = nd.label(nearw); sizes = nd.sum(nearw, lab, range(1, n + 1))
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    ids = []
    for i, sl in enumerate(nd.find_objects(lab)):
        k = i + 1
        if sizes[i] >= 1200 or k in border: ids.append(k); continue
        if sizes[i] < 6: continue
        if sl[0].start >= 848 and sl[0].stop <= 958 and sl[1].start >= 300 and sl[1].stop <= 1236: continue   # texte blanc du cartouche
        sl2 = tuple(slice(max(0, x.start - 3), x.stop + 3) for x in sl); comp = lab[sl2] == k
        ring = nd.binary_dilation(comp, iterations=2) & ~comp & ~nearw[sl2]
        if ring.any() and mn[sl2][ring].mean() < 110: ids.append(k)      # creux d'une lettre
    bg = np.isin(lab, ids); band = nd.binary_dilation(bg, iterations=3) & ~bg
    um = ((255 - c) / 255).max(2); a = np.ones(mn.shape); a[bg] = 0
    a[band] = np.clip(um[band] / .85, 0, 1)
    glow = bg & (um > .035); a[glow] = um[glow]
    f = np.where(a[..., None] < 1, np.clip((c - (1 - a[..., None]) * 255) / np.maximum(a, 1e-6)[..., None], 0, 255), c)
    return Image.fromarray(np.dstack([f, a * 255]).round().clip(0, 255).astype(np.uint8), 'RGBA')


LOGO = cutout(ORIG)
PAGE_DARK, PAGE_LIGHT = (5, 7, 10), (238, 242, 245)


def dest(rel):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p) or '.', exist_ok=True); return p


def scaled(w):
    return LOGO.resize((w, round(LOGO.height * w / LOGO.width)), L)


def save(im, rel):
    p = dest(rel)
    if p.endswith('.webp'): im.save(p, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    elif p.endswith('.jpg'): im.convert('RGB').save(p, quality=90, optimize=True, progressive=True)
    elif p.endswith('.ico'): pass
    else: im.save(p, 'PNG', optimize=True)


save(LOGO, 'assets/brand/amvora-logo.webp')
save(scaled(768), 'assets/brand/amvora-logo-768.webp')


def square(size, inner):
    """Le logo entier, centré, sur blanc (rien n'est coupé)."""
    c = Image.new('RGBA', (size, size), BG + (255,)); m = scaled(round(size * inner))
    c.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2)); return c.convert('RGB')


BIG, MASK = square(1024, .98), square(1024, .78)      # maskable : tout le logo dans le cercle de sécurité
A = 'assets/icons/'
for s in (16, 32, 48): save(BIG.resize((s, s), L), A + f'favicon-{s}.png')
for s in (192, 512): save(BIG.resize((s, s), L), A + f'icon-{s}.png')
save(MASK.resize((512, 512), L), A + 'maskable-512.png')
save(BIG.resize((180, 180), L), A + 'apple-touch-icon-180.png'); save(BIG.resize((180, 180), L), 'apple-touch-icon.png')
BIG.resize((48, 48), L).save(dest('favicon.ico'), 'ICO', sizes=[(16, 16), (32, 32), (48, 48)],
                             append_images=[BIG.resize((16, 16), L), BIG.resize((32, 32), L)])
save(BIG.resize((288, 288), L), 'welcome/img/app-icon.webp')

R = 'android/app/src/main/res/drawable-nodpi/'
fg = Image.new('RGBA', (432, 432), (0, 0, 0, 0)); m = scaled(280); fg.alpha_composite(m, ((432 - m.width) // 2, (432 - m.height) // 2))
save(fg, R + 'ic_launcher_foreground.png'); save(fg, R + 'ic_splash.png')
save(Image.new('RGB', (432, 432), BG), R + 'ic_launcher_background.png')
save(BIG.resize((512, 512), L), 'brand/play-store-icon-512.png')

# démarrage iOS : le logo détouré au centre de la page ; en sombre, le même halo clair que dans l'application
for f in sorted(os.listdir('assets/splash')):
    if not (f.startswith('ios-') and f.endswith('.jpg')): continue
    W, H = Image.open('assets/splash/' + f).size; dk = f.endswith('-dark.jpg')
    c = Image.new('RGBA', (W, H), (PAGE_DARK if dk else PAGE_LIGHT) + (255,))
    m = scaled(int(min(W, H) * .82)); x, y = (W - m.width) // 2, int(H * .46) - m.height // 2
    if dk:
        a = m.getchannel('A'); halo = Image.new('RGBA', m.size, (255, 255, 255, 0)); halo.putalpha(a.point(lambda v: v * 150 // 255))
        for r in (2, 9):
            c.alpha_composite(halo.filter(ImageFilter.GaussianBlur(r)), (x, y))
    c.alpha_composite(m, (x, y))
    save(c.convert('RGB'), 'assets/splash/' + f)
print('logo Amvora écrit dans', OUT)
