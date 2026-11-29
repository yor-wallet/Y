#!/usr/bin/env python3
"""APP ICON = the owner's mascot (supplied on 29/11/2026) — ONLY for the application icon:
   PWA (any + maskable), favicons, apple-touch, notification icon, Android launcher (adaptive + themed), store.
   E-mails, the site's artwork and the in-app screens keep their own logo (they still use assets/icons/dyt-icone-*.png).
   Source: brand/originals/mascotte-icone-source.png — a phone screenshot: its black strip + home bar at the bottom is cut off first,
   then the picture is only cropped and scaled (nothing is redrawn). Outputs (new names, so nothing else changes):
   - assets/icons/dyt-app-{16,32,48,180,192,512}.png, dyt-app-maskable-{192,512}.png, favicon.ico (root)
   - assets/icons/apple-touch-icon.png (legacy path kept in the service worker)
   - android/app/src/main/res/drawable-nodpi/ic_launcher_foreground.png + ic_launcher_monochrome.png, drawable/ic_launcher_background.xml
   - brand/play-store-icon-512.png
   - assets/splash/ios-*.jpg (iPhone start-up images: the icon on the black / ivory page, waves at the foot of the dark one), apple-touch-icon.png at the ROOT
     (iOS asks for it when a page has no <link>), welcome/img/app-icon.webp (the showcase shows the current app icon), android/.../ic_splash.png (Android 12 splash)
   Usage (repo root):  python3 -I brand/make_app_icon.py [--out FOLDER]   (--out writes the same tree elsewhere: dry run)
   Needs: Pillow, numpy."""
import argparse, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ap = argparse.ArgumentParser(); ap.add_argument('--out', default=ROOT); OUT = os.path.abspath(ap.parse_args().out)
os.chdir(ROOT)
LANCZOS = Image.LANCZOS

# ---------- 1. the artwork: cut the phone's black strip at the bottom ----------
src = Image.open('brand/originals/mascotte-icone-source.png').convert('RGB')
a = np.asarray(src).astype(int)
med = np.median(a.mean(axis=2), axis=1)                      # median luminance per row: the strip (even with the white home bar) is ~0
bottom = src.height
while bottom > 0 and med[bottom - 1] < 60: bottom -= 1
art = src.crop((0, 0, src.width, bottom))
AW, AH = art.size

def crop_sq(cx, cy, side):
    """square window around (cx, cy); outside the picture the edge pixels are repeated (the yellow background is a smooth gradient)"""
    x0, y0 = int(round(cx - side / 2)), int(round(cy - side / 2))
    pad = max(0, -x0, -y0, x0 + side - AW, y0 + side - AH)
    im, box = art, (x0, y0, x0 + side, y0 + side)
    if pad:
        im = Image.fromarray(np.pad(np.asarray(art), ((pad, pad), (pad, pad), (0, 0)), mode='edge'))
        box = tuple(v + pad for v in box)
    return im.crop(box)

# the head (ears, hat, glasses, collar) fills the "any" icon; the maskable / adaptive versions leave the OS mask room
ANY = crop_sq(350, 480, 700)
SAFE = crop_sq(350, 480, 900)                               # ear tip and nose inside the central 66 % (Android adaptive) / the 40 %-radius circle (maskable)

def dest(rel):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True); return p
def save(im, rel): im.save(dest(rel), optimize=True)
def sq(im, s): return im.resize((s, s), LANCZOS)
def rounded(im, s, ratio=0.225):
    big = Image.new('L', (s * 4, s * 4), 0); ImageDraw.Draw(big).rounded_rectangle((0, 0, s * 4 - 1, s * 4 - 1), radius=int(s * 4 * ratio), fill=255)
    out = sq(im, s).convert('RGBA'); out.putalpha(big.resize((s, s), LANCZOS)); return out

# ---------- 2. web ----------
A = 'assets/icons/'
for s in (16, 32, 48, 192, 512): save(rounded(ANY, s), A + f'dyt-app-{s}.png')           # rounded square, transparent corners (not masked by the OS)
save(sq(ANY, 180), A + 'dyt-app-180.png'); save(sq(ANY, 180), A + 'apple-touch-icon.png')   # iOS masks it itself: full bleed, no transparency
for s in (192, 512): save(sq(SAFE, s), A + f'dyt-app-maskable-{s}.png')
ico = [rounded(ANY, s) for s in (16, 32, 48)]
ico[2].save(dest('favicon.ico'), format='ICO', sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:2])
save(sq(ANY, 512), 'brand/play-store-icon-512.png')                                          # store listing: full bleed 512

