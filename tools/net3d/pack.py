# Recadre les rendus, pose l'ombre de contact et écrit les images servies. python3 -I tools/net3d/pack.py <dossier des rendus>
import sys, os, numpy as np
from PIL import Image, ImageFilter
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D = sys.argv[1]; O = R + '/assets/net/'; os.makedirs(O, exist_ok=True)
for n in ('block', 'block-now'):
    im = Image.open(f'{D}/{n}.png').convert('RGBA'); b = im.getchannel('A').getbbox(); im = im.crop(b); w, h = im.size; pad = round(w * .09)
    c = Image.new('RGBA', (w + 2 * pad, h + pad + round(pad * 1.5)), 0); a = im.getchannel('A'); H = c.height
    # l'ombre au sol : la moitié basse du bloc, écrasée, floue
    s = a.crop((0, h // 2, w, h)).resize((round(w * .96), round(h * .30)), Image.LANCZOS); m = Image.new('L', c.size, 0); m.paste(s, (pad + round(w * .02), H - round(pad * .75) - s.height)); m = m.filter(ImageFilter.GaussianBlur(w * .035)).point(lambda v: round(v * .42))
    c = Image.composite(Image.new('RGBA', c.size, (10, 22, 74, 255)), c, m); sh = Image.new('RGBA', c.size, (10, 22, 74, 0)); sh.putalpha(m); sh.alpha_composite(im, (pad, pad))
    sh = sh.resize((276, round(276 * H / c.width)), Image.LANCZOS); sh.save(O + n + '.webp', quality=90, method=6, alpha_quality=95); print(n, sh.size, os.path.getsize(O + n + '.webp'))
im = Image.open(f'{D}/link.png').convert('RGBA'); im = im.crop(im.getchannel('A').getbbox()); im = im.resize((186, round(186 * im.height / im.width)), Image.LANCZOS); im.save(O + 'link.webp', quality=88, method=6, alpha_quality=92); print('link', im.size, os.path.getsize(O + 'link.webp'))
