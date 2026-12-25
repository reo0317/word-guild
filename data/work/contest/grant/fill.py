# 助成申請書（財団の docx 様式）に内容を入れる。個人情報の欄は空けておく（申請者本人が記入）。
import docx, copy, io, re, sys
from PIL import Image
from docx.shared import Mm, Pt
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from budget import PLAN, AMOUNT, TOTAL, SCHEDULE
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

set_text(d.tables[0].rows[0].cells[1], '声と話す力を伸ばすゲーム『霧晴れ放送局（仮題）』の制作とスマートフォン向け配信', 10.5)

# 活動経歴
hist = [('2026', '11', '2026', '12', '英単語なぞりパズルゲーム『霧晴れ郵便局』を個人で制作。1,400語・物語の手紙56通・紙芝居・最後の対決とエンディングまで、通して遊べるバージョンを完成'),
        ('2026', '12', '2027', '3', '『霧晴れ郵便局』を SQUARE ENIX GAME CONTEST 2026 に応募（予定）')]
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
S[0] = '''AIは、歌も文章も数秒で作れるようになりました。それでも、自分の声で歌うこと、目の前の人を笑わせること、相手の話を引き出すことは、代わってもらえません。『霧晴れ放送局（仮題）』は、この「AIに代わってもらえない力」を、毎晩5分の小さなラジオ放送で伸ばすゲームです。
舞台は、前作『霧晴れ郵便局』で手紙の言葉が戻った港町。20年の霧のあいだ声をひそめて暮らした人たちは、大きな声で話すことも歌うことも忘れていました。プレイヤーは新人パーソナリティとして、使われていない放送室から毎晩ひとつ放送を送り、静けさの魔物「しじま」に吸われた声を取り戻します。番組は4つです。
・チューニング（声の良さ）：声の高さでラジオの針を動かし、光る目もりに合わせて、まっすぐ3秒のばす
・夜のうた（歌）：坂道の街灯のうち、合った音の灯だけがともる。外しやすい音は、次の夜に早めに戻ってくる
・おたよりトーク（話の面白さ）：3枚の言葉を「出だし・寄り道・オチ」に使い、60秒話す。間をあけると相棒が相づちを打つ。聞く人がいる夜は、もっと聞きたいあいだ画面に指を置いてもらい、笑ったらたたいてもらう
・ゲストの時間（コミュニケーション、2人用）：「ひみつの目標」を、3つの質問で相手から聞き出す
話が面白いかどうかを決めるのは、AIの採点ではなく、聞いている人です。お手本は前の自分の声で、最初の夜と今夜を聞き比べて上達を確かめます。物語の続きが気になって放送するうちに、画面の外でも少し大きな声で歌い、人と話したくなる作品を目指します。'''
S[8] = '''スマートフォン向けの、声を出して遊ぶ物語つきミニゲーム集（縦持ち・通信なし。1人用、2人用の番組つき）。1回の放送は約5分、物語は全30夜です。iPhone・Android のアプリとして、App Store と Google Play で配信します。録音も声の計算も端末の中だけで行い、外へ送りません。針を動かす番組と歌の番組は、小さなハミングでも遊べます。'''
S[16] = '''個人制作。遊びの設計、物語の筋、すべての採否、端末での確認は申請者が行い、コード・絵・文章の下書きにAIツールを使います。発声と歌はボイストレーナー、話し方と聞き方は講師に監修を頼み、手本の声は歌い手・声優、主な絵10点はイラストレーターに依頼します。
''' + '\n'.join(f'{a}：{b}' for a, _, b in SCHEDULE)
S[23] = '''・ゲーム本体：前作で自作した HTML・JavaScript の土台を使う（ゲームエンジンは使わない）。Capacitor でスマートフォンのアプリに包む。自動テストで毎回検査
・声の読み取り：マイクの音を約0.04秒ずつ区切り、高さ（YIN法）・大きさ・間を端末の中で計算する。合成した声で7,200回試し、95%が半音の10分の1以内のずれ。人の声と実機での確認は試作で行う
・絵：前作の町の絵を引き継ぐ。新しい絵は画像生成AIで下絵を作り、主な絵10点はイラストレーターが描く
・曲：自作曲と、著作権の切れた歌。手本の声は人が歌い、合成した声は使わない'''
S[31] = '''・30夜の放送を続け、最後の公開放送まで遊べるアプリを、App Store と Google Play で配信します。最初の7夜は無料、続きは買い切り（月額課金・広告なし）。
・配信の前に、30人に2週間遊んでもらいます。最初の夜と最後の夜の録音を、どちらが先か伏せて別の10人に聞いてもらい、7割以上が「最後の夜のほうが良い」と選ぶことを目標にします。
・インディーゲームの展示会（BitSummit、東京ゲームショウなど）に2回出展し、遊んだ人の反応をもとに直します。'''
S[39] = '''AIが何でも作ってくれる時代に、人が自分の声と体でできることを増やすゲームを、作り続けたいと考えています。前作は言葉、今回は声と話、その次は体で踊るゲームです。体の動きを端末の中だけで影絵に変え、町の舞踏会で踊ります。助成期間の最後に、その試作まで行います。同じ町を舞台に、作品を追うごとに、町の人の言葉と、声と、踊りが戻っていくシリーズに育てます。'''
S[47] = '''・企画書（PDF、16ページ）を添付します。前作のプレイ動画（YouTube 限定公開）の URL は、応募フォームに記入します。'''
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
for line in ('', '活動実績：前作『霧晴れ郵便局』（英単語なぞりパズルゲーム、個人制作、2026年）', '1,400語・物語の手紙56通・紙芝居の絵790枚超。最初の配達からエンディングまで通して遊べます（iPhone の Safari で動作。Windows バージョンも作成済み）。', 'プレイ動画（8分43秒、YouTube 限定公開）の URL は、応募フォームに記入します。', ''): note(line)
shots = Image.new('RGB', (4 * 520 + 3 * 60, 1125), 'white') # 実際のゲーム画面を1枚に並べる
for k, name in enumerate(('board-trace', 'result', 'map-v2', 'boss-v2')):
    shots.paste(Image.open(f'../proposal/img/{name}.jpg').convert('RGB').resize((520, 1125), Image.LANCZOS), (k * 580, 0))
f = io.BytesIO(); shots.save(f, 'JPEG', quality=88); f.seek(0)
p = cell.add_paragraph(); p.alignment = 1; p.add_run().add_picture(f, width=Mm(156))
note('左から、盤面をなぞる／手紙に言葉が戻る／町の地図／最後の対決（実際のゲーム画面）', 8, 1)
d.tables[0].rows[0].cells[1].vertical_alignment = 1
out = sys.argv[1] if len(sys.argv) > 1 else '助成申請書_霧晴れ放送局.docx'
d.save(out)
print('ok')
