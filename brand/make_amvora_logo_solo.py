#!/usr/bin/env python3
"""LOGO AMVORA — style « Solo Leveling » (09/12/2026).

Demande du propriétaire : « transformation du logo, un style manga » → « je préfère le style Solo Leveling, avec ses couleurs magnifiques »,
« tu peux redessiner les formes si c'est pour un meilleur résultat ».

Le style : ombres profondes + énergie bleu électrique / violet (l'aura du Monarque des Ombres), cœur blanc incandescent, halos, cercle magique à
graduations, étincelles qui montent, fenêtre « Système » (contour néon) pour la ligne de fondation.
Le logo est dessiné ici en SVG (formes redessinées : monogramme A anguleux, orbite en croissant avec sa bille, lettres AMVORA anguleuses dont le O
garde la petite puce bleue du logo d'origine ; les textes « TECHNOLOGIES », « INNOVATION WITHOUT LIMITS. » et « AMT | Founded by Adam Mohamed Touré »
sont ceux du propriétaire, mot pour mot), puis rendu par Chromium (tools/render-svg.mjs) en WebP à fond transparent.

Deux variantes :
  clair  : corps des lettres bleu nuit + liseré néon (lisible sur fond clair), halo violet léger ;
  sombre : corps blanc incandescent + halo bleu / violet (lisible sur fond sombre).

Sorties (mêmes noms que les anciens logos : toute l'application les prend) :
  assets/brand/amvora-logo.webp / -768.webp / -dark.webp / -dark-768.webp
  assets/brand/amvora-emblem.webp (monogramme seul, 1032×802, à mettre sur fond sombre) — héros des écrans de présentation
Sources vectorielles : brand/originals/amvora-logo-solo-clair.svg / -sombre.svg

Usage : python3 -I brand/make_amvora_logo_solo.py      (Pillow ; Chromium via tools/render-svg.mjs)
"""
import math, os, random, subprocess, sys, tempfile
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'assets', 'brand')
W, H = 1536, 1024
CX = 768

# ---------------------------------------------------------------------------------------------------- lettres (boîte 200 × 150)
GLYPHS = {
    'A': ('M0,150 L62,0 L138,0 L200,150 L156,150 L146,118 L54,118 L44,150 Z M66,84 L134,84 L100,34 Z'),
    'M': ('M0,150 L0,0 L46,0 L100,78 L154,0 L200,0 L200,150 L158,150 L158,62 L112,128 L88,128 L42,62 L42,150 Z'),
    'V': ('M0,0 L46,0 L100,98 L154,0 L200,0 L122,150 L78,150 Z'),
    'O': ('M44,0 L156,0 L200,44 L200,106 L156,150 L44,150 L0,106 L0,44 Z M62,36 L138,36 L162,60 L162,90 L138,114 L62,114 L38,90 L38,60 Z'),
    'R': ('M0,0 L142,0 L200,42 L200,86 L172,112 L200,150 L152,150 L124,116 L42,116 L42,150 L0,150 Z M42,34 L130,34 L158,50 L158,76 L130,86 L42,86 Z'),
}
WORD = 'AMVORA'
LW, LH, GAP = 200, 150, 22
WORD_W = len(WORD) * LW + (len(WORD) - 1) * GAP
WORD_X0 = (W - WORD_W) / 2
WORD_Y0 = 590

# emblème : monogramme A (boîte 240 × 230)
EMB_A = 'M0,230 L84,0 L156,0 L240,230 L176,230 L158,170 L82,170 L64,230 Z M88,126 L152,126 L120,50 Z'
EMB_S = 1.46
EMB_W, EMB_H = 240 * EMB_S, 230 * EMB_S
EMB_X0, EMB_Y0 = CX - EMB_W / 2, 118
EMB_CY = EMB_Y0 + EMB_H / 2

