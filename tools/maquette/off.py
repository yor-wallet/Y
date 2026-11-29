import sys
from PIL import Image, ImageChops
a=Image.open(sys.argv[1]).convert('RGB'); b=Image.open(sys.argv[2]).convert('RGB')
box=tuple(int(v) for v in sys.argv[3].split(','))
res=[]
for dx in range(-3,4):
  for dy in range(-3,4):
    bb=b.crop((box[0]+dx,box[1]+dy,box[2]+dx,box[3]+dy)); d=ImageChops.difference(a.crop(box),bb).convert('L'); res.append((sum(d.get_flattened_data() if hasattr(d,'get_flattened_data') else d.getdata()),dx,dy))
res.sort(); print(sys.argv[3], res[:3])
