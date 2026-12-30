#!/usr/bin/env python3
"""Reçu PDF : la planche envoyée à Adobe Express (A5, dessin seul, aucun texte : les valeurs sont écrites par js/receipt-pdf.js).
   python3 -I tools/receipt/adobe-art.py <dossier>   -> <dossier>/modele.html (à importer dans Adobe Express, puis exporter en PDF : brand/receipt/amvora-recu-adobe.pdf)
   Le symbole est celui du propriétaire (assets/brand/amvora-symbol.webp), peint avec le dégradé de l'application ; AMVORA est tracé depuis Sora, comme dans l'application."""
import base64, io, math, os, sys
import numpy as np
from PIL import Image
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
W, H, M = 559, 794, 36                       # A5 à 96 points par pouce ; marge
INK, LINE, TINT = '#0B1226', '#D3DCF5', '#F5F7FF'
STOPS = [(0, (0x5B, 0x45, 0xD6)), (.5, (0x3D, 0x6F, 0xE0)), (1, (0x1E, 0xC6, 0xAE))]
PANEL = (M, 128, W - 2 * M, 158)             # le montant
QR = (M, 646, 88, 88)
SYM = (M, 34, 46 * 556 / 720, 46)            # le symbole du propriétaire (556 x 720)

def mix(t):
    for (a, ca), (b, cb) in zip(STOPS, STOPS[1:]):
        if t <= b: k = (t - a) / (b - a); return tuple(round(x + (y - x) * k) for x, y in zip(ca, cb))
    return STOPS[-1][1]
hexa = lambda c: '#%02X%02X%02X' % c

def symbol():
    a = np.asarray(Image.open(f'{ROOT}/assets/brand/amvora-symbol.webp').convert('RGBA'))[..., 3]
    h, w = a.shape; yy, xx = np.mgrid[0:h, 0:w]; t = (xx / w + yy / h) / 2
    out = np.zeros((h, w, 4), np.uint8)
    for i in range(3):
        out[..., i] = np.interp(t, [s[0] for s in STOPS], [s[1][i] for s in STOPS]).round()
    out[..., 3] = a; b = io.BytesIO(); Image.fromarray(out).resize((round(w * 300 / h), 300), Image.LANCZOS).save(b, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode(), w / h

def wordmark(x, y, size, track):
    f = instantiateVariableFont(TTFont(f'{ROOT}/assets/fonts/sora-latin-var.woff2'), {'wght': 700}); gs, cm, k = f.getGlyphSet(), f.getBestCmap(), size / f['head'].unitsPerEm
    d = []
    for ch in 'AMVORA':
        p = SVGPathPen(gs, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')); gs[cm[ord(ch)]].draw(TransformPen(p, (k, 0, 0, -k, x, y))); d.append(p.getCommands()); x += gs[cm[ord(ch)]].width * k + track * size
    return '<path fill="%s" d="%s"/>' % (INK, ''.join(d))

def curve(pts, a, b):
    """courbe lisse passant par les points a à b (Catmull-Rom -> Bézier)"""
    d = 'M%.2f %.2f' % pts[a]
    for i in range(a, b):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        d += 'C%.2f %.2f %.2f %.2f %.2f %.2f' % (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, *p2)
    return d

def guilloche(x, y, w, h, n, amp, turns, env, width, op):
    """bande tressée des documents de valeur : une même onde, décalée n fois, d'amplitude variable ; op(u) = opacité le long de la bande"""
    out, steps, cuts = [], 60, 20
    for i in range(n):
        ph = 2 * math.pi * i / n; pts = []
        for s in range(steps + 1):
            u = s / steps; a = amp * env(u); pts.append((x + w * u, y + h / 2 + a * math.sin(2 * math.pi * turns * u + ph) + a * .32 * math.sin(2 * math.pi * turns * 2.5 * u - ph * 2)))
        k = steps // cuts; col = hexa(mix(i / (n - 1))); lv = [round(op((c + .5) / cuts) * 25) / 25 for c in range(cuts)]; c = 0
        while c < cuts:                                    # les morceaux de même opacité restent d'un seul tenant
            e = c
            while e + 1 < cuts and lv[e + 1] == lv[c]: e += 1
            out.append('<path d="%s" stroke="%s" stroke-opacity="%.2f"/>' % (curve(pts, c * k, (e + 1) * k), col, lv[c])); c = e + 1
    return '<g fill="none" stroke-width="%s">%s</g>' % (width, ''.join(out))

def art():
    px, py, pw, ph = PANEL; sw = SYM[2]
    band = guilloche(px, py, pw, ph, 24, ph * .30, 1.5, lambda u: .46 + .54 * abs(math.cos(math.pi * u)) ** 1.3, .55, lambda u: .14 + .28 * abs(math.cos(math.pi * u)) ** 1.6)
    foot = guilloche(0, H - 26, W, 16, 14, 5.2, 9, lambda u: 1, .5, lambda u: .55)
    strip = ''.join('<rect x="%.2f" y="0" width="%.2f" height="9" fill="%s"/>' % (W * i / 48, W / 48 + .4, hexa(mix(i / 47))) for i in range(48))
    qx, qy, qw, qh = QR
    return ('<rect width="%d" height="%d" fill="#FFFFFF"/>%s' % (W, H, strip)
        + wordmark(M + sw + 13, 65.5, 21, .20)
        + '<path d="M%d 100H%d" stroke="%s" stroke-width="1"/>' % (M, W - M, LINE)
        + '<rect x="%d" y="%d" width="%d" height="%d" rx="16" fill="%s"/>%s' % (*PANEL, TINT, band)
        + '<rect x="%.1f" y="%.1f" width="%d" height="%d" rx="15.5" fill="none" stroke="%s"/>' % (px + .5, py + .5, pw - 1, ph - 1, LINE)
        + '<rect x="%d" y="%d" width="%d" height="%d" rx="10" fill="#FFFFFF" stroke="%s"/>' % (qx, qy, qw, qh, LINE) + foot)

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    svg = '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>' % (W, H, W, H, art())
    open(f'{out}/modele.svg', 'w', encoding='utf8').write(svg)
    open(f'{out}/modele.html', 'w', encoding='utf8').write('<!doctype html><html lang="ar"><head><meta charset="utf-8"><title>Amvora - reçu A5</title><meta name="hz:slide-selector" content=".slide"><style>html,body{margin:0;background:#fff}.slide{position:relative;width:%dpx;height:%dpx;overflow:hidden;background:#fff}.slide>svg{position:absolute;left:0;top:0;display:block}</style></head><body><section class="slide" data-canvas-width="%d" data-canvas-height="%d">%s<img alt="Amvora" src="%s" style="position:absolute;left:%dpx;top:%dpx;width:%.2fpx;height:%dpx;display:block"></section></body></html>' % (W, H, W, H, svg, symbol()[0], *SYM))
    print('modele.html', os.path.getsize(f'{out}/modele.html') // 1024, 'Ko')