PAL = {
    'sombre': dict(
        body0='#FFFFFF', body1='#E6F3FF', body2='#9FC6FF',
        edge0='#BFF4FF', edge1='#5C9BFF', edge2='#A88BFF',
        glow='#3F7BFF', glow2='#8A5BFF', ghost='#6B3DFF', ghost_op='.55',
        text='#EAF1FF', sub='#C9D8FF', particle='#BFE4FF', ring_op='.62', orb_core='#FFFFFF',
        pill_fill='#080C24', pill_op='.9',
    ),
    'clair': dict(
        body0='#0E1640', body1='#0F1B57', body2='#2437A8',
        edge0='#6FE3FF', edge1='#3E7BFF', edge2='#9A6BFF',
        glow='#3F6BFF', glow2='#8A5BFF', ghost='#7B4DFF', ghost_op='.42',
        text='#101A47', sub='#26357E', particle='#4F7BFF', ring_op='.5', orb_core='#FFFFFF',
        pill_fill='#0A1236', pill_op='1',
    ),
}


def glyph_group(ch, x, y, s=1.0):
    return '<g transform="translate(%.1f %.1f) scale(%.4f)"><path d="%s" fill-rule="evenodd"/></g>' % (x, y, s, GLYPHS[ch])


def word_paths(dx=0, dy=0):
    out = []
    for i, ch in enumerate(WORD):
        out.append(glyph_group(ch, WORD_X0 + i * (LW + GAP) + dx, WORD_Y0 + dy))
    return '\n'.join(out)


def sparkle_path(cx, cy, r, k=0.14):
    kk = r * k
    return 'M%.1f,%.1f L%.1f,%.1f L%.1f,%.1f L%.1f,%.1f L%.1f,%.1f L%.1f,%.1f L%.1f,%.1f L%.1f,%.1f Z' % (
        cx, cy - r, cx + kk, cy - kk, cx + r, cy, cx + kk, cy + kk, cx, cy + r, cx - kk, cy + kk, cx - r, cy, cx - kk, cy - kk)


def particles(p, n=44, seed=26):
    rnd = random.Random(seed)
    out = []
    for _ in range(n):
        # nuage autour du monogramme, plus dense vers le haut et vers la droite (l'énergie monte)
        ang = rnd.uniform(0, 2 * math.pi)
        rad = rnd.uniform(215, 330)
        x = CX + math.cos(ang) * rad * 1.12
        y = EMB_CY + math.sin(ang) * rad * 0.92 - rnd.uniform(0, 30)
        if y > 560 or y < 12 or x < 70 or x > W - 70:
            continue
        s = rnd.choice([3, 4, 5, 6, 8, 10])
        o = rnd.uniform(.35, .95)
        rot = rnd.choice([0, 45])
        out.append('<rect x="%.1f" y="%.1f" width="%d" height="%d" transform="rotate(%d %.1f %.1f)" opacity="%.2f"/>' % (x - s / 2, y - s / 2, s, s, rot, x, y, o))
    return '\n'.join(out)


def flames(p, variant):
    """Traits d'énergie qui montent derrière le monogramme (l'aura du « Monarque des Ombres ») : fins, de longueurs variées, qui s'estompent vers le haut."""
    rnd = random.Random(11)
    out = []
    base_y = EMB_Y0 + EMB_H * 0.92
    for i in range(34):
        off = rnd.uniform(-1, 1)
        x = CX + off * 330
        fall = 1.0 - abs(off) * 0.55
        hgt = rnd.uniform(70, 250) * fall
        wdt = rnd.choice([2, 2, 3, 3, 4, 6])
        y1 = base_y - rnd.uniform(0, 90)
        out.append('<rect x="%.1f" y="%.1f" width="%d" height="%.1f" rx="%.1f" opacity="%.2f"/>' % (x - wdt / 2, y1 - hgt, wdt, hgt, wdt / 2, rnd.uniform(.35, .85)))
    return '\n'.join(out)


def ring_ticks(cx, cy, r_in, r_out, n, long_every=6):
    out = []
    for i in range(n):
        a = i * 2 * math.pi / n
        ro = r_out + (8 if i % long_every == 0 else 0)
        out.append('M%.1f,%.1f L%.1f,%.1f' % (cx + r_in * math.cos(a), cy + r_in * math.sin(a), cx + ro * math.cos(a), cy + ro * math.sin(a)))
    return ' '.join(out)


