# 申請書の個人欄を埋める。個人情報はこのリポジトリに置かない（公開のため）。
# 使い方：python3 personal.py <個人情報.json> <出力先フォルダー（リポジトリの外）>
import copy, json, os, re, subprocess, sys, zipfile
src, out = sys.argv[1], os.path.abspath(sys.argv[2])
here = os.path.dirname(os.path.abspath(__file__))
top = subprocess.run(['git', '-C', here, 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip()
if (out + '/').startswith(top + '/'): sys.exit('出力先がリポジトリの中です。個人情報を公開してしまうので止めました。')
P = json.load(open(src, encoding='utf8'))
NAME = '助成申請書_霧晴れ郵便局.docx'
base = sys.argv[3] if len(sys.argv) > 3 else os.path.join(here, NAME) # 3つめの引数：個人欄が空の申請書
with zipfile.ZipFile(base) as z: files = {i: z.read(i) for i in z.infolist()}
key = next(i for i in files if i.filename == 'word/document.xml')
s = files[key].decode('utf8')
esc = lambda t: t.replace('&', '&amp;').replace('<', '&lt;')

def sub(pattern, new, count, text):
    text, n = re.subn(pattern, lambda m: new(m) if callable(new) else new, text)
    if n != count: sys.exit(f'様式が想定と違う：{pattern[:40]} が {n} か所（{count} のはず）')
    return text

RP = '<w:rPr><w:rFonts w:ascii="BIZ UDPゴシック" w:eastAsia="BIZ UDPゴシック" w:hAnsi="BIZ UDPゴシック" w:hint="eastAsia"/><w:sz w:val="%d"/></w:rPr>'
run = lambda text, size=20: f'<w:r>{RP % size}<w:t xml:space="preserve">{esc(text)}</w:t></w:r>'

# 表紙の氏名（文字枠は Word 用と互換用の2つずつある）
s = sub(r'<w:t(?: [^>]*)?>氏　名　　</w:t>', f'<w:t xml:space="preserve">氏　名　　{esc(P["name"])}</w:t>', 2, s)
# 申請日
y, m, d = P['date']
a = s.index('助 成 申 請 書'); b = s.index('<w:drawing>', a); head = s[a:b]
ts = list(re.finditer(r'<w:t(?: [^>]*)?>([^<]*)</w:t>', head))
i0 = next(k for k, t in enumerate(ts) if '年' in t.group(1)); i1 = next(k for k, t in enumerate(ts) if t.group(1) == '日')
for k in range(i1, i0 - 1, -1):
    t = ts[k]; head = head[:t.start()] + (f'<w:t>{y}年 {m}月 {d}日</w:t>' if k == i0 else '<w:t></w:t>') + head[t.end():]
s = s[:a] + head + s[b:]
# 旅費の出発地
# 生年月日
y, m, d = P['birth']
s = sub(r'<w:t(?: [^>]*)?>年　　 月　　日</w:t>', f'<w:t xml:space="preserve">{y}年 {m}月 {d}日</w:t>', 2, s)
s = sub(r'<w:ind w:firstLineChars="400" w:firstLine="840"/>', '<w:ind w:firstLineChars="100" w:firstLine="210"/>', 2, s)

import docx, io
from docx.oxml import parse_xml
files[key] = s.encode('utf8')
buf = io.BytesIO()
with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
    for i, data in files.items(): z.writestr(i, data)
doc = docx.Document(buf); t = doc.tables[1]
NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
def put(par, text, size=20, clear=False):
    if clear:
        for r in par.runs: r._element.getparent().remove(r._element)
    par._element.append(parse_xml(run(text, size).replace('<w:r>', f'<w:r {NS}>', 1)))
name = t.rows[0].cells[2].paragraphs
put(name[0], P['kana'], 16); put(name[1], P['name'], 24)
put(t.rows[1].cells[2].paragraphs[0], '同上')
adr = t.rows[2].cells[2].paragraphs
put(adr[0], P['zip']); put(adr[1], P['address'], P.get('address_size', 18))
con = t.rows[3].cells[2].paragraphs
put(con[1], '同上')
tel = next(p for p in con if 'TEL' in p.text); put(tel, f'（TEL）{P["tel"] or "　" * 14}　（FAX）{P["fax"]}', clear=True)
mail = next(p for p in con if 'E-mail' in p.text); put(mail, f'（E-mail）{P["mail"]}', clear=True)

# プレイ動画の URL。限定公開なので、このリポジトリには書かず、個人情報のファイルから入れる（押すと開くリンクにする）
if P.get('video'):
    from docx.oxml.ns import qn
    from docx.opc.constants import RELATIONSHIP_TYPE
    LATER = 'の URL は応募フォームに書きます。'; link = doc.part.relate_to(P['video'], RELATIONSHIP_TYPE.HYPERLINK, is_external=True); n = 0
    for r in [r for r in doc.element.body.iter(qn('w:r')) if LATER in ''.join(t.text or '' for t in r.findall(qn('w:t')))]:
        text = r.find(qn('w:t')); url = copy.deepcopy(r); text.text = text.text.replace(LATER, '：'); url.find(qn('w:t')).text = P['video']
        a = parse_xml(f'<w:hyperlink {NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="{link}" w:history="1"/>'); a.append(url); r.addnext(a); n += 1
    if n != 2: sys.exit(f'動画の URL を書く所が {n} か所（2 のはず）')
os.makedirs(out, exist_ok=True); doc.save(os.path.join(out, NAME)); print(os.path.join(out, NAME))
