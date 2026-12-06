"""Amvora 20.1.1.8 — chiffres arabes (٠١٢٣٤٥٦٧٨٩) quand l'application est en arabe.

Demande du propriétaire (06/12/2026) : « Adaptation totale de la langue arabe … et des chiffres aussi ».

Le texte de l'application garde les chiffres 0-9 (calculs, copier-coller, montants envoyés au serveur, animations des chiffres
qui roulent, tests) : seule la police les dessine en chiffres arabes. Deux petites polices tirées d'IBM Plex Sans Arabic
(licence OFL, déjà dans assets/fonts), en 4 graisses :

- « Amvora AR Digits » : U+0030-0039 -> ٠-٩ (texte courant : « ٦ أرقام », dates, heures) ;
- « Amvora AR Num »    : en plus « . » -> ٫, « , » -> ٬, « % » -> ٪ (montants, prix, pourcentages ; posée par la feuille de
  style sur les seules valeurs chiffrées : un point de phrase, une adresse e-mail ne changent pas).

Dans « num », les chiffres sont à chasse fixe (comme tabular-nums) : centrés dans la même largeur, un prix qui change ne fait
pas bouger le reste de la ligne ; dans « digits » (texte), ils gardent leur largeur naturelle. Pas de tables de mise en page ni d'instructions de rendu (inutiles pour des chiffres isolés).
Métriques verticales ramenées à celles d'une police latine, pour ne pas agrandir une ligne.

    python3 -I tools/make-ar-digits.py     (fontTools + brotli)
"""
import os
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'fonts', 'ibm-plex-sans-arabic-arabic-{w}.woff2')
OUT = os.path.join(ROOT, 'assets', 'fonts', 'amvora-ar-{kind}-{w}.woff2')
DIGITS = ['uni%04X' % u for u in range(0x660, 0x66A)]
SEPS = {0x2E: 'uni066B', 0x2C: 'uni066C', 0x25: 'uni066A'}
FAMILY = {'digits': 'Amvora AR Digits', 'num': 'Amvora AR Num'}


def build(w, kind):
    f = TTFont(SRC.format(w=w))
    keep = DIGITS + (list(SEPS.values()) if kind == 'num' else [])
    o = Options()
    o.layout_features = []
    o.hinting = False
    o.notdef_outline = True
    o.name_IDs = ['*']
    o.glyph_names = True
    o.flavor = 'woff2'
    s = Subsetter(o)
    s.populate(glyphs=keep)
    s.subset(f)

    glyf, hmtx = f['glyf'], f['hmtx']
    # chasse fixe : la plus large des encres + deux approches égales, chaque chiffre centré
    boxes = {}
    for g in DIGITS:
        gl = glyf[g]
        gl.recalcBounds(glyf)
        boxes[g] = (gl.xMin, gl.xMax)
    ink = max(b - a for a, b in boxes.values())
    side = min(min(a, hmtx[g][0] - b) for g, (a, b) in boxes.items())
    adv = ink + 2 * max(side, 40)
    for g, (a, b) in boxes.items():
        if kind != 'num':
            break
        dx = round((adv - (b - a)) / 2) - a
        gl = glyf[g]
        if dx and gl.numberOfContours > 0:
            gl.coordinates.translate((dx, 0))
            gl.recalcBounds(glyf)
        hmtx[g] = (adv, gl.xMin if gl.numberOfContours > 0 else 0)

    # table des caractères : les chiffres ASCII (et, pour « num », les séparateurs) vers les glyphes arabes
    for t in f['cmap'].tables:
        if t.isUnicode():
            m = {0x30 + i: DIGITS[i] for i in range(10)}
            if kind == 'num':
                m.update(SEPS)
            t.cmap = m

    # métriques verticales d'une police latine (n'agrandit pas la ligne)
    upm = f['head'].unitsPerEm
    asc, desc = round(0.93 * upm), round(0.24 * upm)
    hh, os2 = f['hhea'], f['OS/2']
    hh.ascent, hh.descent, hh.lineGap = asc, -desc, 0
    os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = asc, -desc, 0
    os2.usWinAscent, os2.usWinDescent = asc, desc
    os2.fsSelection |= 1 << 7  # USE_TYPO_METRICS
    os2.usFirstCharIndex, os2.usLastCharIndex = 0x25, 0x39

    fam = FAMILY[kind]
    sub = {400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold'}[w]
    name = f['name']
    for rec in list(name.names):
        if rec.nameID in (1, 2, 3, 4, 6, 16, 17):
            name.removeNames(nameID=rec.nameID)
    full = fam + ' ' + sub
    for nid, val in ((1, fam), (2, sub), (3, full + ';Amvora'), (4, full), (6, full.replace(' ', '')), (16, fam), (17, sub)):
        name.setName(val, nid, 3, 1, 0x409)
        name.setName(val, nid, 1, 0, 0)
    f.flavor = 'woff2'
    out = OUT.format(kind=kind, w=w)
    f.save(out)
    return out, (adv if kind == 'num' else 'naturelle'), os.path.getsize(out)


if __name__ == '__main__':
    for kind in ('digits', 'num'):
        for w in (400, 500, 600, 700):
            out, adv, size = build(w, kind)
            print(os.path.relpath(out, ROOT), 'chasse', adv, size, 'octets')
