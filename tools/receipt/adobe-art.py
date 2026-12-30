#!/usr/bin/env python3
"""Reçu PDF au format téléphone (20.1.1.105) : la planche envoyée à Adobe Express. Dessin seul, aucun texte : les valeurs et le motif sont écrits par js/receipt-pdf.js.
   python3 -I tools/receipt/adobe-art.py <dossier>   -> <dossier>/modele.html (à importer dans Adobe Express, puis exporter en PDF : brand/receipt/amvora-recu-adobe.pdf)
   La page a la largeur d'un téléphone (390 points) et la plus grande hauteur possible : chaque reçu n'en garde que ce que son contenu remplit.
   Le symbole est celui du propriétaire (assets/brand/amvora-symbol.webp), peint avec le dégradé de l'application ; AMVORA est tracé depuis Sora, comme dans l'application."""
import base64, io, os, sys
import numpy as np
from PIL import Image
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
W, H = 520, 1600                             # 96 points par pouce : 390 x 1200 points
NIGHT, INK = '#070A13', '#F4F6FB'
STOPS = [(0, (0x8B, 0x6C, 0xFF)), (.5, (0x4C, 0x7D, 0xFF)), (1, (0x26, 0xD0, 0xBE))]      # le dégradé de l'application, dans ses tons pour fond sombre
SYM = (32, 30, 40 * 556 / 720, 40)           # le symbole du propriétaire (556 x 720)

def symbol():
    a = np.asarray(Image.open(f'{ROOT}/assets/brand/amvora-symbol.webp').convert('RGBA'))[..., 3]
    h, w = a.shape; yy, xx = np.mgrid[0:h, 0:w]; t = (xx / w + yy / h) / 2
    out = np.zeros((h, w, 4), np.uint8)
    for i in range(3):
        out[..., i] = np.interp(t, [s[0] for s in STOPS], [s[1][i] for s in STOPS]).round()
    out[..., 3] = a; b = io.BytesIO(); Image.fromarray(out).resize((round(w * 480 / h), 480), Image.LANCZOS).save(b, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()

def wordmark(x, y, size, track):
    f = instantiateVariableFont(TTFont(f'{ROOT}/assets/fonts/sora-latin-var.woff2'), {'wght': 700}); gs, cm, k = f.getGlyphSet(), f.getBestCmap(), size / f['head'].unitsPerEm
    d = []
    for ch in 'AMVORA':
        p = SVGPathPen(gs, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')); gs[cm[ord(ch)]].draw(TransformPen(p, (k, 0, 0, -k, x, y))); d.append(p.getCommands()); x += gs[cm[ord(ch)]].width * k + track * size
    return '<path fill="%s" d="%s"/>' % (INK, ''.join(d))

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    svg = '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d"><rect width="%d" height="%d" fill="%s"/>%s</svg>' % (W, H, W, H, W, H, NIGHT, wordmark(SYM[0] + SYM[2] + 12, 56.5, 17, .2))
    open(f'{out}/modele.html', 'w', encoding='utf8').write('<!doctype html><html lang="ar"><head><meta charset="utf-8"><title>Amvora - reçu téléphone</title><meta name="hz:slide-selector" content=".slide"><style>html,body{margin:0;background:%s}.slide{position:relative;width:%dpx;height:%dpx;overflow:hidden;background:%s}.slide>svg{position:absolute;left:0;top:0;display:block}</style></head><body><section class="slide" data-canvas-width="%d" data-canvas-height="%d">%s<img alt="Amvora" src="%s" style="position:absolute;left:%dpx;top:%dpx;width:%.2fpx;height:%dpx;display:block"></section></body></html>' % (NIGHT, W, H, NIGHT, W, H, svg, symbol(), *SYM))
    print('modele.html', os.path.getsize(f'{out}/modele.html'), 'octets')
