# 助成申請書（財団の docx 様式）に内容を入れる。個人情報の欄は空けておく（申請者本人が記入）。
import docx, copy, io, re, subprocess, sys
from PIL import Image, ImageFont
from docx.shared import Mm, Pt
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from budget import PLAN, AMOUNT, TOTAL, STEPS, ART_N
d = docx.Document('template.docx')

def set_text(cell, text, size=9):
    paras = text.split('\n')
    cell.paragraphs[0].text = ''
    for p in cell.paragraphs[1:]:
        p._element.getparent().remove(p._element)
    first = True
    for line in paras:
        p = cell.paragraphs[0] if first else cell.add_paragraph()
        first = False
        r = p.add_run(line); r.font.size = Pt(size)
        r.font.name = 'BIZ UDPゴシック'
        rpr = r._element.get_or_add_rPr(); fonts = rpr.find(qn('w:rFonts'))
        if fonts is None: fonts = OxmlElement('w:rFonts'); rpr.insert(0, fonts)
        for k in ('w:ascii', 'w:hAnsi', 'w:eastAsia', 'w:cs'): fonts.set(qn(k), 'BIZ UDPゴシック')

# 欄の幅に収まる最少の行数で、言葉の切れ目で折れる所を選ぶ。Word と LibreOffice で行の数が変わらないように、折り目を文に書き込む
FONT = ImageFont.truetype(subprocess.run(['fc-match', '-f', '%{file}', 'BIZ UDPGothic:style=Regular'], capture_output=True, text=True).stdout, 1000)
if 'UD' not in FONT.getname()[0]: sys.exit('書体 BIZ UDPゴシックが要る（apt-get install fonts-morisawa-bizud-gothic）')
def room(t, col): return (t.columns[col].width.pt - 10.8) * .99 # 欄の幅（pt）。左右の余白を引き、わずかに余裕をみる
HEAD, TAIL = set('、。，．・：；！？）」』】〕ーァィゥェォッャュョぁぃぅぇぉっゃゅょ々／～〜＝×%'), set('（「『【〔第約')
kind = lambda c: 'a' if c.isascii() else 'h' if 'ぁ' <= c <= 'ん' else 'k' if 'ァ' <= c <= 'ー' else 'j' if '一' <= c <= '鿿' or c == '々' else 'p'
def length(text, size): # 英数字と和字の間は、4分の1字ぶん空く
    return FONT.getlength(text) * size / 1000 + size / 4 * sum(' ' not in (a, b) and (kind(a) == 'a') != (kind(b) == 'a') for a, b in zip(text, text[1:]))
def wrap(text, WIDTH, size=9):
    atoms = re.findall(r"置き換え|主な絵\d+点|(?:ChatGPT|Claude|Google|App) [A-Z][a-z]+|\d+月\d+日|[!-~]+| |.", text); n = len(atoms) # 途中で折らないまとまり
    X = [length(''.join(atoms[:i]), size) for i in range(n + 1)]
    def cut(i): # i の前で折るときの悪さ
        a, b = atoms[i - 1], atoms[i]
        if b[0] in HEAD or b == ' ' or a[-1] in TAIL: return None
        x, y = kind(a[-1]), kind(b[0])
        return 0 if x == 'p' or a == ' ' or (x == 'h' and y != 'h') else 16 if x == 'a' or x == y == 'k' else 12 if y == 'h' else 8 if x == y else 4
    best = [(0, 0, 0)] + [None] * n # 行数、悪さ、前の折り目
    for j in range(1, n + 1):
        c = 0 if j == n else cut(j)
        if c is None: continue
        for i in range(j):
            if best[i] is None or X[j] - X[i] > WIDTH: continue
            slack = 0 if j == n else ((WIDTH - X[j] + X[i]) / size) ** 2 * .15
            v = (best[i][0] + 1, best[i][1] + c + slack, i)
            if best[j] is None or v[:2] < best[j][:2]: best[j] = v
    out, j = [], n
    while j: i = best[j][2]; out.append(''.join(atoms[i:j]).strip(' ')); j = i
    return out[::-1]

set_text(d.tables[0].rows[0].cells[1], '\n'.join(wrap('人の能力を伸ばすゲームの制作（第1作の英単語なぞりパズル『霧晴れ郵便局』の配信と、第2作の連想ゲームの試作）', room(d.tables[0], 1), 10.5)), 10.5)

