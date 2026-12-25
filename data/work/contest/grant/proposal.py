# 財団用の企画書を作る。元は proposal/index.html。氏名が入るので、出力はリポジトリの外へ。
# 使い方：python3 proposal.py <個人情報.json> <出力先フォルダー（リポジトリの外）>
import json, os, re, subprocess, sys
from PIL import Image
import budget as B
src, out = sys.argv[1], os.path.abspath(sys.argv[2]); here = os.path.dirname(os.path.abspath(__file__))
top = subprocess.run(['git', '-C', here, 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip()
if (out + '/').startswith(top + '/'): sys.exit('出力先がリポジトリの中です。個人情報を公開してしまうので止めました。')
name = json.load(open(src, encoding='utf8'))['name']; base = os.path.join(here, 'proposal'); art = os.path.join(top, 'products/word-guild/art'); os.makedirs(out + '/pages', exist_ok=True)
def small(n, width, kind): # PDF が重くならないように、小さくした写しを使う
    im = Image.open(f'{art}/{n}.webp'); im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS); f = f'{out}/pages/{n}.{kind}'
    im.convert('RGB').save(f, quality=88) if kind == 'jpg' else im.save(f, optimize=True); return 'file://' + f
ward = ['坂の上の朝市', '石だたみ商店街', '波止場の倉庫街', '時計塔の役場', '駅前ホテル通り', '灯台岬']
shadow = [('woman-stand', -11, 47), ('boy-run', 22, 38), ('girl-point', 50, 47), ('fuurou-fly', 34, 24)] # 名前、左(%)、高さ(mm)
fill = {
  '氏名': name, '合計': B.TOTAL,
  '予算': ''.join(f'<tr><th>{n}</th><td><b>{a}万円</b></td><td>{c}</td><td>{d}</td></tr>'.replace('のどの安全', '<span class="nb">のどの安全</span>') for (n, _, c, d), a in zip(B.PLAN, B.AMOUNT))
    + f'<tr><th>合計</th><td><b style="font-size:14pt">{B.TOTAL}万円</b></td><td colspan="2">数量・単価などの内訳は、助成申請書の「Ⅱ．申請助成金の支出予定」のとおり</td></tr>',
  '予定': '<span class="arrow">▶</span>'.join(f'<div class="card" style="flex:1;min-width:0;padding:5mm"><p style="font-size:10.5pt;color:#6f654f;margin-bottom:.5mm;white-space:nowrap">{a}</p><h3 style="font-size:19pt;margin-bottom:2mm">{t}</h3><ul style="padding-left:4.4mm">'
    + ''.join(f'<li>{x}</li>' for x in re.split('。', b)) + '</ul></div>' for a, t, b in B.SCHEDULE),
  '区': ''.join(f'<div><img src="{small(f"ward-{i}-lit", 720, "jpg")}" style="width:100%;height:31mm;object-fit:cover;border-radius:2mm;display:block"><p style="font-size:9pt;text-align:center;margin:1mm 0 0;color:#f3ead8">{n}</p></div>' for i, n in enumerate(ward, 1)),
  '影': ''.join(f'<img src="{small(f"shadow-{n}", 400, "png")}" style="position:absolute;bottom:{2 if n != "fuurou-fly" else 44}mm;left:{x}%;height:{h}mm">' for n, x, h in shadow),
}
s = open(os.path.join(base, 'index.html'), encoding='utf8').read().replace('<head>', f'<head><base href="file://{base}/">')
s = re.sub(r'\{\{(.+?)\}\}(?! が| は)', lambda m: fill[m.group(1)] if m.group(1).strip() else m.group(0), s)
body = s[s.index('<body>'):]
if '{{' in body: sys.exit('埋めていない場所が残っている')
bad = re.findall('SQUARE|スクウェア|コンテスト|Reo|一次審査|版', body) # 応募先が違う言葉と、使わない言い方
if bad: sys.exit(f'使わない言葉が残っている：{bad}')
h = out + '/企画書.html'; open(h, 'w', encoding='utf8').write(s)
f = out + '/企画書_霧晴れ放送局.pdf'; subprocess.run(['node', os.path.join(here, '..', 'proposal', 'make-pdf.mjs'), h, f, out + '/pages/p'], check=True); print(f)
