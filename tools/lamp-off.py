"""遠くの灯台の灯を消した絵を作る。物語では、灯台は最後の夜まで灯らない。

使い方: python3 tools/lamp-off.py
- 灯った元の絵（ward-N-lit.webp、post-office-lit.webp、key-visual-lit.webp、art/work/open-2.png・open-3.png）は変えない。
- 書き出し先は ward-N.webp、post-office.webp、key-visual.webp、open-2.webp、open-3.webp。最後まで届けた人には -lit の絵を出す（guild/art.mjs）。
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = Path(__file__).resolve().parent.parent / 'products' / 'word-guild' / 'art'
# 灯室の中心と、窓の半分の幅・高さ（元の絵の座標）
LAMPS = {
    'key-visual': (358, 746, 14, 10), 'open-2': (413, 858, 14, 11), 'open-3': (248, 767, 13, 11),
    'post-office': (323, 281, 9, 8), 'ward-1': (369, 227, 9, 7), 'ward-2': (740, 217, 9, 7),
    'ward-3': (356, 285, 10, 8), 'ward-4': (288, 336, 9, 7), 'ward-5': (204, 316, 8, 7),
}


def load(path):
    return np.asarray(Image.open(path).convert('RGB'), dtype=np.float32) / 255


def blur(m, r):
    im = Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(r))
    return np.asarray(im, dtype=np.float32) / 255


def glass(a, m):
    """黄色い窓を、灯の消えたガラスの色にする。"""
    lum = a.mean(-1, keepdims=True)
    return a * (1 - m[..., None]) + np.array([.36, .45, .56]) * (.62 + lum * .4) * m[..., None]


def yellow(a):
    """灯の黄色（屋根や壁の朱とクリーム色は入れない）。"""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    ratio = (g - b) / np.maximum(r - b, 1e-3)
    return np.clip((r - b - .1) / .18, 0, 1) * np.clip((ratio - .36) / .12, 0, 1)


def far_lamp(a, spot):
    """遠くの灯台：窓をガラスの色にし、まわりのにじみと塔の小窓の黄色を抜く。"""
    cx, cy, hw, hh = spot
    ys, xs = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32)
    near = np.clip(1.25 - np.hypot(xs - cx, ys - cy) / (hw * 4.4), 0, 1)
    tower = blur(((abs(xs - cx) < hw * 1.3) & (ys > cy) & (ys < cy + hh * 6)).astype(np.float32), 1)
    r, g, b = (a[..., i].copy() for i in range(3))
    lum = a.mean(-1)
    tint = np.stack([lum * .955, lum * 1.0, lum * 1.045], -1)  # 霧の空の色味
    # 窓：黄色い所を囲い、まん中の白い光まで埋める
    lamp = (yellow(a) > .3) & (abs(xs - cx) <= hw) & (abs(ys - cy) <= hh)
    im = Image.fromarray((lamp * 255).astype(np.uint8), 'L').filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7))
    room = blur(np.asarray(im, dtype=np.float32) / 255, .6)
    halo = np.clip((r - b + .08) / .1, 0, 1) * np.maximum(near, tower * .9)
    a[:] = a * (1 - halo[..., None]) + tint * halo[..., None]
    a[:] = glass(a, room)


def window(a, box):
    x0, y0, x1, y1 = box
    part = a[y0:y1, x0:x1]
    a[y0:y1, x0:x1] = glass(part, blur(np.clip(yellow(part) * 1.4, 0, 1), .6))


def beam(a):
    """岬の絵の光の帯を、まわりの夜空と雲で埋める。"""
    h, w = a.shape[:2]
    shape = Image.new('L', (w, h))
    ImageDraw.Draw(shape).polygon([(628, 62), (800, 84), (1038, 112), (1038, 129), (800, 153), (690, 158), (628, 128)], fill=255)
    m = blur(np.asarray(shape, dtype=np.float32) / 255, 1.2)
    # 空の質感は、すぐ上の夜空から敷きつめる（左右に折り返して継ぎ目を消す）
    src = a[48:78, 806:986]
    row = np.concatenate([src, src[:, ::-1]], 1)
    tile = np.concatenate([row, row[::-1]], 0)
    ys, xs = np.mgrid[0:h, 0:w]
    sky = tile[(ys + (xs // 7) % 3) % tile.shape[0], xs % tile.shape[1]]
    # 左にある雲は残し、夜空と光の粒だけを置きかえる
    cloud = blur((a.min(-1) > .43).astype(np.float32), 1.0) * (xs < 740)
    m = m * (1 - np.clip(cloud * 1.6, 0, 1))
    a[:] = a * (1 - m[..., None]) + sky * m[..., None]
    return a


def main():
    for name, spot in LAMPS.items():
        lit = ART / 'work' / f'{name}.png' if name.startswith('open') else ART / f'{name}-lit.webp'
        a = load(lit)
        far_lamp(a, spot)
        save(a, name)
    a = beam(load(ART / 'ward-6-lit.webp'))
    window(a, (1036, 96, 1092, 146))
    window(a, (1046, 184, 1070, 212))
    save(a, 'ward-6')


def save(a, name):
    Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8), 'RGB').save(ART / f'{name}.webp', 'WEBP', quality=86, method=6)


if __name__ == '__main__':
    main()
