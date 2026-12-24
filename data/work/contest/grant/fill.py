# 助成申請書（財団の docx 様式）に内容を入れる。個人情報の欄は空けておく（申請者本人が記入）。
import docx, copy, sys
from docx.shared import Pt
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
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

set_text(d.tables[0].rows[0].cells[1], '英単語なぞりパズルゲーム『霧晴れ郵便局』の完成とスマートフォン向け配信', 10.5)

# 活動経歴
hist = [('2026', '11', '2026', '12', '英単語なぞりパズルゲーム『霧晴れ郵便局』を個人で制作。1,400語・物語の手紙56通・紙芝居・最終戦「白紙卿との対決」とエンディングまで遊べるバージョンを完成'),
        ('2026', '12', '2027', '3', 'SQUARE ENIX GAME CONTEST 2026 に応募（予定）')]
t = d.tables[2]
for i, (y1, m1, y2, m2, text) in enumerate(hist):
    row = t.rows[1 + i]
    set_text(row.cells[0], f'{y1}年 {m1}月　～　{y2}年 {m2}月', 9)
    set_text(row.cells[1], text, 9)

# 申請金額
t = d.tables[3]
cats = [('サービス利用', 91.3), ('素材・権利', 14.6), ('広告宣伝', 43), ('出展', 16), ('旅', 13)]
for j, (name, amt) in enumerate(cats):
    set_text(t.rows[1].cells[2 + j], f'{name}費', 8)
    set_text(t.rows[2].cells[2 + j], f'{amt}万円', 9)
set_text(t.rows[2].cells[1], '合計　177.9万円', 9)

S = {}
S[0] = '''『霧晴れ郵便局』は、日本語のお題を見て 7×6 の文字盤を縦横になぞり、英単語を作るパズルゲームです。たとえばお題は「言う」。答えの SAY が浮かんだら、盤面で S のとなりに A、そのとなりに Y がある道を探します。頭に浮かんだ綴りと指先の道筋がぴたりと合う瞬間が、このゲームの手ごたえです。1枚の盤面には3語が隠れていて、13文字以上の長い語は1枚を丸ごと使う「大物」として現れます。
舞台は霧に包まれた港町。手紙の言葉を食べる紙の魔物「紙魚（しみ）」から言葉を取り戻し、新人配達員のツムギが56通の手紙を届けます。1,400語（TOEIC・一般の頻出語）のすべてに、その語の意味を絵にした紙魚がいて、自力でなぞれた語は切手として切手帳に残ります。取り戻した語は英文の手紙の中に戻り、1通が届くたびに紙芝居で物語が進みます。最後は灯台で、すべての言葉を白紙に戻そうとする「白紙卿」と対決します。
覚えかけの語は日をおいて戻ってきて、たまった日は町に霧が出ます。その日最初の配達で取り戻すと霧が晴れる、という形で、復習そのものを遊びにしました。「勉強させられる」のではなく、続きを読みたくて遊ぶうちに言葉が身につく作品を目指します。'''
S[8] = '''スマートフォン向けのパズルゲーム（1人用・オフライン・縦持ち）。現在のバージョンは、最初の配達からエンディングまで通して遊べます（iPhone の Safari で動作。Windows バージョンも作成済み）。助成期間には、iPhone・Android のアプリとして仕上げ、App Store と Google Play で配信します。'''
S[16] = '''個人制作。コード・絵・英文の制作にAIツールを使い、遊びの設計、物語の筋、絵の選定、難しさの調整、端末での動作確認は申請者が行います。
2027年4月〜6月：5月ごろの展示会（BitSummit など）で試遊出展。初めて遊ぶ人の最初の配達を観察し、「英単語が浮かばない」場面と「盤面で道を見失う」場面を分けて記録して、説明とヒントを調整する。iPhone アプリ化と TestFlight での試遊
2027年7月〜9月：Android アプリ化。AIで作った絵の手作業による描き直し・加筆。9月ごろの展示会（東京ゲームショウなど）で試遊出展
2027年10月〜12月：実機での通しテスト、題名の商標登録、アプリストアの審査、配信開始と告知（広告・プレスリリース）
2028年1月〜3月：配信後の不具合修正と追加の手紙、継続の告知。完了報告'''
S[23] = '''・ゲーム本体：HTML・JavaScript で自作（ゲームエンジンは使わない）。Capacitor でスマートフォンのアプリに包む。盤面の生成、保存、手紙と単語の対応を自動テスト（約400件）で毎回検査
・絵：画像生成AIをもとに、切り抜き・合成・位置合わせを自作のスクリプトで行う。配信するバージョンでは手作業で描き直し・加筆する
・曲：場面に合わせた自作曲5曲（楽譜をプログラムで書き、フリーの音源で音にする）
・単語の一覧：TOEIC Service List／New General Service List（CC BY-SA 4.0）'''
S[31] = '''・1,400語をなぞって切手を集め、6区56軒を巡って白紙卿との対決まで遊べるバージョンを、App Store と Google Play で配信します。最初の区を無料で遊べ、続きを買い切りで開ける形にします（月額課金・広告なし）。
・制作の様子とプレイ動画を SNS で発信します。
・インディーゲームの展示会（BitSummit、東京ゲームショウなど）に2回出展し、その場で遊んだ人の反応を配信前の調整に使います。'''
S[39] = '''英単語を知っていても綴りに少し迷う人が、空いた数分にもう一軒だけ配達したくなる作品に育てたいと考えています。将来は、対象に合わせて語・お題・例文を選び直し、同じなぞり遊びで英検・中学英語・ビジネス英語、ほかの言語の別編を作りたいと考えています。'''
S[47] = '''・企画書（PDF、14ページ）とプレイ動画（YouTube 限定公開）を添付します。'''
t = d.tables[4]
starts = sorted(S)
ends = starts[1:] + [len(t.rows)]
remove = []
for s, e in zip(starts, ends):
    set_text(t.rows[s + 1].cells[0], S[s], 9)
    remove += list(range(s + 2, e))
