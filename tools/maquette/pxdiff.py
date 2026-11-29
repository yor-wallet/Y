import sys
from PIL import Image, ImageChops
a = Image.open(sys.argv[1]).convert('RGB'); b = Image.open(sys.argv[2]).convert('RGB')
if a.size != b.size: print('tailles', a.size, b.size); b = b.crop((0, 0) + a.size)
d = ImageChops.difference(a, b); W, H = a.size; px = d.load()
mask = Image.new('L', a.size, 0); m = mask.load(); n = 0
for y in range(H):
    for x in range(W):
        r, g, bl = px[x, y]
        if max(r, g, bl) > 24: m[x, y] = 255; n += 1
print('pixels différents (>24):', n, '/', W * H, '= %.2f%%' % (100.0 * n / (W * H)))
# rows of difference: list the horizontal bands that differ
rows = [sum(1 for x in range(W) if m[x, y]) for y in range(H)]
bands = []; y = 0
while y < H:
    if rows[y] > 2:
        y0 = y
        while y < H and rows[y] > 2: y += 1
        bands.append((y0, y - 1, max(rows[y0:y])))
    y += 1
for y0, y1, mx in bands[:30]: print('  bande y=%d..%d (max %d px/ligne)' % (y0, y1, mx))
red = Image.new('RGB', a.size, (255, 0, 64)); comp = Image.composite(red, b.convert('RGB'), mask.point(lambda v: 160 if v else 0))
side = Image.new('RGB', (W * 3 + 20, H), (50, 50, 50)); side.paste(a, (0, 0)); side.paste(b, (W + 10, 0)); side.paste(comp, (2 * W + 20, 0)); side.save(sys.argv[3])