# 活動経歴
hist = [('2026', '11', '2026', '12', '『霧晴れ郵便局』を個人で制作。全1,400語、最後まで遊べる')]
t = d.tables[2]
for i, (y1, m1, y2, m2, text) in enumerate(hist):
    row = t.rows[1 + i]
    set_text(row.cells[0], f'{y1}年 {m1}月　～　{y2}年 {m2}月', 9)
    set_text(row.cells[1], text, 9)

# 申請金額（様式の「万円」の前に数字を足す。位置と書体は様式のまま）
def before(cell, text, size=9):
    p = cell.paragraphs[0]; old = p.runs[0]._element; r = p.add_run(text); r.font.size = Pt(size); r.font.name = 'BIZ UDPゴシック'
    r._element.rPr.rFonts.set(qn('w:eastAsia'), 'BIZ UDPゴシック'); old.addprevious(r._element)
t = d.tables[3]
for j, (row, amt) in enumerate(zip(PLAN, AMOUNT)): # 費目名は、印刷されている「費」の前の空白に入れる。長い名前は1行に収まる大きさにする
    p = t.rows[1].cells[2 + j].paragraphs[0]; spare = 5 - len(row[0]); p.runs[0].text = '　' * max(spare, 0) + row[0]
    if spare < 0: p.runs[0].font.size = Pt(7)
    before(t.rows[2].cells[2 + j], amt)
# 合計は、財団の記入例と同じく2行目に金額を書く
cell = t.rows[2].cells[1]; p = cell.paragraphs[0]; amount = copy.deepcopy(p._element); unit = p.runs[-1]._element; unit.getparent().remove(unit)
p.runs[1].text = '計'; p.alignment = 0; p.paragraph_format.left_indent = Pt(5)
for r in amount.findall(qn('w:r'))[:-1]: amount.remove(r)
p._element.addnext(amount); q = cell.paragraphs[1]; old = q.runs[0]._element; r = q.add_run(TOTAL); r.font.size = Pt(9); r.font.name = 'BIZ UDPゴシック'
r._element.rPr.rFonts.set(qn('w:eastAsia'), 'BIZ UDPゴシック'); old.addprevious(r._element)

