"""紙芝居の人物の切り抜きに残った、緑背景のにじみを抜く。

使い方: python3 tools/kami-despill.py
parts/cut/ の人物をその場で直す。kami-cut.py で切り抜いた直後に1回だけかける（かけるたびに輪郭が少しずつ変わる）。
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

CUT = Path(__file__).resolve().parent.parent / 'products/word-guild/art/work/kami/parts/cut'
GAPS = {'puppet-riku-2': [(194, 156, 222, 178, 90), (193, 180, 200, 192, 52)]}  # 体と持ち物のすき間（x0, y0, x1, y1, この明るさより上を消す）


def grow(mask, size):
    return np.asarray(Image.fromarray((mask * 255).astype(np.uint8), 'L').filter(ImageFilter.MaxFilter(size))) > 0


def despill(name, image):
    a = np.asarray(image.convert('RGBA')).astype(np.float32).copy()
    r, g, b, alpha = (a[..., i] for i in range(4))
    top, lum = np.maximum(r, b), (r + g + b) / 3
    if name.startswith('puppet-'):  # 影絵は黒と生成りだけ。明るい緑は背景の残り
        core = (alpha > 0) & (g > top + 22) & (lum > 90)
        if core.sum() > 12:
            alpha[grow(core, 7) & (g > top + 3) & (lum > 70)] = 0
        for x0, y0, x1, y1, limit in GAPS.get(name, []):
            alpha[y0:y1, x0:x1][lum[y0:y1, x0:x1] > limit] = 0
        g[:] = np.minimum(g, top + 3)
    else:  # 色つきは、服の緑を残して輪郭だけ直す
        edge = grow(alpha < 40, 5)
        g[edge] = np.minimum(g[edge], np.maximum(top[edge], (r[edge] + b[edge]) / 2 + 4) + 4)
        dark = grow(alpha < 40, 9) & (lum < 88)
        g[dark] = np.minimum(g[dark], (r[dark] + b[dark]) / 2 + 7)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')


def main():
    for path in sorted(CUT.glob('*puppet-*.png')):
        image = Image.open(path).convert('RGBA')
        out = despill(path.stem, image)
        if out.tobytes() != image.tobytes():
            out.save(path)


if __name__ == '__main__':
    main()
