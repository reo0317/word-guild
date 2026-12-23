"""遠くの灯台の灯を消した絵を作る。物語では、灯台は最後の夜まで灯らない。

使い方: python3 tools/lamp-off.py
- 灯った元の絵は変えない（6区の灯台の帯の色だけは navy_band で紺にそろえた）：ward-N-lit.webp、post-office-lit.webp、key-visual-lit.webp、lighthouse-lit.webp、gate-6-lit.webp、art/work/open-2.png・open-3.png。
- 書き出し先は ward-N.webp、post-office.webp、key-visual.webp、lighthouse.webp、gate-6.webp、open-2.webp、open-3.webp。最後まで届けた人には -lit の絵を出す（guild/art.mjs）。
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


PANE = {'ward-6-lit': (1051, 187, 1064, 208), 'gate-6-lit': (306, 166, 308, 172)}  # 帯の中の小窓


def navy_band():
    """6区の背景と門の絵の灯台だけ帯が赤い。場面と地図の灯台と同じ紺にする（赤が残っているときだけ書く）。"""
    for name, (x0, y0, x1, y1) in {'ward-6-lit': (1026, 174, 1092, 220), 'gate-6-lit': (299, 162, 319, 177)}.items():
        im = Image.open(ART / f'{name}.webp'); alpha = im.getchannel('A') if im.mode == 'RGBA' else None
        a = np.asarray(im.convert('RGB'), dtype=np.float32) / 255; a = a.copy(); part = a[y0:y1, x0:x1]
        r, g, b = part[..., 0], part[..., 1], part[..., 2]
        ys, xs = np.mgrid[y0:y1, x0:x1]; pane = PANE[name]
        red = np.clip((r - g - .07) / .08, 0, 1) * np.clip((r - b - .1) / .1, 0, 1) * np.clip((.74 - part.mean(-1)) / .08, 0, 1)
        red *= (xs < pane[0]) | (xs > pane[2]) | (ys < pane[1]) | (ys > pane[3])  # 帯の小窓は残す
        if red.mean() < .1: continue
        lum = part.mean(-1); tone = np.clip(lum / np.median(lum[red > .8]), .7, 1.15)
        m = blur(red, .5)[..., None]
        a[y0:y1, x0:x1] = part * (1 - m) + np.array([.15, .28, .46]) * tone[..., None] * m
        save(a, name, alpha)


def map_tower():
    """地図の終点の灯台：灯室と3つの窓をガラスの色にする。"""
    im = Image.open(ART / 'lighthouse-lit.webp').convert('RGBA'); a = np.asarray(im, dtype=np.float32)[..., :3] / 255
    window(a, (208, 76, 296, 116))
    for x0, y0, x1, y1 in [(244, 182, 270, 216), (244, 248, 270, 282), (244, 312, 270, 350)]:  # 窓枠の石は黄みがあるので、濃い黄色だけ
        part = a[y0:y1, x0:x1]
        a[y0:y1, x0:x1] = glass(part, blur(np.clip((part[..., 0] - part[..., 2] - .34) / .1, 0, 1), .5))
    save(a, 'lighthouse', im.getchannel('A'))


def gate_picture():
    """6区の門の上の絵：光の帯を夜空の色に、灯室をガラスの色にする。"""
    im = Image.open(ART / 'gate-6-lit.webp').convert('RGBA'); a = np.asarray(im, dtype=np.float32)[..., :3] / 255
    shape = Image.new('L', im.size)
    ImageDraw.Draw(shape).polygon([(206, 128), (301, 142), (301, 157), (240, 159), (206, 150)], fill=255)
    light = a[..., 0] - a[..., 2]
    m = blur((np.asarray(shape) > 0) & (light > -.17), .7)
    sky = np.median(a[118:140, 262:292].reshape(-1, 3), 0)
    a = a * (1 - m[..., None]) + (sky * (1 + (a.mean(-1, keepdims=True) - blur(a.mean(-1), 2)[..., None]) * .5)) * m[..., None]
    window(a, (299, 139, 318, 157))
    save(a, 'gate-6', im.getchannel('A'))


def main():
    navy_band()
    map_tower()
    gate_picture()
    for name, spot in LAMPS.items():
        lit = ART / 'work' / f'{name}.png' if name.startswith('open') else ART / f'{name}-lit.webp'
        a = load(lit)
        far_lamp(a, spot)
        save(a, name)
    a = beam(load(ART / 'ward-6-lit.webp'))
    window(a, (1036, 96, 1092, 146))
    window(a, (1050, 184, 1066, 212))
    save(a, 'ward-6')


def save(a, name, alpha=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8), 'RGB')
    if alpha: im.putalpha(alpha)
    im.save(ART / f'{name}.webp', 'WEBP', quality=70 if alpha else 86, method=6)


if __name__ == '__main__':
    main()