def build(variant, emblem_only=False, vb=(0, 0, W, H), ball_k=1.0, bare=False):
    """ball_k : échelle des étincelles de la bille ; bare : monogramme + orbite seuls (sans flammes, cercle magique, particules ni étincelles secondaires — icônes de petite taille)."""
    p = PAL[variant]
    dark = variant == 'sombre'
    ecx, ecy = CX, EMB_CY
    # orbite : croissant incliné à -24°, du bas-gauche (sous le A) au haut-droit (la bille)
    ox, oy, rx, ry_o, ry_i, rot = CX, EMB_Y0 + EMB_H * 0.74, 345, 92, 40, -24
    tip_r = (ox + rx * math.cos(math.radians(rot)), oy + rx * math.sin(math.radians(rot)))
    ball = tip_r
    word_cy = WORD_Y0 + LH / 2

    svg = []
    a = svg.append
    a('<svg xmlns="http://www.w3.org/2000/svg" viewBox="%d %d %d %d" width="%d" height="%d">' % (vb[0], vb[1], vb[2], vb[3], vb[2], vb[3]))
    a('<defs>')
    a('<linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (p['body0'], p['body1'], p['body2']))
    a('<linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="%s"/><stop offset=".55" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (p['edge0'], p['edge1'], p['edge2']))
    a('<linearGradient id="edgeH" gradientUnits="userSpaceOnUse" x1="%d" y1="0" x2="%d" y2="0"><stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (WORD_X0, WORD_X0 + WORD_W, p['edge0'], p['edge1'], p['edge2']))
    a('<linearGradient id="orbit" gradientUnits="userSpaceOnUse" x1="%.0f" y1="%.0f" x2="%.0f" y2="%.0f"><stop offset="0" stop-color="%s" stop-opacity="0"/><stop offset=".25" stop-color="%s"/><stop offset=".75" stop-color="%s"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient>' % (ox - rx, oy + 40, ox + rx, oy - 130, p['glow2'], p['edge1'], p['edge0']))
    a('<linearGradient id="flame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s" stop-opacity="0"/></linearGradient>' % (p['glow2'], p['glow']))
    a('<radialGradient id="orb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="%s"/><stop offset=".35" stop-color="%s"/><stop offset=".7" stop-color="%s"/><stop offset="1" stop-color="%s" stop-opacity="0"/></radialGradient>' % (p['orb_core'], p['edge0'], p['edge1'], p['edge1']))
    a('<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="%s" stop-opacity=".55"/><stop offset=".6" stop-color="%s" stop-opacity=".18"/><stop offset="1" stop-color="%s" stop-opacity="0"/></radialGradient>' % (p['glow'], p['glow2'], p['glow2']))
    a('<linearGradient id="streak" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>')
    a('<linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="%s"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>' % ('.55' if dark else '.22'))
    a('<linearGradient id="sub" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (p['edge1'], p['edge2']))
    a('<filter id="b4" x="-20%%" y="-20%%" width="140%%" height="140%%"><feGaussianBlur stdDeviation="4"/></filter>')
    a('<filter id="b10" x="-30%%" y="-30%%" width="160%%" height="160%%"><feGaussianBlur stdDeviation="10"/></filter>')
    a('<filter id="b24" x="-40%%" y="-40%%" width="180%%" height="180%%"><feGaussianBlur stdDeviation="24"/></filter>')
    a('<filter id="b2"><feGaussianBlur stdDeviation="1.6"/></filter>')
    a('<clipPath id="wordclip">%s</clipPath>' % word_paths())
    a('</defs>')

    # ------------------------------------------------------------ aura (derrière tout)
    a('<g>')
    a('<ellipse cx="%d" cy="%.0f" rx="470" ry="330" fill="url(#halo)"/>' % (ecx, ecy + 10))
    if not bare:
        a('<g fill="url(#flame)">%s</g>' % flames(p, variant))
    a('</g>')

    # ------------------------------------------------------------ cercle magique
    a('<g fill="none" stroke="url(#edge)" opacity="%s"%s>' % (p['ring_op'], ' display="none"' if bare else ''))
    a('<circle cx="%d" cy="%.0f" r="268" stroke-width="3"/>' % (ecx, ecy))
    a('<circle cx="%d" cy="%.0f" r="214" stroke-width="2" stroke-dasharray="26 14"/>' % (ecx, ecy))
    a('<circle cx="%d" cy="%.0f" r="176" stroke-width="1.5" opacity=".7"/>' % (ecx, ecy))
    a('<path d="%s" stroke-width="3" stroke-linecap="butt"/>' % ring_ticks(ecx, ecy, 276, 288, 72))
    # losanges de rune aux six sommets
    for k in range(6):
        ang = math.radians(-90 + k * 60)
        rx_, ry_ = ecx + 268 * math.cos(ang), ecy + 268 * math.sin(ang)
        a('<path d="%s" fill="url(#edge)" stroke="none"/>' % sparkle_path(rx_, ry_, 15, .42))
    a('</g>')

    # ------------------------------------------------------------ orbite arrière (derrière le A)
    a('<g transform="rotate(%d %d %.0f)" fill="none">' % (rot, ox, oy))
    a('<path d="M%d,%.0f A%d,%d 0 0 1 %d,%.0f" stroke="url(#edge)" stroke-width="7" opacity=".55" stroke-linecap="round"/>' % (ox - rx, oy, rx, ry_o, ox + rx, oy))
    a('</g>')

    # ------------------------------------------------------------ monogramme A
    a('<g transform="translate(%.1f %.1f) scale(%.3f)">' % (EMB_X0, EMB_Y0, EMB_S))
    a('<path d="%s" fill-rule="evenodd" fill="%s" filter="url(#b24)" opacity=".85"/>' % (EMB_A, p['glow']))
    a('<path d="%s" fill-rule="evenodd" fill="%s" filter="url(#b10)" opacity=".8" transform="translate(5 6)"/>' % (EMB_A, p['ghost']))
    a('<path d="%s" fill-rule="evenodd" fill="%s" opacity="%s" transform="translate(7 8)"/>' % (EMB_A, p['ghost'], p['ghost_op']))
    a('<path d="%s" fill-rule="evenodd" fill="url(#body)" stroke="url(#edge)" stroke-width="5" stroke-linejoin="miter"/>' % EMB_A)
    # reflets : limités à la silhouette du A
    a('<clipPath id="emb"><path d="%s" fill-rule="evenodd"/></clipPath>' % EMB_A)
    a('<g clip-path="url(#emb)"><path d="M-10,60 L250,10 L250,56 L-10,120 Z" fill="#fff" opacity="%s"/><rect x="0" y="0" width="240" height="120" fill="url(#sheen)"/></g>' % ('.30' if dark else '.16'))
    a('</g>')

    # ------------------------------------------------------------ orbite avant (devant le A) + bille
    a('<g transform="rotate(%d %d %.0f)">' % (rot, ox, oy))
    cres = 'M%d,%.0f A%d,%d 0 0 0 %d,%.0f A%d,%d 0 0 1 %d,%.0f Z' % (ox - rx, oy, rx, ry_o, ox + rx, oy, rx, ry_i, ox - rx, oy)
    a('<path d="%s" fill="%s" filter="url(#b10)" opacity=".9"/>' % (cres, p['glow']))
    a('<path d="%s" fill="url(#orbit)"/>' % cres)
    a('<path d="M%d,%.0f A%d,%d 0 0 0 %d,%.0f" fill="none" stroke="#fff" stroke-width="3" opacity=".75" stroke-linecap="round" transform="translate(0 -2)"/>' % (ox - rx * .82, oy + ry_o * .55, rx * .98, ry_o * .96, ox + rx * .9, oy + 4))
    a('</g>')
    bx, by = ball
    a('<circle cx="%.0f" cy="%.0f" r="74" fill="url(#orb)" opacity=".9"/>' % (bx, by))
    a('<circle cx="%.0f" cy="%.0f" r="23" fill="%s" stroke="%s" stroke-width="5"/>' % (bx, by, p['orb_core'], p['edge1']))
    a('<path d="%s" fill="#fff" filter="url(#b2)"/>' % sparkle_path(bx, by, 118 * ball_k, .09))
    a('<path d="%s" fill="#fff"%s/>' % (sparkle_path(bx, by, 96 * ball_k, .1), '' if dark else ' stroke="%s" stroke-width="3"' % p['edge1']))
    # étincelles secondaires
    for sx, sy, sr in (() if bare else ((ecx, EMB_Y0 - 6, 40), (ox - rx * .9 * math.cos(math.radians(24)) - 6, oy + 170, 30), (ecx - 250, ecy - 120, 24))):
        a('<path d="%s" fill="#fff" opacity=".95"%s/>' % (sparkle_path(sx, sy, sr, .13), '' if dark else ' stroke="%s" stroke-width="2.5"' % p['edge1']))

    # ------------------------------------------------------------ particules
    if not bare:
        a('<g fill="%s">%s</g>' % (p['particle'], particles(p)))

    if emblem_only:
        a('</svg>')
        return '\n'.join(svg)

    # ------------------------------------------------------------ mot AMVORA
    a('<g>')
    a('<g fill="%s" filter="url(#b24)" opacity="%s">%s</g>' % (p['glow'], '.95' if dark else '.7', word_paths()))
    a('<g fill="%s" opacity="%s">%s</g>' % (p['ghost'], p['ghost_op'], word_paths(9, 10)))
    a('<g fill="url(#body)" stroke="url(#edgeH)" stroke-width="4" stroke-linejoin="miter">%s</g>' % word_paths())
    a('<g clip-path="url(#wordclip)"><rect x="%d" y="%d" width="%d" height="%d" fill="url(#sheen)"/></g>' % (WORD_X0, WORD_Y0, WORD_W, LH))
    # puce du O (clin d'œil à la puce bleue du logo d'origine)
    ox_ = WORD_X0 + 3 * (LW + GAP) + LW / 2
    a('<rect x="%.1f" y="%.1f" width="46" height="34" rx="6" fill="%s" filter="url(#b10)"/>' % (ox_ - 23, word_cy - 17, p['glow']))
    a('<rect x="%.1f" y="%.1f" width="40" height="28" rx="5" fill="url(#edge)"/>' % (ox_ - 20, word_cy - 14))
    a('<path d="M%.1f,%.1f L%.1f,%.1f L%.1f,%.1f" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" opacity=".95"/>' % (ox_ - 12, word_cy - 5, ox_, word_cy + 4, ox_ + 12, word_cy - 5))
    # ®
    rx0 = WORD_X0 + WORD_W + 8
    a('<circle cx="%.0f" cy="%.0f" r="17" fill="none" stroke="%s" stroke-width="3"/><text x="%.0f" y="%.0f" font-family="Inter Display,Inter,Arial,sans-serif" font-weight="800" font-size="22" text-anchor="middle" fill="%s">R</text>' % (rx0 + 6, WORD_Y0 - 4, p['text'], rx0 + 6, WORD_Y0 + 3, p['text']))
    # traînée de lumière horizontale
    a('<rect x="%d" y="%.1f" width="%d" height="4" fill="url(#streak)" opacity="%s" filter="url(#b2)"/>' % (WORD_X0 - 60, WORD_Y0 + LH * .30, WORD_W + 120, '.8' if dark else '.0'))
    a('</g>')

    # ------------------------------------------------------------ TECHNOLOGIES + traits d'énergie
    ty = WORD_Y0 + LH + 92
    a('<g>')
    a('<text x="%d" y="%d" font-family="Inter Display,Inter,Arial,sans-serif" font-weight="800" font-size="60" letter-spacing="26" text-anchor="middle" fill="%s" style="text-indent:0">TECHNOLOGIES</text>' % (CX + 13, ty, p['text']))
    for sign in (-1, 1):
        x0 = CX + sign * 392
        x1 = CX + sign * 676
        a('<path d="M%d,%d L%d,%d L%d,%d Z" fill="url(#edge)" filter="url(#b4)" opacity=".8"/>' % (x0, ty - 24, x1, ty - 24 - (0), x0, ty - 20) if False else '')
        a('<path d="M%d,%d L%d,%d L%d,%d L%d,%d Z" fill="url(#edge)"/>' % (x0, ty - 27, x1, ty - 22, x1, ty - 18, x0, ty - 20 + 2))
        a('<path d="M%d,%d L%d,%d L%d,%d L%d,%d Z" fill="%s" filter="url(#b10)" opacity=".7"/>' % (x0, ty - 27, x1, ty - 22, x1, ty - 18, x0, ty - 18, p['glow']))
        a('<rect x="%d" y="%d" width="12" height="12" transform="rotate(45 %d %d)" fill="#fff"/>' % (x0 - 6, ty - 29, x0, ty - 23))
    a('</g>')

    # ------------------------------------------------------------ slogan
    sy = ty + 66
    a('<text x="%d" y="%d" font-family="Inter Display,Inter,Arial,sans-serif" font-style="italic" font-weight="700" font-size="37" letter-spacing="13" text-anchor="middle"><tspan fill="%s">INNOVATION </tspan><tspan fill="url(#sub)">WITHOUT LIMITS.</tspan></text>' % (CX + 6, sy, p['text']))

    # ------------------------------------------------------------ fenêtre « Système »
    py, ph, pw = sy + 38, 64, 640
    px = CX - pw / 2
    a('<g>')
    a('<rect x="%.0f" y="%d" width="%d" height="%d" rx="32" fill="none" stroke="url(#edge)" stroke-width="6" filter="url(#b10)" opacity=".85"/>' % (px, py, pw, ph))
    a('<rect x="%.0f" y="%d" width="%d" height="%d" rx="32" fill="%s" fill-opacity="%s" stroke="url(#edge)" stroke-width="3"/>' % (px, py, pw, ph, p['pill_fill'], p['pill_op']))
    a('<text x="%.0f" y="%d" font-family="Inter Display,Inter,Arial,sans-serif" font-weight="900" font-size="34" letter-spacing="3" fill="#fff">AMT</text>' % (px + 40, py + 43))
    a('<rect x="%.0f" y="%d" width="3" height="34" fill="#8FB4FF" opacity=".8"/>' % (px + 146, py + 15))
    a('<text x="%.0f" y="%d" font-family="Inter Display,Inter,Arial,sans-serif" font-weight="500" font-size="29" fill="#DCE6FF">Founded by Adam Mohamed Touré</text>' % (px + 172, py + 42))
    a('</g>')
    a('</svg>')
    return '\n'.join(svg)


def render(svg_text, name, w, h, scale=2):
    d = os.path.join(HERE, 'originals')
    os.makedirs(d, exist_ok=True)
    svg_path = os.path.join(d, name + '.svg')
    open(svg_path, 'w', encoding='utf-8').write(svg_text)
    png = os.path.join(tempfile.gettempdir(), name + '.png')
    subprocess.run(['node', os.path.join(ROOT, 'tools', 'render-svg.mjs'), svg_path, png, str(w), str(h), str(scale)], check=True, cwd=ROOT)
    return Image.open(png).convert('RGBA')


def save(img, name, size):
    p = os.path.join(OUT, name)
    img = img.resize(size, Image.LANCZOS)
    img.save(p, 'WEBP', quality=92, method=6, exact=True)
    print(name, img.size, os.path.getsize(p) // 1024, 'Ko')


EMB_VB = (338, -24, 860, 668)       # cadrage du monogramme seul (rapport 1,29)


if __name__ == '__main__':
    for variant, suffix in (('clair', ''), ('sombre', '-dark')):
        im = render(build(variant), 'amvora-logo-solo-' + variant, W, H, 2)
        save(im, 'amvora-logo%s.webp' % suffix, (W, H))
        save(im, 'amvora-logo%s-768.webp' % suffix, (768, 512))
    # monogramme seul sur fond sombre : héros des écrans de présentation (accueil visiteur, diaporama, vitrine)
    emb = render(build('sombre', emblem_only=True, vb=EMB_VB), 'amvora-emblem-solo', EMB_VB[2], EMB_VB[3], 2)
    save(emb, 'amvora-emblem.webp', (1032, 802))
