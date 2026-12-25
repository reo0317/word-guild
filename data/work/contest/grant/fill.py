# 助成申請書（財団の docx 様式）に内容を入れる。個人情報の欄は空けておく（申請者本人が記入）。
import docx, copy, io, re, sys
from PIL import Image
from docx.shared import Mm, Pt
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from budget import PLAN, AMOUNT, TOTAL, ART, SELF, SHIP, SMALL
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

set_text(d.tables[0].rows[0].cells[1], '英単語なぞりパズル『霧晴れ郵便局』の制作と配信（人の能力を伸ばすゲーム 第1作）', 10.5)

# 活動経歴
hist = [('2026', '11', '2026', '12', '『霧晴れ郵便局』を個人で制作。1,400語、手紙56通、エンディングまで遊べるバージョンを完成')]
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
for j, (row, amt) in enumerate(zip(PLAN, AMOUNT)):
    set_text(t.rows[1].cells[2 + j], row[0].replace('サービス利用費', 'サービス\n利用費'), 8)
    for p in t.rows[1].cells[2 + j].paragraphs: p.alignment = 1
    before(t.rows[2].cells[2 + j], amt)
total = t.rows[2].cells[1]; set_text(total, f'合計\n{TOTAL}万円', 8); total.paragraphs[1].alignment = 2

S = {}
S[0] = '''AIに訳してもらうことと、自分で読めることは別です。『霧晴れ郵便局』は、英単語を思い出すたびに、霧に消えた手紙の言葉が戻り、手紙が自分で読めるようになるパズルゲームです。
日本語のお題を見て、7×6 の文字盤を縦横になぞります。たとえばお題は「言う」。答えの SAY が浮かんだら、S のとなりに A、そのとなりに Y がある道を探します。頭に浮かんだ綴りと指先の道筋がぴたりと合う瞬間が、このゲームの手ごたえです。覚えかけの語は日をおいて戻り、たまると町に霧が出ます。取り戻すと晴れるので、復習も遊びになります。
舞台は霧に包まれた港町。手紙の言葉を食べる紙の魔物「紙魚（しみ）」から言葉を取り戻し、新人配達員のツムギが56通の手紙を届けます。仕事や旅先で活かせる1,400語（TOEIC・一般の頻出語）のすべてに、その語の意味を絵にした紙魚がいて、自力でなぞれた語は切手として残ります。最後は灯台で、すべての言葉を白紙に戻そうとする「白紙卿」と対決します。その正体は、船を救ったのに「怠慢」と書かれた灯台守。最後に届けるのは、20年越しのお礼の手紙です。
AIが発展して、仕事ではどんなこともAIに置き換えられるようになっても、人の能力そのものは置き換えられません。そして、人に認められることは、人の幸せの大きな部分を占めると、私は考えています。ゲームで身につけた能力を、現実の世界で活かして、人に認められる。そうして人の幸せを増やすためにAIを使い、人の能力を伸ばすゲームを作っていきます。その第1作が『霧晴れ郵便局』です。'''
S[8] = f'''スマートフォン向けのパズルゲーム（1人用・オフライン・縦持ち）。現在のバージョンは最後まで通して遊べます（iPhone の Safari で動作。Windows バージョンも作成済み）。助成期間に、iPhone・Android のアプリに仕上げ{'て、App Store と Google Play で配信し' if SMALL else ''}ます。''' # 44.9万円の案は表が1行短いので、見出しがページの終わりに残らない長さにする
S[16] = f'''個人制作。コード・絵・英文・曲の制作にAIツールを使い、遊びの設計、物語の筋、絵の選定、難しさの調整、端末での動作確認は申請者が行います。たとえば、一度に多く増やしても覚えられないので、ふだんの配達は復習9語に新しい語を3語だけと決めました。{SELF}
2027年4月〜6月：5月ごろの展示会（BitSummit など）で試遊出展。初めて遊ぶ人の最初の配達を観察し、「英単語が浮かばない」場面と「盤面で道を見失う」場面を分けて記録して、説明とヒントを調整する。iPhone アプリ化。TestFlight で日をおいて遊んでもらい、復習の量と物語の進む速さを確かめて調整する
2027年{ART}。9月ごろの展示会（東京ゲームショウなど）で試遊出展
2027年10月〜12月：{SHIP}
2028年1月〜3月：配信後の不具合修正と追加の手紙、告知の継続。完了報告'''
S[23] = '''・ゲーム本体：HTML・JavaScript で自作（ゲームエンジンは使わない）。Capacitor でスマートフォンのアプリに包む。盤面の生成、保存、手紙と単語の対応を自動テスト（約400件）で毎回検査
・絵：画像生成AIをもとに、切り抜き・合成・位置合わせを自作のスクリプトで行う。配信するバージョンでは、主な絵10点を外部のイラストレーターが描き直し、残りは手作業で加筆する
・曲：場面に合わせた5曲。AI（Claude）が申請者の注文で楽譜を書き、フリーの音源で音にする
・単語の一覧：TOEIC Service List／New General Service List（CC BY-SA 4.0）'''
S[31] = '''・1,400語をなぞって切手を集め、6区56軒を巡って白紙卿との対決まで遊べるバージョンを、App Store と Google Play で配信します。最初の区は無料、続きは買い切りにします（月額課金・ゲーム内広告なし）。
・制作の様子とプレイ動画を SNS で発信します。
・インディーゲームの展示会（BitSummit、東京ゲームショウなど）に2回出展し、遊んだ人の反応を配信前の調整に使います。'''
S[39] = '''話の面白さ、コミュニケーションのうまさ、歌のうまさ、声の良さ、ダンス。どれも、現実の世界で活かして、人に認められる能力です。今後は、こうした能力を伸ばすゲームへ展開していきたいと考えています。『霧晴れ郵便局』で作った、毎日の短い遊びと続きが気になる物語を土台に、能力ごとに合う遊び方を確かめながら、ひとつずつ作っていきます。AIを使って人の幸せを増やすことが、私の夢です。'''
S[47] = '''・企画書（PDF、15ページ）を添付します。プレイ動画（YouTube 限定公開）の URL は、応募フォームに記入します。'''
t = d.tables[4]
starts = sorted(S)
ends = starts[1:] + [len(t.rows)]
remove = []
for s, e in zip(starts, ends):
    set_text(t.rows[s + 1].cells[0], S[s], 9)
    remove += list(range(s + 2, e))
