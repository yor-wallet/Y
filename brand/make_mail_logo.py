#!/usr/bin/env python3
"""LOGO DES E-MAILS, de la page 404 et de la page hors ligne — le NOUVEAU logo (09/12/2026).

Demande du propriétaire : « la vitrine utilise encore l'ancien logo ; nouveau ». Le symbole du logo officiel
(assets/brand/amvora-symbol.webp, 556 x 720, la somme exacte des trois pièces) est peint d'un dégradé diagonal violet -> bleu -> turquoise
sur un canevas transparent de 171 x 133 (affiché à 57 x 44 dans les e-mails, 86 x 67 sur les pages 404 / hors ligne : trois fois la
densité). Le mot AMVORA n'est PAS dans l'image : l'e-mail l'écrit en texte à côté. Même nom, mêmes dimensions que l'ancien fichier : la fonction
Edge `send-email` n'a pas à être redéployée.

Un seul fichier sert deux fonds, la bande bleu nuit #0B1226 des e-mails et le fond clair #F2F5FB de la page 404 : les trois teintes du dégradé
sont donc choisies pour ≥ 3 : 1 de contraste sur les deux (le script le mesure et refuse sinon).

    python3 -I brand/make_mail_logo.py
"""
import os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/brand/amvora-symbol.webp')
OUT = os.path.join(ROOT, 'assets/brand/amvora-mail-logo.png')
W, H, SS = 171, 133, 4            # canevas final ; suréchantillonnage
STOPS = [(0.0, (0x72, 0x55, 0xF2)), (0.5, (0x3E, 0x7C, 0xEE)), (1.0, (0x0A, 0x99, 0x86))]   # violet, bleu, turquoise
DARK, LIGHT = (0x0B, 0x12, 0x26), (0xF2, 0xF5, 0xFB)

def lum(c):
    f = lambda v: (v / 255) / 12.92 if v / 255 <= 0.03928 else (((v / 255) + 0.055) / 1.055) ** 2.4
    r, g, b = (f(v) for v in c); return 0.2126 * r + 0.7152 * g + 0.0722 * b
def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True); return (la + 0.05) / (lb + 0.05)

for t, c in STOPS:
    cd, cl = contrast(c, DARK), contrast(c, LIGHT)
    print('stop %.2f #%02X%02X%02X : %.2f sur bleu nuit, %.2f sur clair' % (t, *c, cd, cl))
    if cd < 3 or cl < 3: sys.exit('contraste insuffisant (< 3 : 1) pour la teinte #%02X%02X%02X' % c)

sym = Image.open(SRC).convert('RGBA')
alpha = sym.getchannel('A')
# 133 px de haut dont 6 px de marge en haut et en bas ; la largeur suit le rapport 556 : 720
sh = (H - 12) * SS; sw = round(sh * sym.width / sym.height)
alpha = alpha.resize((sw, sh), Image.LANCZOS)
grad = Image.new('RGB', (sw, sh))
px = grad.load()
for y in range(sh):
    for x in range(sw):
        t = (x / (sw - 1) * 0.5 + y / (sh - 1) * 0.5)          # diagonale à 135°
        for (t0, c0), (t1, c1) in zip(STOPS, STOPS[1:]):
            if t <= t1:
                u = (t - t0) / (t1 - t0); px[x, y] = tuple(round(c0[i] + (c1[i] - c0[i]) * u) for i in range(3)); break
layer = grad.convert('RGBA'); layer.putalpha(alpha)
canvas = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
canvas.paste(layer, ((W * SS - sw) // 2, (H * SS - sh) // 2), layer)
out = canvas.resize((W, H), Image.LANCZOS)
out.save(OUT, 'PNG', optimize=True)
print('écrit', os.path.relpath(OUT, ROOT), out.size, os.path.getsize(OUT), 'octets ; symbole', sw // SS, 'x', sh // SS)
