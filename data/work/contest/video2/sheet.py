import json,sys
from PIL import Image, ImageDraw
d=json.load(open(f'clips/{sys.argv[1]}/frames.json')); f=d['frames']; t0=f[0]['t']
step=float(sys.argv[2]) if len(sys.argv)>2 else 3
picks=[]; nxt=0
for fr in f:
    if fr['t']-t0>=nxt: picks.append(fr); nxt+=step
W,H=195,422; cols=10
s=Image.new('RGB',(W*cols,H*((len(picks)+cols-1)//cols)),'white')
for i,fr in enumerate(picks):
    im=Image.open(fr['file']).resize((W,H)); ImageDraw.Draw(im).text((4,4),f"{fr['t']-t0:.0f}s",fill='red')
    s.paste(im,((i%cols)*W,(i//cols)*H))
s.save(f'clips/{sys.argv[1]}-sheet.jpg',quality=70)
