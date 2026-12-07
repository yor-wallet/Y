#!/usr/bin/env python3
"""Pack web3icons (07/12/2026, « Applique le pack » du propriétaire) : les logos des cryptos de l'application viennent du pack, version « branded »
   (le logo officiel en couleurs, fond transparent), un fichier par thème : assets/crypto/kit/{light,dark}/<SYM>.svg (lus par omxLogo / mqCoin).
   Un logo d'une seule couleur trop proche du fond prend la version « mono » du pack : tout noir → mono blanc en sombre ; tout blanc (ex. XRP)
   → mono noir en clair. Les autres sont identiques dans les deux thèmes.
   Rien n'est redessiné. Refus de tout SVG contenant un script, un lien externe ou un gestionnaire d'événement.
   Usage : python3 -I tools/apply-web3icons.py <dossier raw-svgs du pack>       Licence MIT : assets/crypto/LICENSE.txt"""
import os, re, sys
RAW = sys.argv[1]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SYMS = ['BTC', 'ETH', 'USDT', 'USDC', 'BNB', 'SOL', 'TRX', 'XRP', 'LTC', 'DOGE', 'ADA', 'AVAX', 'POL']
BAD = re.compile(r'<script|javascript:|\son[a-z]+\s*=|href\s*=\s*["\'](?!#)|<foreignObject', re.I)

def read(kind, s):
    p = os.path.join(RAW, 'tokens', kind, s + '.svg')
    t = open(p, encoding='utf-8').read()
    if BAD.search(t): raise SystemExit('SVG refusé : ' + p)
    return t

def lum(h):
    h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h[:6]
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)); return .2126 * r + .7152 * g + .0722 * b

for s in SYMS:
    br = read('branded', s)
    named = {'black': '#000000', 'white': '#FFFFFF', 'currentColor': '#000000'}
    cols = [named.get(c, c) for c in re.findall(r'(?:fill|stop-color)="(#[0-9A-Fa-f]{3,8}|black|white|currentColor)"', br)]
    allblack = bool(cols) and all(lum(c) < .15 for c in cols); allwhite = bool(cols) and all(lum(c) > .9 for c in cols)
    mono = lambda col: re.sub(r'fill="(?!none)[^"]*"', 'fill="' + col + '"', read('mono', s))
    light = mono('#0F1A1F') if allwhite else br
    dark = mono('#FFFFFF') if allblack else br
    for theme, txt in (('light', light), ('dark', dark)):
        p = os.path.join(ROOT, 'assets/crypto/kit', theme, s + '.svg'); os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, 'w', encoding='utf-8').write(txt)
    print(s, 'blanc → mono encre en clair' if allwhite else 'noir → mono blanc en sombre' if allblack else 'branded')
