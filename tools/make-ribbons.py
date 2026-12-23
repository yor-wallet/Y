#!/usr/bin/env python3
"""Fonds « Voiles et vagues » d'Amvora (20.1.1.76).

Dessin original : deux voiles de boutre, trois vagues et un ruban plié, bordés de lumière.
L'image se répète de haut en bas sans couture, ce qui permet un mouvement continu avec une simple translation.

  python3 tools/make-ribbons.py            -> assets/ribbons/<ton>-<a|b>.webp
  python3 tools/make-ribbons.py /tmp/x 1.5 -> essai rapide ailleurs, à une autre échelle

Tons : blue, black, maroon, snow. « a » et « b » sont deux états de la lumière : le fondu de l'un à l'autre la fait courir sur les bords.
Dépendances : numpy, Pillow.
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

W, H = 430, 900          # taille d'un motif, en points
PAD = 140                # marge hors cadre, pour que la lumière ne soit pas coupée sur les côtés
SS = 2                   # suréchantillonnage des bords
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'ribbons')
K = float(sys.argv[2]) if len(sys.argv) > 2 else 3.0      # pixels par point (iPhone : 3)
L, R = -PAD, W + PAD


# ---------- tracés ----------
def seg(a, b, step=1.5):
    n = max(2, int(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
    return [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]


def arc(cx, cy, ax, ay, n=2.3, m=160, rev=False):
    """Quart de superellipse centré en (cx, cy), du point (cx+ax, cy) au point (cx, cy+ay)."""
    p = []
    for k in range(m + 1):
        t = k / m * math.pi / 2
        p.append((cx + ax * max(math.cos(t), 0) ** (2 / n), cy + ay * max(math.sin(t), 0) ** (2 / n)))
    return p[::-1] if rev else p


def wave(x0, y0, x1, y1, k=.5, m=200):
    """Crête de vague : horizontale aux deux bouts."""
    dx = (x1 - x0) * k
    p = []
    for i in range(m + 1):
        t = i / m
        a, b, c, d = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3
        p.append((a * x0 + b * (x0 + dx) + c * (x1 - dx) + d * x1, (a + b) * y0 + (c + d) * y1))
    return p


def path(*parts):
    p = []
    for q in parts:
        if p:
            p += seg(p[-1], q[0])
        p += list(q)
    return np.array(p + seg(p[-1], p[0]))


def sail(mast, top, foot, tip, n=2.05):
    return path([(mast, foot)], arc(mast, foot, tip - mast, top - foot, n, rev=True))


def smooth(p, width, step=.5):
    """Pas constant, puis lissage le long du tracé : la courbure varie sans à-coup, comme un pli."""
    q = np.vstack([p, p[:1]])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    n = int(d[-1] / step)
    s = np.arange(n) * d[-1] / n
    x, y = np.interp(s, d, q[:, 0]), np.interp(s, d, q[:, 1])
    w = int(width / step) | 1
    k = np.hanning(w + 2)[1:-1]
    k /= k.sum()
    f = lambda v: np.convolve(np.r_[v[-w:], v, v[:w]], k, 'same')[w:-w]
    return np.c_[f(x), f(y)], d[-1]


def outward(p):
    t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    t /= np.maximum(1e-9, np.hypot(*t.T))[:, None]
    n = np.c_[t[:, 1], -t[:, 0]]
    area = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    return n if area > 0 else -n


# ---------- composition : de l'arrière vers l'avant ----------
SHEETS = [
    dict(p=path(wave(L, 150, R, 30, .55), [(R, 420), (L, 420)]), base=.13, light=(-.2, -.98), at=.15, soft=30, shade=16),
    dict(p=sail(262, 64, 380, -40, 2.1), base=.17, light=(-.75, -.66), second=(.98, .1, .62), at=.55, soft=26, shade=22),
    dict(p=sail(286, 150, 420, 480, 2.0), base=.15, light=(.7, -.72), second=(-.98, .1, .56), at=.0, soft=26, shade=22),
    dict(p=path(wave(L, 262, R, 352, .5), [(R, 700), (L, 700)]), base=.15, light=(.1, -.99), at=.4, soft=30, shade=24),
    dict(p=path(wave(L, 486, R, 400, .62), [(R, 800), (L, 800)]), base=.14, light=(-.15, -.98), at=.8, soft=30, shade=24),
    dict(p=path(arc(150, 690, -150, -128, 2.5), [(R, 562), (R, 760)], arc(150, 690, -150, 86, 2.5, rev=True)),
         base=.17, light=(-.25, -.97), second=(-.1, .99, .85), at=.1, soft=30, shade=24),
    dict(p=path([(L, 676)], arc(300, 790, 150, -114, 2.5, rev=True), arc(300, 790, 150, 120, 2.5), [(L, 910)]),
         base=.15, light=(.25, -.97), second=(.1, .99, .8), at=.62, soft=30, shade=24),
]


# ---------- lumière ----------
def tile(draw, mode):
    """Dessine trois motifs superposés et garde celui du milieu : le haut et le bas se raccordent."""
    im = Image.new(mode, (round((W + 2 * PAD) * K) * SS, 3 * round(H * K) * SS), 0)
    d, h = ImageDraw.Draw(im), round(H * K) * SS
    for dy in (-H, 0, H):
        draw(d, lambda x, y: ((x + PAD) * K * SS + .3, (y + dy + H) * K * SS + .3), h)      # + 0,3 : jamais pile entre deux pixels
    a = np.asarray(im, np.float32)[h:2 * h]
    return a.reshape(a.shape[0] // SS, SS, a.shape[1] // SS, SS).mean((1, 3))


def mask(p):
    return tile(lambda d, at, h: d.polygon([at(x, y) for x, y in p], fill=255), 'L') / 255.


def edge(p, power, width, step=6):
    n, w = len(p), max(1, round(width * K * SS))

    def draw(d, at, h):
        for i in range(0, n, step):
            q = [at(*p[k % n]) for k in range(i, i + step + 1)]
            ys = [y for _, y in q]
            if max(ys) < h - 80 or min(ys) > 2 * h + 80:
                continue
            d.line(q, fill=float(power[i]), width=w, joint='curve')
    return tile(draw, 'F')


_kernel = {}


def blur(a, s):
    s *= K
    key = (a.shape, s)
    if key not in _kernel:
        fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None]
        _kernel[key] = np.exp(-2 * (math.pi * s) ** 2 * (fx ** 2 + fy ** 2)).astype(np.float32)
    return np.fft.irfft2(np.fft.rfft2(a) * _kernel[key], a.shape).astype(np.float32)


def render(phase, glow=.50):
    field = lines = None
    for c in SHEETS:
        p, length = smooth(c['p'], c['soft'])
        n, s = outward(p), np.arange(len(p)) / len(p)
        lit = np.clip(n @ np.array(c['light']), 0, 1) ** 1.1
        if 'second' in c:
            x, y, g = c['second']
            lit = np.maximum(lit, g * np.clip(n @ np.array([x, y]), 0, 1) ** 1.3)
        turns = max(1, round(length / 620))
        run = .5 + .5 * np.cos(2 * math.pi * (turns * s + c['at']) - phase)
        power = (.10 + lit) * (.40 + 1.0 * run)
        m, e = mask(p), edge(p, power, 1.4)
        if field is None:
            field, lines = np.full(m.shape, .16, np.float32), np.zeros(m.shape, np.float32)
        field = field * (1 - (1 - m) * np.clip(blur(m, c['shade']) * 1.5, 0, 1) * .66)          # ombre portée sur ce qui est derrière
        light = 5.4 * blur(e, 3.2) + 11.2 * blur(e, 9) + 21 * blur(e, 26) + 27 * blur(e, 62)     # halo intérieur, de plus en plus large
        field = field * (1 - m) + (c['base'] + light * glow) * m
        lines = np.maximum(lines * (1 - m), edge(p, .30 + power, .55))
    return field + lines * .85


RAMPS = {
    'blue': [(0, (0, 22, 88)), (.18, (0, 44, 148)), (.38, (4, 86, 212)), (.62, (22, 120, 252)), (.90, (78, 170, 255)), (1.25, (176, 226, 255)), (1.8, (255, 255, 255))],
    'black': [(0, (0, 0, 1)), (.18, (6, 7, 9)), (.38, (21, 23, 28)), (.62, (50, 54, 64)), (.90, (112, 119, 137)), (1.25, (196, 204, 222)), (1.8, (255, 255, 255))],
    'maroon': [(0, (26, 2, 11)), (.18, (62, 8, 24)), (.38, (104, 18, 40)), (.62, (148, 36, 60)), (.90, (196, 78, 98)), (1.25, (244, 172, 180)), (1.8, (255, 244, 244))],
    'snow': [(0, (206, 219, 246)), (.18, (219, 230, 250)), (.38, (231, 239, 253)), (.62, (240, 245, 254)), (.90, (249, 251, 255)), (1.25, (255, 255, 255)), (1.8, (255, 255, 255))],
}


def paint(v, tone):
    r = RAMPS[tone]
    xs = [a for a, _ in r]
    a = np.stack([np.interp(v, xs, [c[i] for _, c in r]) for i in range(3)], -1)
    x0 = round(PAD * K)
    return Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)[:, x0:x0 + round(W * K)])


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, phase in (('a', 0.), ('b', math.pi)):
        v = render(phase)
        for tone in RAMPS:
            f = os.path.join(OUT, f'{tone}-{name}.webp')
            paint(v, tone).save(f, quality=86, method=6, use_sharp_yuv=True)
            print(os.path.basename(f), f'{os.path.getsize(f) / 1024:.0f} Ko')