S = {}
S[0] = '''『霧晴れ郵便局』は、英単語を思い出すたびに、霧に消えた手紙の言葉が戻り、手紙が自分で読めるようになるパズルゲームです。
日本語のお題を見て、7×6 の文字盤を縦横になぞります。お題が「言う」なら、答えは SAY。S のとなりに A、そのとなりに Y がある道を探します。頭に浮かんだ綴りと指先の道筋がぴたりと合う瞬間が、このゲームの手ごたえです。
復習には「間隔反復」という学習法を使います。正解するたびに、次に出る日を1日後・3日後・7日後・21日後と延ばし、忘れかけたころに思い出す方法です。復習する語がたまった日は町に霧が出て、取り戻すと晴れるので、復習も遊びになります。
舞台は霧に包まれた港町。手紙の言葉を食べる紙の魔物「紙魚（しみ）」から言葉を取り戻し、新人配達員のツムギが56通の手紙を届けます。仕事や旅先で活かせる1,400語（TOEIC・一般の頻出語）のすべてに、意味を絵にした紙魚がいて、自力でなぞれた語は切手として残ります。最後は灯台で、言葉を白紙に戻そうとする「白紙卿」と対決します。その正体は、船を救ったのに「怠慢」と書かれた灯台守。最後に届けるのは、20年越しのお礼の手紙です。
AIが発展して、仕事ではどんなこともAIに置き換えられるようになっても、人の能力そのものは置き換えられません。そして、他人に能力を認められることは、人の幸せの大きな部分を占めると、私は考えています。ゲームで身につけた能力を現実の世界で活かし、人を感動させ、認められる。そうして人の幸せを増やすためにAIを使い、人の能力を伸ばすゲームを作っていきます。その第1作が『霧晴れ郵便局』です。'''
S[8] = '''スマートフォン向けのパズルゲーム（1人用・オフライン・縦持ち）。いまのバージョンは最後まで遊べます（iPhone の Safari で動作。Windows バージョンも作成済み）。助成期間に、iPhone・Android のアプリに仕上げます。'''
S[16] = f'''個人制作。ゲームの仕様、物語の流れと見せ方、画面（UI）の指定、絵の採否、遊んでみての直感によるレビューは申請者が行い、作業をAIに分担させます。Claude は、攻撃やなぞりの動き、画面の配置、コード、曲を作り、申請者の指示をどう形にするかも考えます。ChatGPT（Codex）は、絵の生成、コーディング、デバッグをします。物語は、いまは Claude が案も文も書いていますが、もっと面白くするため、文章が得意な Gemini を加えます。
申請者が決めた仕様の例：新しい語を一度に多く増やしても覚えられないので、復習する語が少ない序盤のほかは、ふだんの配達を復習9語と新しい語3語にしました。
''' + '\n'.join(f'{a}：{b}' for a, b in STEPS)
S[23] = f'''・ゲーム本体：HTML・JavaScript で自作（ゲームエンジンは使わない）。Capacitor でスマートフォンのアプリにする。盤面の生成、保存、手紙と単語の対応を自動テスト（約400件）で毎回検査
・絵：AIで生成した絵の切り抜き・合成・位置合わせを、自作のスクリプトで行う。配信するバージョンでは、主な絵{ART_N}点を外部のイラストレーターが描き直し、ほかの絵は必要なものだけ手作業で加筆する
・曲：場面に合わせた5曲。AI（Claude）が申請者の注文で楽譜を書き、フリーの音源と自作の合成音で音にする
・単語の一覧：TOEIC Service List／New General Service List（CC BY-SA 4.0）'''
S[31] = '''・1,400語をなぞって切手を集め、6区56軒を巡って白紙卿との対決まで遊べるバージョンを、App Store と Google Play で配信します。最初の区は無料、続きは買い切りにします（月額課金・ゲーム内広告なし）。
・制作の様子とプレイ動画を SNS で発信します。
・配信の前に、初めて遊ぶ人の試遊と、TestFlight で日をおいた試遊を行い、反応を調整に使います。'''
S[39] = '''第2作は、連想ゲームを考えています。会話の流れを追うのに使うワーキングメモリを、遊びながら伸ばすことをめざします。その先は、話の面白さ、コミュニケーションのうまさ、歌のうまさ、声の良さ、ダンスなど、現実の世界で人を感動させる能力を伸ばすゲームへ展開していきたいです。『霧晴れ郵便局』の、毎日の短い遊びと続きが気になる物語を土台に、ひとつずつ作っていきます。AIを使って人の幸せを増やすことが、私の夢です。'''
S[47] = '''・企画書（PDF、15ページ）を添付します。プレイ動画（YouTube 限定公開）の URL は応募フォームに書きます。'''
# 活動概要は、様式の罫線1行に1行ずつ書く
t = d.tables[4]; starts = sorted(S); ends = starts[1:] + [len(t.rows)]
rows = [r._tr for r in t.rows]; blank = copy.deepcopy(rows[1]); LINES = [[l for p in S[s].split('\n') for l in wrap(p, room(t, 0))] for s in starts]
# 様式と同じ行数（2ページ目に19行、3ページ目に36行）にそろえる。余った行は、作品形態とその他の下に空けておく
PAGE2, ALL = 19, len(rows); pad = [0] * len(S)
pad[1] = PAGE2 - 2 - len(LINES[0]) - len(LINES[1]); pad[-1] = ALL - PAGE2 - sum(1 + len(l) for l in LINES[2:])
if '-v' in sys.argv: print(pad, *(f'{len(l)} {l}' for g in LINES for l in g), sep='\n')
if min(pad) < 0: sys.exit(f'活動概要が様式の行数に入らない：{pad}')
for k, (s, e) in enumerate(zip(starts, ends)):
    mine = rows[s + 1:e]; need = len(LINES[k]) + pad[k]
    for tr in mine[need - 1:-1] if need < len(mine) else []: tr.getparent().remove(tr); mine.remove(tr)
    while len(mine) < need: mine[0].addnext(copy.deepcopy(blank)); mine.insert(1, mine[0].getnext())
    for tr, line in zip(mine, LINES[k]): # 様式の一部の行は字下げがちがうので、書いた行の左端をそろえる
        p = docx.text.paragraph.Paragraph(tr.find('.//' + qn('w:p')), t); [p._element.pPr.remove(i) for i in p._element.pPr.findall(qn('w:ind'))]; r = p.add_run(line); r.font.size = Pt(9); r.font.name = 'BIZ UDPゴシック'
        r._element.rPr.rFonts.set(qn('w:eastAsia'), 'BIZ UDPゴシック')
assert len(t.rows) == ALL