# ---------- 3. Android launcher ----------
R = 'android/app/src/main/res/'
fg = sq(SAFE, 432).convert('RGBA'); save(fg, R + 'drawable-nodpi/ic_launcher_foreground.png')      # 108 dp @4x; the OS shows the central 72 dp
bg = tuple(int(v) for v in np.asarray(art.crop((0, 0, AW, 40))).reshape(-1, 3).mean(axis=0))        # the yellow at the top of the picture
open(dest(R + 'drawable/ic_launcher_background.xml'), 'w').write(
    '<?xml version="1.0" encoding="utf-8"?>\n<!-- the mascot picture\'s own yellow, behind the foreground -->\n'
    '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n'
    f'    <path android:pathData="M0,0 H108 V108 H0 Z" android:fillColor="#FF{bg[0]:02X}{bg[1]:02X}{bg[2]:02X}"/>\n</vector>\n')

# themed icon (Android 13): ONE solid silhouette of the mascot = everything that is not the connected yellow background.
# The background is told by its HUE (pure yellow, high saturation): the olive-green hat, the white fur and the dark glasses are not that.
hsv = np.asarray(SAFE.resize((216, 216), LANCZOS).convert('HSV')).astype(int)         # H 0-255 (yellow ≈ 40-46), S, V
hue = hsv[..., 0] * 360 / 255.0
bgish = (hue > 50) & (hue < 64.5) & (hsv[..., 1] > 200) & (hsv[..., 2] > 120)
bgish = np.asarray(Image.fromarray((bgish * 255).astype('uint8'), 'L').filter(ImageFilter.MinFilter(3))) > 0      # eroded: a one-pixel bridge (lime glasses frame) cannot let the fill into the head
H, W = bgish.shape; seen = np.zeros((H, W), bool)
st = [p for p in ((0, 0), (0, W - 1), (H - 1, 0), (H - 1, W - 1)) if bgish[p]]
for p in st: seen[p] = True
while st:
    y, x = st.pop()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ny, nx = y + dy, x + dx
        if 0 <= ny < H and 0 <= nx < W and bgish[ny, nx] and not seen[ny, nx]: seen[ny, nx] = True; st.append((ny, nx))
silh = ~seen                                                   # the mascot; holes (frames, patch) are filled: they are not connected to the border
sm = Image.fromarray((silh * 255).astype('uint8'), 'L').filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)).resize((432, 432), LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
al = np.asarray(sm).astype(float); al = np.clip((al - 90) / 80.0, 0, 1) * 255
mono = Image.fromarray(np.dstack([np.zeros_like(al), np.zeros_like(al), np.zeros_like(al), al]).astype('uint8'), 'RGBA')
save(mono, R + 'drawable-nodpi/ic_launcher_monochrome.png')

# ---------- 4. iPhone home-screen app: start-up images, root apple-touch-icon; showcase copy; Android 12 splash ----------
wave = Image.open('assets/brand/dyt-wave.webp').convert('RGBA')
ico = rounded(ANY, 512)
for f in sorted(os.listdir('assets/splash')):
    if not (f.startswith('ios-') and f.endswith('.jpg')): continue
    W, H = Image.open('assets/splash/' + f).size; dark = f.endswith('-dark.jpg')
    c = Image.new('RGBA', (W, H), (9, 9, 9, 255) if dark else (245, 245, 240, 255))
    s_ = int(min(W, H) * .30); c.alpha_composite(ico.resize((s_, s_), LANCZOS), ((W - s_) // 2, (H - s_) // 2 - int(H * .03)))
    if dark:
        wv = wave.resize((W, int(W * wave.height / wave.width)), LANCZOS); c.alpha_composite(wv, (0, H - wv.height))
    c.convert('RGB').save(dest('assets/splash/' + f), quality=88, optimize=True, progressive=True)
save(sq(ANY, 180), 'apple-touch-icon.png')
rounded(ANY, 192).save(dest('welcome/img/app-icon.webp'), 'WEBP', quality=90, method=6)
save(sq(SAFE, 432).convert('RGBA'), R + 'drawable-nodpi/ic_splash.png')
print('app icon (mascot) written to', OUT, '· art', art.size, '· background', bg)
