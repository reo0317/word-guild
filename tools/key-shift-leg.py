import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, out, S = sys.argv[1], sys.argv[2], float(sys.argv[3])
im = Image.open(src).convert('RGB'); A = np.asarray(im).astype(float); H, W, _ = A.shape
poly = [(165,1340),(286,1340),(288,1358),(280,1392),(262,1414),(260,1442),(246,1462),(232,1482),(220,1502),(216,1540),(212,1580),(206,1612),(184,1636),(120,1652),(75,1660),(46,1660),(50,1630),(60,1600),(68,1560),(80,1530),(95,1510),(123,1475),(133,1452),(143,1425),(150,1398),(162,1368)]
m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=255)
m = m.filter(ImageFilter.GaussianBlur(1.2))
M = np.asarray(m).astype(float) / 255
y0, y1 = 1350, 1650
dx = np.clip((np.arange(H) - y0) / (y1 - y0), 0, 1) * S   # 左へ動かす量（上は0）
# 背景：脚の右の縁を軸に、右の石段を鏡写しにして埋める
B = A.copy()
for y in range(1330, H):
    xs = np.where(M[y] > 0.01)[0]
    if not len(xs): continue
    xr = xs.max()
    for x in xs:
        sx = min(W - 1, x + int(round(dx[y])) + 12)
        B[y, x] = A[y, sx]
base = A * (1 - M[..., None]) + B * M[..., None]
# 脚を左へずらして重ねる
L = np.zeros_like(A); LM = np.zeros((H, W))
for y in range(H):
    d = int(round(dx[y]))
    if d == 0: L[y] = A[y]; LM[y] = M[y]; continue
    L[y, :W - d] = A[y, d:]; LM[y, :W - d] = M[y, d:]
res = base * (1 - LM[..., None]) + L * LM[..., None]
Image.fromarray(res.clip(0, 255).astype(np.uint8)).save(out, quality=92)
