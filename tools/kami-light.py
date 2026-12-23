"""色つき場面の光と霧。絵コンテの「光」の欄を、背景と仕上げの絵に反映する。

kami-compose.py から使う。background() で背景を整え、finish() で人物を置いたあとの光をかける。
灯台は物語の終わりまで灯らないので、背景に描かれた黄色い灯は消しておく（LIT の背景だけ残す）。
"""
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1536, 1024
LIT = {'灯'}  # 灯台がともっている光
# 灯台の灯と、岬の家の窓。ここの黄色を、消えた硝子の色にする
UNLIT = {
    'cbg-cape': [(1130, 70, 1370, 560)],
    'cbg-street': [(790, 200, 830, 290)],
    'cbg-square': [(375, 300, 420, 385)],
    'cbg-warehouse': [(800, 350, 850, 410)],
    'cbg-books': [(215, 285, 255, 335)],
    'cbg-lighthouse': [(0, 20, 390, 480)],
    'cbg-town': [(770, 306, 812, 360)],
}
PANES = {'cbg-town': [(784, 329, 796, 337), (787, 342, 791, 346)]}  # 白く光る芯まで暗くする、小さな灯台の硝子
# 文字の消えた本と帳簿の棚（棚板をよけた多角形）
BOOKS = [
    [(760, 290), (910, 290), (910, 366), (760, 367)], [(936, 270), (1101, 262), (1101, 354), (936, 358)],
    [(1128, 250), (1306, 246), (1306, 342), (1128, 348)], [(760, 385), (910, 380), (910, 446), (760, 448)],
    [(936, 372), (1101, 375), (1101, 443), (936, 444)], [(1128, 366), (1306, 356), (1306, 436), (1128, 440)],
    [(758, 468), (910, 466), (910, 546), (758, 547)], [(936, 462), (1101, 480), (1101, 547), (936, 548)],
    [(1128, 462), (1306, 465), (1306, 549), (1128, 549)],
    [(1430, 205), (1536, 165), (1536, 266), (1430, 294)], [(1430, 325), (1536, 288), (1536, 396), (1430, 415)],
    [(1430, 430), (1536, 420), (1536, 525), (1430, 522)], [(1430, 556), (1536, 556), (1536, 640), (1430, 620)],
]
RECORDS = [
    [(0, 105), (38, 118), (38, 246), (0, 242)], [(0, 300), (38, 305), (38, 454), (0, 455)],
    [(0, 505), (43, 508), (43, 642), (0, 648)], [(0, 690), (32, 690), (32, 728), (0, 730)],
    [(83, 120), (262, 190), (262, 304), (83, 262)],
    [(78, 312), (131, 314), (131, 454), (78, 454)], [(163, 318), (262, 335), (262, 459), (163, 456)],
    [(162, 485), (262, 485), (262, 606), (162, 616)],
    [(90, 663), (262, 653), (262, 754), (170, 780), (152, 748), (90, 726)],
    [(290, 240), (396, 248), (396, 345), (290, 320)], [(290, 375), (396, 378), (396, 463), (290, 466)],
    [(290, 490), (392, 486), (392, 576), (290, 592)], [(292, 638), (392, 602), (392, 695), (292, 728)],
]


def arr(im):
    return np.asarray(im.convert('RGB'), dtype=np.float32) / 255