# 支出予定（費目名は様式の「（１）　　費」の間に入れ、縦の位置を変えない）
t = d.tables[5]; unit = copy.deepcopy(t.rows[1].cells[1].paragraphs[0]._element)
for g, (name, lines, _, _) in enumerate(PLAN):
    base = 1 + g * 5
    label = next(p for p in t.rows[base].cells[0].paragraphs if '費' in p.text)
    first, *rest = label.runs # 書体は様式のまま、「（１）　　　費」の空白を費目名に替える
    first.text = re.sub('　* *費$', name, label.text)
    for r in rest: r._element.getparent().remove(r._element)
    cell = t.rows[base].cells[1]
    if g: cell._tc.replace(cell.paragraphs[0]._element, copy.deepcopy(unit))
    before(cell, AMOUNT[g])
    text = [wrap(line, room(t, 2), 8) for line, _ in lines]
    if '-v' in sys.argv: print(*sum(text, []), sep='\n')
    for k, line in enumerate(text): set_text(t.rows[base + k].cells[2], '\n'.join(line), 8)
    if any(len(line) > 1 for line in text): # 行が高くなった費目は、名前を欄のまん中に置き直す
        box = t.rows[base].cells[0]; box.vertical_alignment = 1
        for p in box.paragraphs:
            if not p.text.strip(): p._element.getparent().remove(p._element)
cell = t.rows[26].cells[1]; cell._tc.replace(cell.paragraphs[0]._element, copy.deepcopy(unit)); before(cell, TOTAL)
# 様式と同じく、支出予定は新しいページから始める
next(p for p in d.paragraphs if '申請助成金の支出予定' in p.text).paragraph_format.page_break_before = True

# 表が長くなったぶん、次の表との間の空行を1つだけにして、白紙のページができないようにする
gap = d.tables[5]._tbl.getnext()
while gap.getnext() is not d.tables[6]._tbl: gap.getparent().remove(gap.getnext())
gap = docx.text.paragraph.Paragraph(gap, d); gap.paragraph_format.line_spacing = Pt(1); gap._element.get_or_add_pPr().insert(0, OxmlElement('w:snapToGrid')); gap._element.pPr[0].set(qn('w:val'), '0') # 資料貼付欄を、様式と同じくページの上端から始める

# 資料貼付欄（印刷されている注意書きは残し、その下に書く）
cell = d.tables[6].rows[0].cells[0]
def note(line, size=9, align=None):
    p = cell.add_paragraph(); p.alignment = align; r = p.add_run(line); r.font.size = Pt(size); r.font.name = 'BIZ UDPゴシック'; r._element.rPr.rFonts.set(qn('w:eastAsia'), 'BIZ UDPゴシック')
for line in ('', '活動実績：『霧晴れ郵便局』の現在のバージョン（英単語なぞりパズルゲーム、個人制作、2026年）', '1,400語・物語の手紙56通・紙芝居の絵790枚超。最初の配達からエンディングまで通して遊べます（iPhone の Safari で動作。Windows バージョンも作成済み）。', 'プレイ動画（8分43秒、YouTube 限定公開）の URL は、応募フォームに書きます。', ''):
    for part in wrap(line, room(d.tables[6], 0)) or ['']: note(part)
def shots(names, w, h, gap, mm): # 実際のゲーム画面を1枚に並べて貼る
    im = Image.new('RGB', (len(names) * w + (len(names) - 1) * gap, h), 'white')
    for k, name in enumerate(names): im.paste(Image.open(f'../proposal/img/{name}.jpg').convert('RGB').resize((w, h), Image.LANCZOS), (k * (w + gap), 0))
    f = io.BytesIO(); im.save(f, 'JPEG', quality=88); f.seek(0)
    p = cell.add_paragraph(); p.alignment = 1; p.add_run().add_picture(f, width=Mm(mm))
shots(('letter-before', 'letter-after'), 940, 733, 90, 134)
note('同じ手紙の、配達の前と後。思い出した英単語が、手紙に戻る（実際のゲーム画面）', 8, 1)
shots(('board-trace', 'result', 'map-v2', 'boss-v2'), 520, 1125, 60, 148)
note('左から、盤面をなぞる／手紙に言葉が戻る／町の地図／最後の対決（実際のゲーム画面）', 8, 1)
d.tables[0].rows[0].cells[1].vertical_alignment = 1
out = sys.argv[1] if len(sys.argv) > 1 else '助成申請書_霧晴れ郵便局.docx'
d.save(out)
print('ok')