for i in sorted(remove, reverse=True):
    tr = t.rows[i]._tr; tr.getparent().remove(tr)

# 支出予定
t = d.tables[5]
plan = [
 ('（１）サービス利用費', '91.3万円', ['Claude（Anthropic）月額：コード・物語・盤面の制作　月3万円×12か月＝36万円',
   'ChatGPT（OpenAI）月額：絵・紙魚の制作、アプリ化のコード　月3万円×12か月＝36万円',
   'Google AI Ultra 月額：英文・和訳・例句の点検、宣伝用の動画・画像　月1.45万円×12か月＝17.4万円',
   'Apple Developer Program 年会費 約1.5万円、Google Play 登録料 約0.4万円', '']),
 ('（２）素材・権利費', '14.6万円', ['効果音・環境音の素材ライセンス　約6万円',
   '題名「霧晴れ郵便局」の商標登録（ゲームソフト・オンラインゲームの2区分、出願と登録の印紙代）約8.6万円', '', '', '']),
 ('（３）広告宣伝費', '43万円', ['なぞり操作が分かる短い動画の広告配信（App Store・Google Play の検索広告、X・Instagram・TikTok、YouTube）40万円',
   'まず各媒体に5万円ずつ（計20万円）試し、遊び始めた人1人あたりの費用を比べて残り20万円を効果の高い媒体に回す',
   '配信開始のプレスリリース配信　約3万円', '', '']),
 ('（４）出展費', '16万円', ['インディーゲームの展示会への出展2回（BitSummit、東京ゲームショウなどから、採否と日程を見て選ぶ）出展料 約8万円',
   '試遊台のポスター・チラシ・ステッカー・名刺の印刷　8万円', '', '', '']),
 ('（５）旅費', '13万円', ['愛知県豊田市から会場（京都・東京を想定）まで、2回の往復：電車と新幹線（普通車）約4.3万円',
   '展示物の運送費　約0.7万円', '宿泊費：搬入日を含め計8泊（1泊1万円以内。会場が遠方で搬入・2日以上の出展があるため）8万円', '', '']),
]
for g, (label, amt, lines) in enumerate(plan):
    base = 1 + g * 5
    set_text(t.rows[base].cells[0], label, 9)
    set_text(t.rows[base].cells[1], amt, 9)
    for k, line in enumerate(lines):
        set_text(t.rows[base + k].cells[2], line, 8)
set_text(t.rows[26].cells[1], '177.9万円', 9)

set_text(d.tables[6].rows[0].cells[0], '資料貼付欄\n・企画書『霧晴れ郵便局』（PDF、14ページ）\n・プレイ動画（YouTube 限定公開）：URL は応募フォームに記入\n・ゲーム画面（企画書2〜10ページ）', 9)
d.save('助成申請書_霧晴れ郵便局.docx')
print('ok')
