"""Logos des services en SVG, prets a poser sur une plaque a la couleur de la marque (20.1.1.66).
   python tools/make-brand-marks.py        (dependances : numpy, pillow, potracer)
   Source vectorielle officielle -> meme dessin, en blanc (le fond porte la couleur de la marque).
   Source en pixels (Awasr, Wave, Zelle, Paga, MTN MoMo : aucun SVG publie accessible) -> contour trace a partir du fichier officiel, jamais redessine.
   Sources et provenance : brand/services/SOURCES.md. Sortie : assets/logos/svc/<id>.svg"""
import re, pathlib
import numpy as np, potrace
from PIL import Image
R = pathlib.Path(__file__).resolve().parent.parent
SRC, LOG, OUT = R / 'brand/services', R / 'assets/logos', R / 'assets/logos/svc'
OUT.mkdir(exist_ok=True)

def save(name, vb, body): (OUT / f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{body}</svg>\n', encoding='utf8'); print(name, (OUT / f'{name}.svg').stat().st_size)
def inner(p):
    s = re.sub(r'<\?xml.*?\?>|<!--.*?-->|<!DOCTYPE.*?>|<title>.*?</title>', '', p.read_text(encoding='utf8'), flags=re.S)
    m = re.search(r'<svg\b([^>]*)>(.*)</svg>', s, re.S); return re.search(r'viewBox="([^"]+)"', m[1])[1], re.sub(r'>\s+<', '><', m[2]).strip()
def white(p, name, vb=None, drop=None):
    v, b = inner(p)
    b0 = re.sub(r'<(clipPath|defs|style)\b.*?</\1>', '', b, flags=re.S)
    paths = re.findall(r'<path\b[^>]*>', b0)
    rects = ''.join(re.sub(r'\s(class|id|fill|data-name)="[^"]*"', '', t) for t in re.findall(r'<(?:rect|polygon|circle)\b[^>]*>', b0) if 'fill="none"' not in t)
    if drop: paths = [t for t in paths if not re.search(drop, t)]
    out = ''.join(f'<path{(" fill-rule=" + chr(34) + "evenodd" + chr(34)) if "evenodd" in t else ""}{(" transform=" + chr(34) + re.search(chr(32) + "transform=" + chr(34) + "([^" + chr(34) + "]+)", t)[1] + chr(34)) if " transform=" in t else ""} d="{re.search(chr(32) + "d=" + chr(34) + "([^" + chr(34) + "]+)", t, re.S)[1]}"/>' for t in paths)
    gt = re.search(r'<g\b[^>]*\btransform="([^"]+)"', b)
    save(name, vb or v, f'<g fill="#fff"{f" transform={chr(34)}{gt[1]}{chr(34)}" if gt else ""}>{out}{rects}</g>')

K = 6
def up(p): i = Image.open(p).convert('RGBA'); return np.asarray(i.resize((i.width * K, i.height * K), Image.LANCZOS)).astype(int)
def trace(mask):
    d = ''
    for c in potrace.Bitmap(~mask).trace(turdsize=60, opttolerance=.4):
        f = lambda q: f'{q.x / K:.2f} {q.y / K:.2f}'
        d += 'M' + f(c.start_point)
        for s in c.segments: d += f'L{f(s.c)}L{f(s.end_point)}' if s.is_corner else f'C{f(s.c1)} {f(s.c2)} {f(s.end_point)}'
        d += 'Z'
    return d
def box(*ms):
    m = np.logical_or.reduce(ms); y, x = np.where(m); return f'{x.min() / K:.1f} {y.min() / K:.1f} {(x.max() - x.min()) / K:.1f} {(y.max() - y.min()) / K:.1f}'
near = lambda a, c, t: np.abs(a[..., :3] - np.array(c)).sum(-1) < t

white(LOG / 'om-ooredoo.svg', 'ooredoo'); white(LOG / 'om-omantel.svg', 'omantel'); white(LOG / 'om-vodafone.svg', 'vodafone'); white(LOG / 'ng-airtel.svg', 'airtel')
white(SRC / 'opay.svg', 'opay', '2 5 83 30'); white(SRC / 'palmpay.svg', 'palmpay'); white(SRC / 'kuda.svg', 'kuda', '95 60 1220 312'); white(SRC / 'moneygram.svg', 'moneygram')
white(SRC / 'moniepoint-mark.svg', 'moniepoint', '118 118 276 276', drop='2456e4')
a = up(SRC / 'awasr.png'); m = a[..., 3] > 127; save('awasr', box(m), f'<path fill="#fff" fill-rule="evenodd" d="{trace(m)}"/>')
a = up(SRC / 'zelle.png'); m = (a[..., :3].min(-1) > 190) & (a[..., 3] > 200); save('zelle', box(m), f'<path fill="#fff" fill-rule="evenodd" d="{trace(m)}"/>')
a = up(SRC / 'paga.webp'); m = a[..., 2] < 160; save('paga', box(m), f'<path fill="#fff" fill-rule="evenodd" d="{trace(m)}"/>')
a = up(SRC / 'mtn-momo.webp'); m = (a[..., 0] > 128) & (a[..., 1] > 128); save('mtn-momo', '0 0 256 256', f'<path fill="#FFCB05" fill-rule="evenodd" d="{trace(m)}"/>')
a = up(SRC / 'wave.png'); op = a[..., 3] > 200
sky = near(a, (29, 196, 255), 230); wh = (a[..., :3].min(-1) > 150) & op; org = (a[..., 0] > 150) & (a[..., 2] < 110) & op
body = op & ~sky; e = 6 * K; body[:e] = body[-e:] = False; body[:, :e] = body[:, -e:] = False
save('wave', '0 0 192 192', f'<path fill="#010202" fill-rule="evenodd" d="{trace(body)}"/><path fill="#fff" fill-rule="evenodd" d="{trace(wh & body)}"/><path fill="#FF7F00" fill-rule="evenodd" d="{trace(org & body)}"/>')
v, b = inner(LOG / 'om-orange.svg'); save('orange', v, b)