for i in sorted(remove, reverse=True):
    tr = t.rows[i]._tr; tr.getparent().remove(tr)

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
    for k, (line, _) in enumerate(lines): set_text(t.rows[base + k].cells[2], line, 8)
cell = t.rows[26].cells[1]; cell._tc.replace(cell.paragraphs[0]._element, copy.deepcopy(unit)); before(cell, TOTAL)
# 様式と同じく、支出予定は新しいページから始める
next(p for p in d.paragraphs if '申請助成金の支出予定' in p.text).paragraph_format.page_break_before = True

# 表が長くなったぶん、次の表との間の空行を1つだけにして、白紙のページができないようにする
gap = d.tables[5]._tbl.getnext()
while gap.getnext() is not d.tables[6]._tbl: gap.getparent().remove(gap.getnext())

# 資料貼付欄（印刷されている注意書きは残し、その下に書く）
cell = d.tables[6].rows[0].cells[0]
def note(line, size=9, align=None):
    p = cell.add_paragraph(); p.alignment = align; r = p.add_run(line); r.font.size = Pt(size); r.font.name = 'BIZ UDPゴシック'; r._element.rPr.rFonts.set(qn('w:eastAsia'), 'BIZ UDPゴシック')
for line in ('', '活動実績：『霧晴れ郵便局』の現在のバージョン（英単語なぞりパズルゲーム、個人制作、2026年）', '1,400語・物語の手紙56通・紙芝居の絵790枚超。最初の配達からエンディングまで通して遊べます（iPhone の Safari で動作。Windows バージョンも作成済み）。', 'プレイ動画（8分43秒、YouTube 限定公開）の URL は、応募フォームに記入します。', ''): note(line)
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
