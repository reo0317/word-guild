# 企画書の財団用を作る。元はコンテスト用の ../proposal/index.html。氏名が入るので、出力はリポジトリの外へ。
# 使い方：python3 proposal.py <個人情報.json> <出力先フォルダー（リポジトリの外）>
import json, os, re, subprocess, sys
src, out = sys.argv[1], os.path.abspath(sys.argv[2]); here = os.path.dirname(os.path.abspath(__file__))
top = subprocess.run(['git', '-C', here, 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip()
if (out + '/').startswith(top + '/'): sys.exit('出力先がリポジトリの中です。個人情報を公開してしまうので止めました。')
name = json.load(open(src, encoding='utf8'))['name']; base = os.path.join(here, '..', 'proposal'); os.makedirs(out + '/pages', exist_ok=True)
s = open(os.path.join(base, 'index.html'), encoding='utf8').read()
def r(a, b):
    global s
    if s.count(a) != 1: sys.exit(f'企画書が想定と違う：{a[:40]} が {s.count(a)} か所')
    s = s.replace(a, b)
def page(no, body): # ページ番号を目印に、1ページを丸ごと入れ替える
    global s
    i = s.index(f'<span class="no">{no}</span>'); a = s.rindex('<section', 0, i); b = s.index('</section>', i) + len('</section>')
    s = s[:a] + f'<section class="page">\n{body}\n  <span class="no">{no}</span>\n</section>' + s[b:]
r('<head>', f'<head><base href="file://{os.path.abspath(base)}/">')
r('SQUARE ENIX GAME CONTEST 2026 応募作品', 'ゲームクリエイター助成制度 申請資料<br>人の能力を伸ばすゲーム　第1作')
r('<span class="tag">モバイル（iPhone）</span>', '<span class="tag">iPhone・Android</span>')
r('<th>応募者</th><td>Reo（個人制作）', f'<th>申請者</th><td>{name}（個人制作）')
r('モバイル（iPhone）。審査用に Windows 11 バージョンも同梱（任意提出）', 'スマートフォン（iPhone・Android）。現在は iPhone の Safari で動くバージョンがあり、Windows バージョンも作成済み')
r('① iPhone アプリ化と TestFlight 配布 ② iPhone・Windows 実機での通しプレイと調整 ③ 初めて遊ぶ人の試遊と難しさの調整 ④ AI で作った絵の手作業での加筆',
  '① iPhone・Android のアプリ化 ② 初めて遊ぶ人の試遊と、説明・難しさの調整 ③ AI で作った絵の手作業での描き直し・加筆 ④ 実機での通しテストとアプリストアでの配信')
r('iPhone（iOS 17 以上、画面幅 375pt 以上）。縦持ち・片手', 'iPhone（iOS 17 以上、画面幅 375pt 以上）。縦持ち・片手。Android は助成期間に対応')
r('iPhone：WebView で包むネイティブアプリとして TestFlight 配布（準備中）／Windows：Electron 33', 'iPhone・Android：Capacitor でスマートフォンのアプリにする（助成期間に実施）／Windows：Electron 33')
r('個人（Reo）', f'個人（{name}）')
r('応募書類の下書き', '申請書類の下書き')
r('遊ぶうちに、1,400の英単語が身についていく。', '遊びながら、1,400の英単語を何度も思い出す。')
r('<th>SNSアカウント</th><td>なし', '<th>SNSアカウント</th><td>なし（助成期間に開設し、制作の様子を発信）')
r('市販アセットは不使用。', 'いまのバージョンで市販アセットは不使用。')
r('広告・通信なし。', 'ゲーム内の広告・通信なし。')
r('すべての言葉を白紙に戻そうとする「白紙卿」。', 'すべての言葉を白紙に戻そうとする「白紙卿」。正体は、船を救ったのに「怠慢」と書かれた灯台守。')
r('勝つと色つき紙芝居12枚の結末と、スタッフロール。クリア後は、タイトルや町の絵の灯台に灯がともり、', '勝つと、色つき紙芝居12枚の結末とスタッフロール。お礼の言葉を読むたびに、白紙卿の紙の顔が一枚ずつはがれ、20年ぶりに灯台に灯がともる。クリア後は、タイトルや町の絵の灯台も光り、')
r('個人制作。AIを道具として使い、ゲームの仕様、物語の流れと見せ方、UIの指定、絵の採否は制作者が決めた。<br>使用時期：2026年11月から同年12月まで（以後の制作も同じ方針で申告します）。', '人の能力を伸ばすゲームを作るための道具として使う。ゲームの仕様、物語の流れと見せ方、UIの指定、絵の採否は制作者が決めた。<br>使用時期：2026年11月〜12月（以後も同じ方針で申告する）。')
import budget as B
import re
# 「月100ドル」「10月〜12月」の途中で改行しない
NB = lambda t: re.sub(r'月[\d,]+(?:ドル|円)|\d+月〜\d+月', r'<span style="white-space:nowrap">\g<0></span>', t)
rows = [(n, a, c, d) for (n, _, c, d), a in zip(B.PLAN, B.AMOUNT)]
page(11, '''  <h2>助成金の使いみち<small>BUDGET</small></h2><div class="rule"></div>
  <p style="margin-bottom:3mm">''' + B.WHY + '''</p>
  <table class="info" style="table-layout:fixed;font-size:12.5pt"><tr><th style="width:34mm">費目</th><th style="width:28mm">金額</th><th style="width:108mm">内容</th><th style="width:auto">これで実現すること</th></tr>'''
  + ''.join(f'<tr><th>{a}</th><td style="white-space:nowrap;font-weight:bold">{b}万円</td><td>{NB(c)}</td><td>{d}</td></tr>' for a, b, c, d in rows)
  + '''<tr><th>合計</th><td style="white-space:nowrap;font-weight:bold;font-size:14pt">''' + B.TOTAL + '''万円</td><td colspan="2">数量・単価などの内訳は、助成申請書の「Ⅱ．申請助成金の支出予定」のとおり</td></tr></table>
<div style="display:flex;gap:5mm;margin-top:5mm"><div class="card" style="flex:2.6;min-width:0"><h3>AIサービスを1年使う理由</h3><ul>''' + ''.join(f'<li>{NB(x)}。</li>' for x in B.REASON) + '''</ul></div>
  <div class="card" style="flex:1;min-width:0"><h3>助成期間の終わりに残るもの</h3><p style="margin:0">App Store と Google Play で配信する『霧晴れ郵便局』（最初の区は無料、続きは買い切り。ゲーム内の広告と月額課金はなし）。そして、実際に操作して試せる、第2作の連想ゲームの試作。</p></div></div>''')
r('：絵の生成、コーディング、デバッグ</li>', f'：絵の生成、コーディング、デバッグ</li><li><b>Gemini</b>（これから加える）：物語の案と文</li><li><b>イラストレーター</b>（外注）：主な絵{B.ART_N}点</li>')
r('<p style="margin:0">商品化に向けて、絵の仕上げは外部の協力も検討。</p>', '')
r('③ AI で作った絵の手作業での描き直し・加筆', '③ AI で作った主な絵の描き直し（イラストレーターに依頼）と加筆')
r('100 までに残る作業：①', '<br>100 までに残る作業：<br>①'); s = re.sub(' ([②③④]) ', r'<br>\1 ', s)
r('商品化の際は、ガイドラインに沿って必要な箇所を手作業で描き直し・書き直しする。', f'配信するバージョンでは、主な絵{B.ART_N}点を外部のイラストレーターが描き直し、ほかの絵は必要なものだけ手作業で加筆する。')
a = s.index('<h3>完成までの想定スケジュール</h3>'); b = s.index('</table>', a)
plan = [('2026年11月〜12月', '本編・物語56通・白紙卿・エンディングまで制作（現在）')] + [(a, b) for (a, _), b in zip(B.STEPS, B.SHORT)]
r('単語セットと物語を差しかえれば、英検・中学英語・ほかの言語にも広げられる。', '第2作は、会話の流れを追うのに使うワーキングメモリ（覚えながら考える力）を伸ばすことをめざす連想ゲーム。その先は、話の面白さ、コミュニケーション、歌、声、ダンスなど、<span style="white-space:nowrap">人を感動させる能力</span>を伸ばすゲームへ展開していきたい（2ページ）。')
s = s[:a] + '<h3>これまでと、助成期間の予定</h3><table class="info">' + ''.join(f'<tr><th>{x}</th><td>{y}</td></tr>' for x, y in plan) + s[b:]
# 表紙のつぎに「目的」の1ページを足して、ページ番号を送る
want = ['第2作：ワーキングメモリ（連想ゲーム）', '話の面白さ', 'コミュニケーションのうまさ', '歌のうまさ', '声の良さ', 'ダンス']
step = lambda t, d: f'<div class="card" style="flex:1;min-width:0;padding:3mm 2mm;text-align:center"><h3 style="font-size:13.5pt;margin-bottom:1mm;white-space:nowrap">{t}</h3><p style="margin:0">{d}</p></div>'
sheet = lambda n, t: f'<div style="flex:1;min-width:0"><img src="img/letter-{n}.jpg" style="width:100%;display:block;border-radius:2mm;border:.4mm solid #b9ab90;box-shadow:0 1.2mm 0 #1f2a4422"><p style="margin:2mm 0 0;text-align:center;font-size:10pt">{t}</p></div>'
aim = f'''<section class="page">
  <h2>目的：AIで、人の幸せを増やす<small>PURPOSE</small></h2><div class="rule"></div>
  <div style="display:flex;gap:8mm;margin-bottom:5mm">
    <div class="grow">
      <p style="font-size:17pt;font-weight:bold;line-height:1.5;margin-bottom:3mm">ゲームで身につけた能力で、<br>人を感動させ、認められる。</p>
      <p>『霧晴れ郵便局』は、英単語を思い出すたびに、霧に消えた手紙の言葉が戻り、手紙が自分で読めるようになるゲームです。</p>
      <p style="margin:0">AIが発展して、仕事ではどんなこともAIに置き換えられるようになっても、人の能力そのものは置き換えられません。そして、他人に能力を認められることは、人の幸せの大きな部分を占める（※1）と考えています。<b>ゲームで身につけた能力を現実の世界で活かし、人を感動させ、認められる。そうして人の幸せを増やすためにAIを使います。</b></p>
    </div>
    <div style="width:140mm;display:flex;gap:3mm">{sheet('before', '霧に消えた手紙')}<span class="arrow" style="margin-bottom:8mm">▶</span>{sheet('after', '思い出した言葉が戻った、同じ手紙')}</div>
  </div>
  <div style="display:flex;gap:3mm;margin-bottom:5mm"><b style="align-self:center;color:var(--seal);line-height:1.5;white-space:nowrap;margin-right:1mm">めざす<br>流れ</b>{'<span class="arrow">▶</span>'.join([step('遊ぶ', '毎日の短い配達で、<br>英単語を思い出す'), step('能力が伸びる', 'TOEICと一般の<br>頻出語1,400語'), step('現実の世界で活かす', '仕事や旅先の<br>英語で'), step('人を感動させる', '認められる喜びが、<br>人の幸せを増やす')])}</div>
  <div style="display:flex;gap:8mm">
    <div style="flex:1.12;min-width:0;display:flex;gap:4mm;align-items:center"><img src="img/ending-11.jpg" style="width:45mm;height:30mm;object-fit:cover;border-radius:2mm;flex:none"><div><h3 style="margin-bottom:1mm">結末も、人に認められる物語</h3><p style="margin:0">船を救ったのに「怠慢」と書かれた灯台守に、20年越しのお礼の手紙を届けます。</p></div></div>
    <div class="grow" style="align-self:center"><h3 style="margin-bottom:1.5mm">今後、展開していきたい能力</h3><div>{''.join(f'<span class="tag" style="font-size:11pt;padding:.8mm 3.6mm">{w}</span>' for w in want)}</div><p style="margin:1.5mm 0 0;font-size:11pt">ワーキングメモリ＝覚えながら考える力。会話の流れを追うのに使う（※2）</p></div>
  </div>
  <p style="font-size:10pt;line-height:1.6;color:#4a4233;margin:auto 14mm 0 0">※1 申請者の考え。身近な集団での尊敬・称賛は、収入や学歴よりも、幸福感と強く結びつくという研究がある（Anderson ほか、2012年）。<br>※2 ワーキングメモリは、会話の流れを追い、交代で話すことを助ける（Rönnberg ほか、2013年）。</p>
  <span class="no">1</span>
</section>'''
i = s.index('</section>') + len('</section>'); s = s[:i] + aim + s[i:]
s = re.sub(r'<span class="no">(\d+)</span>', lambda m: f'<span class="no">{int(m[1]) + 1}</span>', s)
left = re.findall('SQUARE|スクウェア|コンテスト|Reo|一次審査|応募|版', s)
if left: sys.exit(f'コンテスト用の言葉が残っている：{left}')
h = out + '/企画書_財団用.html'; open(h, 'w', encoding='utf8').write(s)
f = out + '/企画書_霧晴れ郵便局.pdf'; subprocess.run(['node', base + '/make-pdf.mjs', h, f, out + '/pages/p'], check=True); print(f)
