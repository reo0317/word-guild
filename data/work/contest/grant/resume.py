# 履歴書（様式自由・顔写真貼付）の下書きを作る。個人情報はリポジトリに置かない。
# 使い方：python3 resume.py <個人情報.json> <出力先フォルダー（リポジトリの外）>
import json, os, subprocess, sys
import docx
from docx.enum.table import WD_ROW_HEIGHT_RULE as H, WD_CELL_VERTICAL_ALIGNMENT as V
from docx.enum.text import WD_ALIGN_PARAGRAPH as A
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor
src, out = sys.argv[1], os.path.abspath(sys.argv[2])
top = subprocess.run(['git', '-C', os.path.dirname(os.path.abspath(__file__)), 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip()
if (out + '/').startswith(top + '/'): sys.exit('出力先がリポジトリの中です。個人情報を公開してしまうので止めました。')
P = json.load(open(src, encoding='utf8')); FONT = 'BIZ UDPゴシック'
d = docx.Document(); sec = d.sections[0]
sec.page_width, sec.page_height = Mm(210), Mm(297)
sec.left_margin = sec.right_margin = Mm(18); sec.top_margin = Mm(15); sec.bottom_margin = Mm(12)
st = d.styles['Normal']; st.font.name = FONT; st.font.size = Pt(10); st.element.rPr.rFonts.set(qn('w:eastAsia'), FONT)
st.paragraph_format.space_after = Pt(0)

def put(cell, text, size=10, align=None, color=None):
    p = cell.paragraphs[0]; cell.vertical_alignment = V.CENTER
    if align: p.alignment = align
    for k, line in enumerate(text.split('\n')):
        if k: p = cell.add_paragraph(); p.alignment = align; p.paragraph_format.space_before = Pt(5)
        r = p.add_run(line); r.font.size = Pt(size)
        if color: r.font.color.rgb = RGBColor.from_string(color)
def table(rows, widths, heights):
    t = d.add_table(rows, len(widths)); t.style = 'Table Grid'; t.autofit = False
    for c, w in zip(t.columns, widths): c.width = Mm(w)
    for i, row in enumerate(t.rows):
        row.height = Mm(heights if isinstance(heights, (int, float)) else heights[i]); row.height_rule = H.AT_LEAST
        for c, w in zip(row.cells, widths): c.width = Mm(w); c.vertical_alignment = V.CENTER
    return t
def gap(mm):
    p = d.add_paragraph(); p.paragraph_format.line_spacing = Mm(mm)

p = d.add_paragraph(); r = p.add_run('履 歴 書'); r.font.size = Pt(18)
y, m, day = P['date']; r = p.add_run(f'　　　　　　　　　　　　　　{y}年 {m}月 {day}日 現在'); r.font.size = Pt(10)
gap(3)
t = table(3, [28, 106, 40], [9, 20, 12])
put(t.cell(0, 0), 'フリガナ', 9, A.CENTER); put(t.cell(0, 1), P['kana'], 10)
put(t.cell(1, 0), '氏　名', 10, A.CENTER); put(t.cell(1, 1), P['name'], 20)
put(t.cell(2, 0), '生年月日', 10, A.CENTER); by, bm, bd = P['birth']
age = y - by - ((m, day) < (bm, bd)); put(t.cell(2, 1), f'{by}年 {bm}月 {bd}日生（満{age}歳）', 11)
ph = t.cell(0, 2).merge(t.cell(2, 2)); ph.vertical_alignment = V.CENTER
if P.get('photo'): # 縦4：横3 に切りそろえた写真
    ph.paragraphs[0].alignment = A.CENTER; ph.paragraphs[0].add_run().add_picture(P['photo'], width=Mm(30), height=Mm(40))
else: put(ph, '写真を貼る\n縦40mm × 横30mm', 8, A.CENTER, '777777')
t = table(3, [28, 146], [16, 10, 10])
put(t.cell(0, 0), '住　所', 10, A.CENTER); put(t.cell(0, 1), f'〒{P["zip"]}\n{P["address"]}', 10)
put(t.cell(1, 0), '電　話', 10, A.CENTER); put(t.cell(1, 1), P['tel'])
put(t.cell(2, 0), 'メール', 10, A.CENTER); put(t.cell(2, 1), P['mail'])
gap(3)
rows = [('', '', '学　歴')] + P.get('school', [('', '', '')] * 3) + [('', '', '職　歴')] + P.get('work', [('', '', '')] * 3)
rows += [('', '', '制 作 歴'), ('2026', '11', '英単語なぞりパズルゲーム『霧晴れ郵便局』の個人制作を開始'),
         ('2026', '12', '同作品を、最初の配達からエンディングまで遊べるバージョンとして完成')]
t = table(len(rows) + 1, [20, 14, 140], 8.5)
for c, h in enumerate(('年', '月', '学歴・職歴・制作歴')): put(t.cell(0, c), h, 9, A.CENTER)
for i, (a, b, text) in enumerate(rows, 1):
    put(t.cell(i, 0), a, 10, A.CENTER); put(t.cell(i, 1), b, 10, A.CENTER)
    put(t.cell(i, 2), text, 10, A.CENTER if not a and text else None)
lic = P.get('license') # 書くものがなければ、欄ごと出さない
if lic:
    gap(3); t = table(len(lic) + 1, [20, 14, 140], 8.5)
    for c, h in enumerate(('年', '月', '免許・資格')): put(t.cell(0, c), h, 9, A.CENTER)
    for i, row in enumerate(lic, 1):
        for c in range(3): put(t.cell(i, c), row[c], 10, A.CENTER if c < 2 else None)
for tb in d.tables: # 外枠を太くする
    b = OxmlElement('w:tblBorders')
    for k in ('top', 'left', 'bottom', 'right'):
        e = OxmlElement('w:' + k)
        for a, v in (('val', 'single'), ('sz', '10'), ('space', '0'), ('color', '000000')): e.set(qn('w:' + a), v)
        b.append(e)
    tb._tbl.tblPr.insert_element_before(b, 'w:shd', 'w:tblLayout', 'w:tblCellMar', 'w:tblLook') # 規格の順番に置く
d.settings.element.find(qn('w:zoom')).set(qn('w:percent'), '100')
f = os.path.join(out, '履歴書.docx'); os.makedirs(out, exist_ok=True); d.save(f)
subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', out, f], check=True, capture_output=True, timeout=90); print(f)