def pic(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')


def blur(m, r):
    im = Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8), 'L')
    k = max(1, int(r // 12))  # 大きなぼかしは縮めてから
    if k > 1:
        im = im.resize((W // k, H // k), Image.BILINEAR).filter(ImageFilter.GaussianBlur(r / k)).resize((W, H), Image.BICUBIC)
    else:
        im = im.filter(ImageFilter.GaussianBlur(r))
    return np.asarray(im, dtype=np.float32) / 255


def smooth(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def yellow(a):
    """ともった灯の黄色（0〜1）。"""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    top = a.max(-1)
    sat = (top - a.min(-1)) / np.maximum(top, 1e-3)
    ratio = (g - b) / np.maximum(r - b, 1e-3)
    return smooth(sat, .28, .45) * smooth(top, .55, .75) * smooth(ratio, .36, .5) * (r >= g)


def lamps_off(a, base):
    for x0, y0, x1, y1 in UNLIT.get(base, []):
        part = a[y0:y1, x0:x1]
        m = yellow(part)[..., None]
        if base == 'cbg-lighthouse':
            m = m * .8
        lum = part.mean(-1, keepdims=True)
        glass = np.array([.36, .45, .56]) * (.35 + lum * 1.0)
        a[y0:y1, x0:x1] = part * (1 - m) + glass * m
    for x0, y0, x1, y1 in PANES.get(base, []):
        a[y0:y1, x0:x1] = np.minimum(a[y0:y1, x0:x1], np.array([.34, .42, .52]))
    return a


def blank_books(a, shapes):
    mask = Image.new('L', (W, H))
    d = ImageDraw.Draw(mask)
    for s in shapes:
        d.polygon(s, fill=255)
    area = np.asarray(mask, dtype=np.float32) / 255
    lum = a.mean(-1)
    not_ink = smooth(a.max(-1), .3, .5) * area
    detail = np.clip(lum / np.maximum(blur(lum, 5), .05), .84, 1.06)
    cream = np.array([.965, .93, .86]) * detail[..., None]
    m = not_ink[..., None]
    return a * (1 - m) + cream * m


def haze(seed):
    """横に流れる霧のむら。"""
    rnd = random.Random(seed)
    small = Image.new('L', (24, 12))
    small.putdata([rnd.randrange(90, 256) for _ in range(24 * 12)])
    n = np.asarray(small.resize((W, H), Image.BICUBIC), dtype=np.float32) / 255
    fine = Image.new('L', (60, 40))
    fine.putdata([rnd.randrange(120, 256) for _ in range(2400)])
    return np.clip(n * .75 + np.asarray(fine.resize((W, H), Image.BICUBIC), dtype=np.float32) / 255 * .3, 0, 1)


FOG = {  # 上、地平、手前の濃さ、色、人物にかかる霧
    '霧': (.30, .58, .10, (.80, .84, .86), .05),
    '夕霧': (.24, .60, .12, (.70, .66, .72), .05),
    '夜霧': (.30, .66, .22, (.62, .68, .80), .06),
    '濃霧': (.62, .84, .34, (.82, .85, .87), .14),
}


def fog(a, name, seed, inside):
    top, mid, low, color, _ = FOG[name]
    y = np.linspace(0, 1, H)[:, None]
    up = np.where(y < .46, top + (mid - top) * smooth(y, 0, .46), mid + (low - mid) * smooth(y, .46, .84))
    m = (up * (.55 + .5 * haze(seed)))[..., None] * (.55 if inside else 1)
    grey = a.mean(-1, keepdims=True)
    a = a * .86 + grey * .14
    return a * (1 - m) + np.array(color) * m


# 夜に暗くする窓と、その手前にある明かり
WINDOWS = {
    'cbg-records': ([(575, 0, 1020, 505), (1255, 125, 1470, 245)], [(690, 0, 860, 128), (885, 405, 985, 505)]),
    'cbg-warehouse': ([(655, 200, 1160, 545)], []),
    'cbg-hall': ([(0, 60, 120, 440), (355, 100, 580, 390), (612, 55, 955, 375), (962, 100, 1135, 390)], [(230, 320, 352, 520)]),
    'cbg-lighthouse': ([(462, 172, 905, 470), (1375, 55, 1470, 232)], [(560, 380, 630, 505)]),
    'cbg-office': ([(85, 80, 470, 480)], [(465, 320, 600, 520), (0, 390, 110, 560)]),
}
# 灯のにじみを出してよい場所（床や壁の生成り色まで光らせない）
LAMPS = {
    'cbg-office': [(700, 40, 880, 195), (1350, 320, 1530, 560)], 'cbg-hall': [(235, 330, 345, 520)],
    'cbg-hotel-hall': [(620, 20, 1160, 400)], 'cbg-records': [(680, 0, 870, 130), (880, 400, 985, 500)],
    'cbg-lighthouse': [(565, 380, 625, 500)], 'cbg-dock': [(1020, 215, 1100, 310)],
    'cbg-square': [(440, 360, 515, 510), (850, 470, 930, 570)], 'cbg-hill': [(1450, 100, 1536, 270), (70, 220, 160, 310)],
    'cbg-street': [(620, 230, 700, 340), (40, 370, 120, 480), (560, 540, 960, 900)], 'cbg-cape': [(1130, 70, 1370, 560)],
    'cbg-hotel-front': [(710, 560, 1130, 780)],
}


def dark_windows(a, base):
    panes, front = WINDOWS.get(base, ([], []))
    mask = Image.new('L', (W, H))
    d = ImageDraw.Draw(mask)
    for box in panes:
        d.rectangle(box, fill=255)
    for box in front:
        d.rectangle(box, fill=0)
    m = np.asarray(mask.filter(ImageFilter.GaussianBlur(5)), dtype=np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    curtain = smooth(r - b, .30, .42) * smooth(r - g, .2, .34)  # 赤いカーテンは残す
    m = (m * (1 - curtain))[..., None]
    return a * (1 - m) + a * np.array([.42, .47, .66]) * m


INSIDE = {'cbg-office', 'cbg-bakery', 'cbg-books', 'cbg-warehouse', 'cbg-town', 'cbg-records', 'cbg-hall', 'cbg-hotel',
          'cbg-hotel-hall', 'cbg-lighthouse'}


def background(name, tone, seed):
    """背景を開き、灯台の灯を消し、棚を白くし、霧をかける。"""
    from pathlib import Path
    parts = Path(__file__).resolve().parent.parent / 'products/word-guild/art/work/kami/parts'
    base, _, change = name.partition('--')
    file = parts / f'{name}.png'
    a = arr(Image.open(file if file.exists() else parts / f'{base}.png').resize((W, H))).copy()
    made = change in ('lamp-lit', 'night-dark', 'dawn-clear')
    if not made and tone not in LIT and not (base == 'cbg-lighthouse' and tone == '夜明け'):
        a = lamps_off(a, base)
    if change == 'blank-shelves':
        a = blank_books(a, BOOKS)
    if base == 'cbg-records':
        a = blank_books(a, RECORDS)
    if tone in ('夜', '暗') or (tone == '火' and base == 'cbg-lighthouse'):
        a = dark_windows(a, base)
    if base == 'bg-storm':  # 下の客席の黒い帯を切り落とす
        a = arr(pic(a).crop((186, 0, 1536, 900)).resize((W, H), Image.LANCZOS))
    if tone in FOG:
        a = fog(a, tone, seed, base in INSIDE)
    return pic(a)


# 夜と夕方の明かり：(x, y, 広がり, 強さ, 色)
WARM, MOON = (1.0, .80, .52), (.62, .74, 1.0)
NIGHT_LIGHTS = {
    'cbg-office': [(1440, 400, 520, 1.0, WARM), (260, 330, 420, .35, MOON)],
    'cbg-records': [(900, 480, 560, .95, WARM), (870, 40, 380, .45, WARM)],
    'cbg-warehouse': [(520, 420, 330, 1.05, WARM), (900, 420, 420, .35, MOON)],
    'cbg-hall': [(280, 350, 520, .9, WARM), (1250, 300, 380, .4, MOON)],
    'cbg-hotel-hall': [(1050, 130, 420, .9, WARM), (820, 250, 360, .8, WARM), (300, 380, 320, .3, MOON)],
    'cbg-hotel-front': [(1240, 200, 330, 1.0, (.9, .96, 1.0)), (800, 640, 420, .75, WARM)],
    'cbg-square': [(470, 480, 420, .9, WARM), (820, 520, 300, .3, WARM)],
    'cbg-cape': [(330, 520, 360, .5, WARM), (700, 0, 900, .3, MOON)],
    'cbg-dock': [(700, 100, 900, .3, MOON), (1060, 262, 210, .7, WARM)],
    'cbg-hill': [(1490, 180, 420, .8, WARM), (120, 300, 360, .7, WARM)],
    'cbg-street': [(660, 330, 420, .9, WARM), (80, 420, 260, .6, WARM)],
}
DARK_LIGHTS = {'cbg-lighthouse': [(690, 640, 470, .95, WARM), (1420, 120, 420, .3, MOON), (300, 200, 420, .2, MOON)]}


def shine(a, ambient, lights, extra=None):
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    field = np.ones((H, W, 3), dtype=np.float32) * np.array(ambient, dtype=np.float32)
    for lx, ly, r, k, color in lights:
        f = np.exp(-(((x - lx) ** 2 + ((y - ly) * 1.12) ** 2) / (r * r))) * k
        field += f[..., None] * np.array(color, dtype=np.float32)
    if extra is not None:
        field += extra
    out = a * np.minimum(field, 1.12)
    return out


def bloom(a, src, base, k=.55):
    """ともった灯のまわりを、にじませる。"""
    m = np.zeros((H, W), dtype=np.float32)
    for x0, y0, x1, y1 in LAMPS.get(base, []):
        part = src[y0:y1, x0:x1]
        m[y0:y1, x0:x1] = yellow(part) * smooth(part.max(-1), .8, .95)
    g = blur(m, 10) * .8 + blur(m, 46) * 1.5
    return 1 - (1 - np.clip(a, 0, 1)) * (1 - np.clip(g, 0, .85)[..., None] * k * np.array([1, .78, .42]))


def flame(im, x, y, h):
    """切り絵ふうの火。(x, y) は火の足もと。"""
    d = ImageDraw.Draw(im)

    def tongue(cx, w, hh, lean, fill, edge=0):
        pts = []
        for i in range(33):
            t = i / 32
            side = math.sin(math.pi * min(1, t * 1.05)) ** .8 * (1 - t) ** .35
            pts.append((cx - w * side + lean * t * t, y - hh * t))
        for i in range(32, -1, -1):
            t = i / 32
            side = math.sin(math.pi * min(1, t * 1.05)) ** .8 * (1 - t) ** .35
            pts.append((cx + w * side + lean * t * t, y - hh * t))
        d.polygon(pts, fill=fill)
        if edge:
            d.line(pts + pts[:1], fill=(31, 42, 68), width=edge, joint='curve')

    e = max(2, round(h * .022))
    for lx, ang in ((-.32, -.10), (.02, .08), (.3, -.05)):  # 割った机の板
        cx, L, t = x + lx * h, h * .36, h * .06
        d.polygon([(cx - L, y + t - ang * h * .6), (cx + L, y - t + ang * h * .6), (cx + L, y + t + ang * h * .6),
                   (cx - L, y + t * 2.6 - ang * h * .6)], fill=(112, 62, 40), outline=(31, 42, 68), width=e)
    tongue(x - h * .26, h * .2, h * .62, -h * .1, (200, 70, 47), e)
    tongue(x + h * .27, h * .2, h * .56, h * .12, (200, 70, 47), e)
    tongue(x, h * .34, h, h * .05, (226, 98, 48), e)
    tongue(x + h * .01, h * .22, h * .68, h * .03, (244, 160, 62))
    tongue(x, h * .12, h * .4, 0, (255, 224, 140))
    return im


# 最後の夜に、灯台へ灯を返す船と町の窓
TOWN = [(1060, 470), (1085, 440), (1410, 330), (1440, 352), (1475, 300), (1502, 336), (1432, 420), (1480, 430), (1516, 408),
        (1030, 380), (986, 342), (118, 395), (190, 388), (62, 420)]


def ray(points, soft):
    im = Image.new('L', (W, H))
    ImageDraw.Draw(im).polygon(points, fill=255)
    return blur(np.asarray(im, dtype=np.float32) / 255, soft)


def glow(a, x0, y0, r, k, color=(1, .80, .42)):
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    g = np.exp(-(((x - x0) ** 2 + (y - y0) ** 2) / (r * r))) * k
    return 1 - (1 - np.clip(a, 0, 1)) * (1 - g[..., None] * np.array(color))


def finish(im, name, tone):
    """人物まで置いた絵に、時刻の光をかける。"""
    base, _, change = name.partition('--')
    a = arr(im)
    src = a.copy()
    if tone in ('', '昼', None):
        return im
    if tone in FOG:
        k, color = FOG[tone][4], np.array(FOG[tone][3])
        a = a * (1 - k) + color * k
        if tone == '夕霧':
            a = a * np.array([.80, .74, .84])
            if change == 'one-streetlamp-lit':  # 坂の上の一本だけ、霧ににじんでともる
                a = glow(a, 1496, 186, 46, .95)
                a = glow(a, 1490, 200, 230, .62)
        if tone == '夜霧':
            a = bloom(shine(a, (.36, .42, .64), NIGHT_LIGHTS.get(base, []) if base != 'cbg-cape' else [(700, 0, 900, .35, MOON)]), src, base, .5)
        return pic(a)
    if tone == '夕':
        y = np.linspace(0, 1, H)[:, None, None]
        a = a * (np.array([1.0, .80, .72]) * (1 - y) + np.array([.90, .76, .76]) * y)
        if change.startswith('streetlamps') or change.startswith('ceramic'):
            a = bloom(a * .9, src, base, .7)
        return pic(a)
    if tone == '夜明け':
        a = a * np.array([1.03, .90, .80]) + np.array([.03, .012, 0])
        return pic(a)
    if tone == '暗':
        return pic(bloom(shine(a, (.30, .35, .52), DARK_LIGHTS.get(base, [])), src, base, .35))
    if tone == '夜':
        lamps = NIGHT_LIGHTS.get(base, [])
        if base == 'cbg-dock' and change != 'quay-lamp-lit':
            lamps = lamps[:1]
        a = bloom(shine(a, (.29, .34, .56), lamps), src, base, .6)
        if base == 'cbg-warehouse':  # 棚の上で、ひとりでにともったライト
            a = glow(glow(a, 520, 356, 34, 1, (1, .95, .78)), 520, 356, 170, .75)
        return pic(a)
    if tone == '夜光':  # 倉庫から岬へのびる光の筋
        a = shine(a, (.30, .35, .57), [(700, 100, 900, .25, MOON)])
        beam = ray([(1536, 760), (1536, 900), (690, 330), (760, 250)], 9)[..., None]
        spot = np.exp(-(((np.mgrid[0:H, 0:W][1] - 730) / 190.) ** 2 + ((np.mgrid[0:H, 0:W][0] - 300) / 90.) ** 2))[..., None]
        a = a + src * spot * np.array([.8, .7, .5])
        return pic(1 - (1 - np.clip(a, 0, 1)) * (1 - beam * .55 * np.array([1, .86, .55])))
    if tone == '火':
        if base == 'bg-storm':
            a = a * np.array([.30, .36, .62])
            im = pic(a)
            fx, fy = 1325, 455
            im = flame(im, fx, fy, 62)
            a = arr(im)
            y, x = np.mgrid[0:H, 0:W].astype(np.float32)
            dist = np.hypot(x - fx, (y - fy + 24) * 1.05)
            g = np.exp(-(dist / 120) ** 2) * .75 + np.exp(-(dist / 330) ** 2) * .28
            for r in (150, 240, 330):  # 三度のまたたき
                g += np.exp(-((dist - r) / 7) ** 2) * .34 * (y < 535)
            return pic(1 - (1 - np.clip(a, 0, 1)) * (1 - np.clip(g, 0, .9)[..., None] * np.array([1, .62, .28])))
        a = np.clip(a * 1.9, 0, 1)
        a = shine(a, (.38, .42, .60), [(1000, 760, 460, 1.0, (1.0, .56, .24))])
        y, x = np.mgrid[0:H, 0:W].astype(np.float32)
        g = np.exp(-(((x - 1010) / 330) ** 2 + ((y - 800) / 270) ** 2)) * .42
        im = pic(1 - (1 - np.clip(a, 0, 1)) * (1 - g[..., None] * np.array([1, .6, .26])))
        paper = np.asarray(Image.effect_noise((W, H), 26).filter(ImageFilter.GaussianBlur(.7)), dtype=np.float32) / 255 - .5
        lit = arr(flame(im.copy(), 1010, 912, 300))
        drawn = (np.abs(lit - arr(im)).max(-1) > .01)[..., None]
        return pic(lit + drawn * paper[..., None] * .22)
    if tone == '灯':
        a = shine(a, (.25, .30, .54), [(1250, 190, 430, .95, (1, .84, .55)), (560, 0, 700, .14, MOON)])
        a = bloom(a, src, base, .9)
        for x, y in TOWN:
            a = glow(a, x, y, 9, 1, (1, .86, .5))
            a = glow(a, x, y, 40, .5)
        left = ray([(1165, 172), (1165, 208), (0, 250), (0, 60)], 7)
        right = ray([(1335, 172), (1335, 208), (1536, 232), (1536, 140)], 7)
        x = np.mgrid[0:H, 0:W][1].astype(np.float32)
        beam = (np.maximum(left, right) * (.42 + .58 * np.exp(-((x - 1250) / 620) ** 2)))[..., None]
        return pic(1 - (1 - np.clip(a, 0, 1)) * (1 - beam * .78 * np.array([1, .84, .46])))
    raise ValueError(tone)


STICKER = {'cicons-06-2', 'cicons-10-3', 'cicons-54-3', 'cicons-54-4'}  # 白い縁が残っている切り抜き
PROP_UNLIT = {'cicons-44-4': (.76, .04, .94, .24), 'cicons-45-3': (.54, .16, .70, .34)}  # 灯っていないはずの灯台
KEEP = {  # 絵の下に敷かれた雲形の台を切り落とす
    'cicons-06-2': [(0, 0), (348, 0), (348, 400), (0, 400)],
    'cicons-26-3': [(0, 60), (225, 12), (282, 62), (370, 0), (415, 0), (415, 30), (322, 172), (338, 202), (351, 236), (386, 273),
                    (384, 281), (320, 297), (126, 331), (104, 292), (93, 268), (51, 271), (24, 240), (0, 210)],
}
MEMORY = {  # 回想の絵：吹き出しの形を捨て、中の絵だけを楕円に切り出す（中心と半径、幅・高さに対する割合）
    'cicons-24-3': (.51, .45, .44, .40), 'cicons-42-2': (.49, .44, .43, .40), 'cicons-42-3': (.52, .45, .42, .40),
    'cicons-39-3': (.475, .47, .46, .42), 'cicons-39-4': (.50, .45, .42, .40),
}


def clean(name, prop):
    """切り抜きの縁の汚れ（白い縁、緑のにじみ、離れた切れ端）を取る。"""
    rgb = np.asarray(prop.convert('RGB'), dtype=np.float32) / 255
    alpha = np.asarray(prop.getchannel('A'), dtype=np.float32) / 255
    if name in KEEP:
        cut = Image.new('L', prop.size)
        ImageDraw.Draw(cut).polygon(KEEP[name], fill=255)
        alpha = alpha * np.asarray(cut.filter(ImageFilter.GaussianBlur(.8)), dtype=np.float32) / 255
    if name in STICKER:
        solid = alpha > .5
        white = rgb.min(-1) > .80
        for _ in range(18):
            im = Image.fromarray((solid * 255).astype(np.uint8), 'L').filter(ImageFilter.MinFilter(3))
            edge = solid & (np.asarray(im) < 128)
            solid = solid & ~(edge & white)
        im = Image.fromarray((solid * 255).astype(np.uint8), 'L')
        solid = np.asarray(im.filter(ImageFilter.MinFilter(17)).filter(ImageFilter.MaxFilter(15))) > 128  # 小さな残りかすを落とす
        seen = solid.copy()  # 真ん中とつながっている所だけ残す
        core = np.zeros_like(solid)
        core[core.shape[0] // 2, core.shape[1] // 2] = True
        while True:
            grown = (np.asarray(Image.fromarray((core * 255).astype(np.uint8), 'L').filter(ImageFilter.MaxFilter(5))) > 128) & seen
            if (grown == core).all():
                break
            core = grown
        alpha = np.asarray(Image.fromarray((core * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(1)), dtype=np.float32) / 255
    if name == 'cicons-25-3':
        green = smooth(rgb[..., 1] - rgb[..., 0], -.02, .06)[..., None]
        top = rgb.max(-1, keepdims=True)
        rgb = rgb * (1 - green) + top * np.array([1, .80, .42]) * green
    if name in PROP_UNLIT:
        h, w = alpha.shape
        x0, y0, x1, y1 = PROP_UNLIT[name]
        box = np.s_[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]
        warm = smooth(rgb[box][..., 0] - rgb[box][..., 2], .06, .18)[..., None]
        rgb = rgb.copy()
        rgb[box] = rgb[box] * (1 - warm) + np.array([.34, .42, .52]) * warm
    h, w = alpha.shape
    fade, d = np.ones((h, w), dtype=np.float32), 34
    for side, along in ((alpha[:, 0:3], 'l'), (alpha[:, -3:], 'r'), (alpha[0:3], 't'), (alpha[-3:], 'b')):
        if (side > .5).mean() > .14:  # 紙の端で切れている絵は、端をぼかして背景になじませる
            ramp = smooth(np.arange(w if along in 'lr' else h, dtype=np.float32), 0, d)
            fade *= {'l': ramp[None, :], 'r': ramp[None, ::-1], 't': ramp[:, None], 'b': ramp[::-1, None]}[along]
    a = Image.fromarray((np.clip(alpha * fade, 0, 1) * 255).astype(np.uint8), 'L')
    return Image.merge('RGBA', (*pic(rgb).split(), a))


def closeup(name, tone, seed, prop_name, prop):
    """大写しの札：ぼかした背景に、小物の絵を大きく置く。回想は楕円に切り出してぼかす。"""
    im = finish(background(name, tone, seed), name, tone).filter(ImageFilter.GaussianBlur(11))
    a = arr(im)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    v = np.clip(1 - (((x - W / 2) / (W * .72)) ** 2 + ((y - H / 2) / (H * .78)) ** 2), 0, 1)
    a = a * (.42 + .34 * v)[..., None]
    canvas = pic(a).convert('RGBA')
    memory = MEMORY.get(prop_name)
    if memory:
        cx, cy, rx, ry = (memory[0] * prop.width, memory[1] * prop.height, memory[2] * prop.width, memory[3] * prop.height)
        p = prop.crop((round(cx - rx), round(cy - ry), round(cx + rx), round(cy + ry))).convert('RGB')
        k = min(1240 / p.width, 960 / p.height)
        p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.2, 90, 2))
        yy, xx = np.mgrid[0:p.height, 0:p.width].astype(np.float32)
        r = np.hypot((xx / p.width - .5) * 2, (yy / p.height - .5) * 2)
        mask = Image.fromarray(((1 - smooth(r, .80, .995)) * 255).astype(np.uint8), 'L')
        canvas.paste(p, ((W - p.width) // 2, (H - p.height) // 2), mask)
        return canvas.convert('RGB')
    prop = clean(prop_name, prop)
    k = min(980 / prop.width, 880 / prop.height)
    p = prop.resize((round(prop.width * k), round(prop.height * k)), Image.LANCZOS)
    rgb = p.convert('RGB').filter(ImageFilter.UnsharpMask(2.2, 90, 2))
    p = Image.merge('RGBA', (*rgb.split(), p.getchannel('A')))
    at = ((W - p.width) // 2, (H - p.height) // 2)
    shadow = Image.new('RGBA', (W, H))
    shadow.paste((10, 14, 30, 190), (at[0] + 8, at[1] + 20), p.getchannel('A'))
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(20)))
    canvas.alpha_composite(p, at)
    return canvas.convert('RGB')
