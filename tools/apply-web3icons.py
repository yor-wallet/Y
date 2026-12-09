#!/usr/bin/env python3
"""Pack web3icons — les logos des cryptos de l'application.
   20.1.1.15 (07/12/2026, « Applique le pack ») : variante « branded » (glyphe officiel en couleurs, fond transparent), un fichier par thème.
   20.1.1.18 (09/12/2026, « Les crypto je veux les logo officiel », zip renvoyé) : variante « background » du pack, c'est-à-dire LE logo officiel de chaque
   crypto posé sur sa couleur de marque (BTC orange, USDT vert-bleu, USDC bleu, XRP noir, AVAX rouge…), découpé en CERCLE (même rendu que les badges ronds des
   réseaux, assets/crypto/networks/). Un badge est lisible sur fond clair comme sur fond sombre : le même fichier sert aux deux thèmes
   (assets/crypto/kit/{light,dark}/<SYM>.svg, lus par omxLogo / mqCoin / la vitrine). Plus de version « mono », plus de glyphe nu.
   Rien n'est redessiné : seule opération = envelopper le dessin du pack dans un clipPath circulaire (le carré arrondi devient un disque).
   Refus de tout SVG contenant un script, un lien externe ou un gestionnaire d'événement.
   Usage : python3 -I tools/apply-web3icons.py <dossier raw-svgs du pack>       Licence MIT : assets/crypto/LICENSE.txt"""
import os, re, sys
RAW = sys.argv[1]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SYMS = ['BTC', 'ETH', 'USDT', 'USDC', 'BNB', 'SOL', 'TRX', 'XRP', 'LTC', 'DOGE', 'ADA', 'AVAX', 'POL']
BAD = re.compile(r'<script|javascript:|\son[a-z]+\s*=|href\s*=\s*["\'](?!#)|<foreignObject', re.I)

def read(s):
    p = os.path.join(RAW, 'tokens', 'background', s + '.svg')
    t = open(p, encoding='utf-8').read()
    if BAD.search(t): raise SystemExit('SVG refusé : ' + p)
    return t

def circle(t, s):
    m = re.match(r'(\s*<svg\b[^>]*\bviewBox="0 0 (\d+) (\d+)"[^>]*>)(.*)(</svg>\s*)$', t, re.S)
    if not m or m.group(2) != m.group(3): raise SystemExit('forme inattendue : ' + s)
    w = int(m.group(2)); r = w / 2
    return (m.group(1) + '<defs><clipPath id="amv-disc"><circle cx="%g" cy="%g" r="%g"/></clipPath></defs><g clip-path="url(#amv-disc)">' % (r, r, r)
            + m.group(4) + '</g>' + m.group(5))

for s in SYMS:
    txt = circle(read(s), s)
    for theme in ('light', 'dark'):
        p = os.path.join(ROOT, 'assets/crypto/kit', theme, s + '.svg'); os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, 'w', encoding='utf-8').write(txt)
    print(s, 'badge rond (variante background du pack)', len(txt), 'octets')
