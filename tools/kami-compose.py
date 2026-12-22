"""影絵の紙芝居カードを、背景・人物・吹き出しの部品から組み立てる。

使い方: python3 tools/kami-compose.py letter-01
入力: data/work/kamishibai/<名前>-layout.json と products/word-guild/art/work/kami/parts/
出力: products/word-guild/art/work/kami/<名前>/NN.png（1536x1024）と art/kami/<名前>/NN.webp（1200x800）
同じ背景・同じ人物の絵を使い回すので、カードごとに背景や顔が変わらない。
色つきの場面は、絵コンテの光（夜・霧など）と大写しの札を tools/kami-light.py で仕上げる。
"""
import importlib.util
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PARTS = ROOT / 'products' / 'word-guild' / 'art' / 'work' / 'kami' / 'parts'
GROUND = 900


spec = importlib.util.spec_from_file_location('kami_light', Path(__file__).with_name('kami-light.py'))
light = importlib.util.module_from_spec(spec)
spec.loader.exec_module(light)


def part(name):
    return Image.open(PARTS / 'cut' / f'{name}.png').convert('RGBA')


def sheet_height(name):
    """同じシートの人物の高さの中央値（＝立ち姿の高さ）。ポーズが違っても同じ縮尺で描くための基準。"""
    sheet = name.rsplit('-', 1)[0]
    heights = sorted(Image.open(f).height for f in (PARTS / 'cut').glob(f'{sheet}-*.png')
                     if f.stem.rsplit('-', 1)[0] == sheet)  # dockworker と dockworker-2 を混ぜない
    return heights[len(heights) // 2]


def save(rgb, work, out, n):
    rgb.save(work / f'{n:02d}.png')
    rgb.resize((1200, 800), Image.LANCZOS).save(out / f'{n:02d}.webp', quality=80, method=6)
    print(out / f'{n:02d}.webp')


def main(name):
    layout = json.loads((ROOT / 'data' / 'work' / 'kamishibai' / f'{name}-layout.json').read_text(encoding='utf-8'))
    sizes = layout['sizes']
    work = ROOT / 'products' / 'word-guild' / 'art' / 'work' / 'kami' / name
    out = ROOT / 'products' / 'word-guild' / 'art' / 'kami' / name
    work.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    for n, card in enumerate(layout['cards'], 1):
        color, tone, seed = name.startswith('scene-'), card.get('tone', ''), int(name[-2:]) * 10 + n
        if card.get('close'):
            save(light.closeup(card['bg'], tone, seed, card['close'], part(card['close'])), work, out, n)
            continue
        canvas = (light.background(card['bg'], tone, seed) if color else
                  Image.open(PARTS / f"{card['bg']}.png")).convert('RGBA').resize((1536, 1024))
        for who in card.get('who', []):
            im = part(who['part'])
            scale = sizes[who['h']] / sheet_height(who['part'])  # しゃがむ・腕を上げるなどでも縮尺は同じ
            im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
            if who.get('flip'):
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            x = round(who['x'] * 1536 - im.width / 2)
            canvas.alpha_composite(im, (x, GROUND + 8 - im.height))
        for icon in card.get('icon', []):
            im = part(icon['part'])
            w = icon['w']
            im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            if icon.get('flip'):
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            canvas.alpha_composite(im, (round(icon['x'] * 1536 - w / 2), icon['top']))
        rgb = canvas.convert('RGB')
        save(light.finish(rgb, card['bg'], tone) if color else rgb, work, out, n)
    for folder, kind in ((work, 'png'), (out, 'webp')):  # 文が減ったときに残った古いカード
        for old in folder.glob(f'*.{kind}'):
            if old.stem.isdigit() and int(old.stem) > len(layout['cards']):
                old.unlink()


if __name__ == '__main__':
    for board in sys.argv[1:] or ['letter-01']:
        main(board)
