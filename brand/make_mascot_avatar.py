#!/usr/bin/env python3
"""Avatar of the account card (assets/brand/dyt-mascotte-avatar.webp, drawn 64 x 64 points).
   20.1.1.2 (« 4K » request of the owner, 06/12/2026): the file had 96 pixels (1.5 per point, soft on a 3x phone); it is now cut from the
   owner's original (brand/originals/mascotte-icone-source.png) with the SAME square as before (head, hat and glasses), at 256 pixels = 4 per point (20.1.1.13).
   Nothing is redrawn, recoloured or retouched: one crop and one downscale.
   Usage (repo root): python3 -I brand/make_mascot_avatar.py    Needs Pillow."""
import os
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); os.chdir(ROOT)
src = Image.open('brand/originals/mascotte-icone-source.png').convert('RGB')
BOX = (127, 158, 602, 633)          # the square the 96-pixel file was cut from (found by matching it against the original)
src.crop(BOX).resize((256, 256), Image.LANCZOS).save('assets/brand/dyt-mascotte-avatar.webp', 'WEBP', quality=90, method=6)
print('avatar written: 256 x 256')
