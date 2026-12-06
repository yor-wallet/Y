#!/usr/bin/env python3
"""APP ICON = the DYT icon of the kit delivered by the owner (30/11/2026): the crown, DYT in Satoshi Black italic (D and T white, Y lime),
   the lime orbit and the sparkle on the dark gradient. Source of truth: brand/dyt-kit/ (GUIDE.md §6; logo/svg masters, logo/png exports, logo/gen.py).
   The files of the kit are COPIED byte for byte (nothing is redrawn here); only the iPhone start-up images are composed.
   Outputs
   - web: assets/icons/favicon-{16,32,48}.png (the simplified « crowned Y », readable under 48 px), icon-{192,512}.png, maskable-512.png, apple-touch-icon-180.png,
          favicon.ico and apple-touch-icon.png at the ROOT (browsers and iOS ask for them there when a page has no <link>)
   - iPhone start-up images: assets/splash/ios-*.jpg (the icon on the black / ivory page, waves at the foot of the dark one)
   - showcase: welcome/img/app-icon.webp (the site shows the current app icon)
   - Android: drawable-nodpi/ic_launcher_foreground.png + ic_launcher_background.png (adaptive layers; the foreground is also the themed-icon layer, as in the kit),
              ic_splash.png (Android 12 splash), brand/play-store-icon-512.png
   Usage (repo root):  python3 -I brand/make_app_icon.py [--out FOLDER]   (--out writes the same tree elsewhere: dry run)
   To change the drawing: edit brand/dyt-kit/logo/gen.py (needs cairosvg) and run it there, then run this script.   Needs: Pillow."""
import argparse, os, shutil
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
ap = argparse.ArgumentParser(); ap.add_argument('--out', default=ROOT); OUT = os.path.abspath(ap.parse_args().out)
os.chdir(ROOT)
KIT = 'brand/dyt-kit/logo/png/'
LANCZOS = Image.LANCZOS

def dest(rel):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True); return p
def copy(src, rel): shutil.copyfile(KIT + src, dest(rel))

# ---------- 1. web ----------
A = 'assets/icons/'
for s in (16, 32, 48): copy(f'web/favicon-{s}.png', A + f'favicon-{s}.png')
for s in (192, 512): copy(f'web/icon-{s}.png', A + f'icon-{s}.png')
copy('web/maskable-512.png', A + 'maskable-512.png')
copy('web/apple-touch-icon-180.png', A + 'apple-touch-icon-180.png'); copy('web/apple-touch-icon-180.png', 'apple-touch-icon.png')
copy('web/favicon.ico', 'favicon.ico')

# ---------- 2. Android ----------
R = 'android/app/src/main/res/'
copy('android/ic_launcher_foreground-432.png', R + 'drawable-nodpi/ic_launcher_foreground.png')
copy('android/ic_launcher_background-432.png', R + 'drawable-nodpi/ic_launcher_background.png')
copy('android/ic_launcher_foreground-432.png', R + 'drawable-nodpi/ic_splash.png')              # Android 12: the foreground sits inside the central circle, on the black window colour
copy('android/playstore-512.png', 'brand/play-store-icon-512.png')

# ---------- 3. iPhone start-up images + showcase ----------
rounded = Image.open(KIT + 'dyt-icon-dark-1024.png').convert('RGBA')                              # the master with its own rounded corners
wave = Image.open('assets/brand/dyt-wave.webp').convert('RGBA')
for f in sorted(os.listdir('assets/splash')):
    if not (f.startswith('ios-') and f.endswith('.jpg')): continue
    W, H = Image.open('assets/splash/' + f).size; dark = f.endswith('-dark.jpg')
    c = Image.new('RGBA', (W, H), (9, 11, 9, 255) if dark else (245, 245, 240, 255))
    s_ = int(min(W, H) * .30); c.alpha_composite(rounded.resize((s_, s_), LANCZOS), ((W - s_) // 2, (H - s_) // 2 - int(H * .03)))
    if dark:
        wv = wave.resize((W, int(W * wave.height / wave.width)), LANCZOS); c.alpha_composite(wv, (0, H - wv.height))
    c.convert('RGB').save(dest('assets/splash/' + f), quality=88, optimize=True, progressive=True)
rounded.resize((288, 288), LANCZOS).save(dest('welcome/img/app-icon.webp'), 'WEBP', quality=90, method=6)   # 20.1.1.2: drawn 96 points -> 3 pixels per point
print('app icon (DYT kit) written to', OUT)
