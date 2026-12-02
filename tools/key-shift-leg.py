import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, out, S = sys.argv[1], sys.argv[2], float(sys.argv[3])
ROOT = len(sys.argv) > 4 and sys.argv[4] == 'root'   # root: 付け根側を大きく、足先は動かさない
im = Image.open(src).convert('RGB'); A = np.asarray(im).astype(float); H, W, _ = A.shape
poly = [(160,1322),(304,1322),(304,1360),(286,1392),(262,1414),(260,1442),(246,1462),(232,1482),(220,1502),(216,1540),(212,1580),(206,1612),(184,1636),(120,1652),(75,1660),(46,1660),(50,1630),(60,1600),(68,1560),(80,1530),(95,1510),(123,1475),(133,1452),(143,1425),(150,1398),(162,1368)]
if ROOT:  # スカートの下半分ごと動かす（裾が太ももの付け根にかぶっているため）
    poly = [(88,1282),(456,1282),(448,1292),(420,1316),(406,1348),(366,1374),(332,1392),(298,1404)] + poly[4:-3] + [(150,1398),(120,1394),(104,1376),(92,1340)]
m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon(poly, fill=255)
m = m.filter(ImageFilter.GaussianBlur(1.2))
M = np.asarray(m).astype(float) / 255
y0, y1 = 1350, 1650
t = np.clip((np.arange(H) - y0) / (y1 - y0), 0, 1)
dx = (np.clip((np.arange(H) - 1282) / (1345 - 1282), 0, 1) * (1 - t) if ROOT else t) * S   # 左へ動かす量
# 背景：脚が動いて見えるようになる右の帯だけ、すぐ右の絵を写して埋める
B = A.copy()
for y in range(1270, H):
    xs = np.where(M[y] > 0.01)[0]
    if not len(xs): continue
    xr = xs.max()
    for x in xs:
        d = int(round(dx[y])) + 3
        if x < xr - d - 2: continue   # ずらした脚で隠れる所は埋めなくてよい
        sx = min(W - 1, xr + 2 + max(0, x - (xr - d)))   # 脚の外のすぐ右から写す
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
