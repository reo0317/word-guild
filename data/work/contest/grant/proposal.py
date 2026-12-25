# 企画書の財団用を作る。元はコンテスト用の ../proposal/index.html。氏名が入るので、出力はリポジトリの外へ。
# 使い方：python3 proposal.py <個人情報.json> <出力先フォルダー（リポジトリの外）>
import json, os, re, subprocess, sys
from PIL import Image
src, out = sys.argv[1], os.path.abspath(sys.argv[2]); here = os.path.dirname(os.path.abspath(__file__))
top = subprocess.run(['git', '-C', here, 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip()
if (out + '/').startswith(top + '/'): sys.exit('出力先がリポジトリの中です。個人情報を公開してしまうので止めました。')
name = json.load(open(src, encoding='utf8'))['name']; base = os.path.join(here, '..', 'proposal'); os.makedirs(out + '/pages', exist_ok=True)
def shade(n, x, h, y=2): # 影絵の人物。小さくした写しを使う
    im = Image.open(f'{top}/products/word-guild/art/shadow-{n}.webp'); f = f'{out}/pages/shadow-{n}.png'
    im.resize((400, round(im.height * 400 / im.width)), Image.LANCZOS).save(f, optimize=True)
    return f'<img src="file://{f}" style="position:absolute;bottom:{y}mm;left:{x}%;height:{h}mm">'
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
r('iPhone：WebView で包むネイティブアプリとして TestFlight 配布（準備中）／Windows：Electron 33', 'iPhone・Android：Capacitor でスマートフォンのアプリに包む（助成期間に実施）／Windows：Electron 33')
r('個人（Reo）', f'個人（{name}）')
r('応募書類の下書き', '申請書類の下書き')
r('遊ぶうちに、1,400の英単語が身についていく。', '遊びながら、1,400の英単語を何度も思い出す。')
r('<th>SNSアカウント</th><td>なし', '<th>SNSアカウント</th><td>なし（助成期間に開設し、制作の様子を発信）')
r('市販アセットは不使用。', 'いまのバージョンで市販アセットは不使用。')
r('広告・通信なし。', 'ゲーム内の広告・通信なし。')
r('すべての言葉を白紙に戻そうとする「白紙卿」。', 'すべての言葉を白紙に戻そうとする「白紙卿」。正体は、船を救ったのに「怠慢」と書かれた灯台守。')
r('勝つと色つき紙芝居12枚の結末と、スタッフロール。クリア後は、タイトルや町の絵の灯台に灯がともり、', '勝つと、色つき紙芝居12枚の結末とスタッフロール。お礼の言葉を読むたびに、白紙卿の紙の顔が一枚ずつはがれ、20年ぶりに灯台に灯がともる。クリア後は、タイトルや町の絵の灯台も光り、')
r('個人制作。AIを道具として使い、遊びの仕様・物語の筋・絵の採否は制作者が決めた。使用時期：2026年11月から同年12月まで（以後の制作も同じ方針で申告します）。', '人の能力を伸ばすゲームを作るための道具として使う。遊びの仕様・物語の筋・絵の採否は制作者が決めた。使用時期：2026年11月〜12月（以後も同じ方針で申告する）。')
import budget as B
rows = [(n, a, c, d) for (n, _, c, d), a in zip(B.PLAN, B.AMOUNT)]
page(11, '''  <h2>助成金の使いみち<small>BUDGET</small></h2><div class="rule"></div>
  <p style="margin-bottom:4mm">いまのバージョンは、最初の配達からエンディングまで遊べます。助成金はすべて、第1作を<b>多くの人の手に届く製品にするため</b>に使います。いちばん大きいAIサービスの利用料は、人の能力を伸ばすゲームを、一人で仕上げて届けるための費用です。</p>
  <table class="info" style="table-layout:fixed"><tr><th style="width:34mm">費目</th><th style="width:28mm">金額</th><th style="width:108mm">内容</th><th style="width:auto">これで実現すること</th></tr>'''
  + ''.join(f'<tr><th>{a}</th><td style="white-space:nowrap;font-weight:bold">{b}万円</td><td>{c}</td><td>{d}</td></tr>' for a, b, c, d in rows)
  + '''<tr><th>合計</th><td style="white-space:nowrap;font-weight:bold;font-size:14pt">''' + B.TOTAL + '''万円</td><td colspan="2">数量・単価などの内訳は、助成申請書の「Ⅱ．申請助成金の支出予定」のとおり</td></tr></table>
  <div class="card" style="margin-top:6mm"><h3>助成期間の終わりに残るもの</h3><p style="margin:0">App Store と Google Play で、だれでも遊べる『霧晴れ郵便局』。最初の区は無料、続きは買い切り。ゲーム内の広告と月額課金はありません。</p></div>''')
r('絵の仕上げは外部の協力も検討。', '主な絵10点の描き直しは外部のイラストレーターに依頼。')
r('③ AI で作った絵の手作業での描き直し・加筆', '③ AI で作った主な絵の描き直し（イラストレーターに依頼）と加筆')
r('100 までに残る作業：①', '<br>100 までに残る作業：<br>①'); s = re.sub(' ([②③④]) ', r'<br>\1 ', s)
r('商品化の際は、ガイドラインに沿って必要な箇所を手作業で描き直し・書き直しする。', '配信するバージョンでは、主な絵10点を外部のイラストレーターが描き直し、残りは手作業で加筆する。')
a = s.index('<h3>完成までの想定スケジュール</h3>'); b = s.index('</table>', a)
plan = [('2026年11月〜12月', '本編・物語56通・白紙卿・エンディングまで制作（現在）'),
        ('2027年4月〜6月', '展示会（5月ごろ）で試遊出展。初めて遊ぶ人の手元を見て、説明とヒントを調整。iPhone アプリ化と TestFlight での試遊'),
        ('2027年7月〜9月', B.ART.split('：', 1)[1] + '。展示会（9月ごろ）で試遊出展'),
        ('2027年10月〜12月', '実機での通しテスト、題名の商標登録、アプリストアの審査、配信開始と告知'),
        ('2028年1月〜3月', '配信後の不具合修正と追加の手紙、告知の継続。完了報告')]
r('単語セットと物語を差しかえれば、英検・中学英語・ほかの言語にも広げられる。', '話の面白さ、コミュニケーション、歌、声、ダンスなど、ほかの能力を伸ばすゲームへ展開していきたい（2ページ）。')
s = s[:a] + '<h3>これまでと、助成期間の予定</h3><table class="info">' + ''.join(f'<tr><th>{x}</th><td>{y}</td></tr>' for x, y in plan) + s[b:]
# 表紙のつぎに「目的」の1ページを足して、ページ番号を送る
want = ['話の面白さ', 'コミュニケーションのうまさ', '歌のうまさ', '声の良さ', 'ダンス']
pic = 'height:57mm;border-radius:3mm;overflow:hidden;position:relative'
step = lambda t, d: f'<div class="card" style="flex:1;min-width:0;padding:3.5mm 2mm;text-align:center"><h3 style="font-size:14pt;margin-bottom:1mm;white-space:nowrap">{t}</h3><p style="margin:0">{d}</p></div>'
say = lambda t, x, y: f'<span style="position:absolute;left:{x}%;top:{y}mm;background:#fffaf0;color:#1f2a4a;border-radius:4mm;padding:.7mm 3.5mm;font-size:12pt;font-weight:bold;white-space:nowrap"><i style="position:absolute;left:26%;bottom:-1.1mm;width:3mm;height:3mm;background:#fffaf0;transform:rotate(45deg)"></i><span style="position:relative">{t}</span></span>'
aim = f'''<section class="page">
  <h2>目的：AIで、人の幸せを増やす<small>PURPOSE</small></h2><div class="rule"></div>
  <p style="font-size:13pt;line-height:1.75;margin-bottom:4.5mm">AIが発展して、仕事ではどんなこともAIに置き換えられるようになっても、人の能力そのものは置き換えられません。AIに訳してもらうことと、自分で読めることは別です。そして、人に認められることは、人の幸せの大きな部分を占めると考えています（※）。<br><b>ゲームで身につけた能力を現実の世界で活かし、人に認められる。そうして人の幸せを増やすためにAIを使います。</b></p>
  <div style="display:flex;gap:3mm;margin-bottom:6mm"><b style="align-self:center;color:var(--seal);line-height:1.5;white-space:nowrap;margin-right:1mm">めざす<br>流れ</b>{'<span class="arrow">▶</span>'.join([step('遊ぶ', '毎日の短い遊びと、<br>続きが気になる物語'), step('能力が伸びる', '英語、話の面白さ、<br>歌、声、ダンス'), step('現実の世界で活かす', '仕事や旅先、<br>友人との集まりで'), step('人に認められる', 'その喜びが、<br>人の幸せを増やす')])}</div>
  <div style="display:flex;gap:9mm">
    <div class="grow"><div style="{pic}"><img src="img/key.jpg" style="width:100%;height:100%;object-fit:cover;object-position:50% 63%"></div>
      <h3 style="margin:3mm 0 1mm">第1作：英単語『霧晴れ郵便局』 <span style="background:var(--seal);color:#fff;border-radius:5mm;padding:.6mm 3mm;font-size:9.5pt;margin-left:1mm;white-space:nowrap">今回の申請</span></h3>
      <p style="margin:0">TOEICと一般の頻出語1,400語。覚えた語を、仕事や旅先の英語で活かせる。助成期間に、だれでも遊べるアプリに仕上げて配信する。</p></div>
    <div class="grow"><div style="{pic};background:radial-gradient(ellipse 75% 100% at 50% 100%,#ffd98a,#f2b84b 38%,#b5532f 72%,#4a2430)">{shade('girl-point', 13, 46)}{shade('crowd', 50, 50).replace('style="', 'style="transform:scaleX(-1);')}{say('歌がうまいね', 47, 8)}{say('いい声だね', 73, 5)}<span style="position:absolute;left:39%;top:15mm;font-size:22pt;color:#fff8e6">♪</span></div>
      <h3 style="margin:3mm 0 1.5mm">今後、展開していきたい能力</h3><div>{''.join(f'<span class="tag" style="font-size:11.5pt;padding:.8mm 4mm">{w}</span>' for w in want)}</div></div>
  </div>
  <p style="font-size:8.5pt;line-height:1.6;color:#6f654f;margin:auto 14mm 0 0">※ 申請者の考え。友人や職場など、顔を合わせる集団の中での尊敬・称賛は、収入や学歴よりも、幸福感と強く結びつくという研究がある（Anderson ほか、2012年）。進化心理学には、人が進んで払う敬意は、よりよい知識を人から学ぶために進化したという説があり（Henrich・Gil-White、2001年）、価値ある技能や知識を持つと見られた人が敬意を受けるという（Henrich ほか、2015年）。</p>
  <span class="no">1</span>
</section>'''
i = s.index('</section>') + len('</section>'); s = s[:i] + aim + s[i:]
s = re.sub(r'<span class="no">(\d+)</span>', lambda m: f'<span class="no">{int(m[1]) + 1}</span>', s)
left = re.findall('SQUARE|スクウェア|コンテスト|Reo|一次審査|応募|版', s)
if left: sys.exit(f'コンテスト用の言葉が残っている：{left}')
h = out + '/企画書_財団用.html'; open(h, 'w', encoding='utf8').write(s)
f = out + '/企画書_霧晴れ郵便局.pdf'; subprocess.run(['node', base + '/make-pdf.mjs', h, f, out + '/pages/p'], check=True); print(f)
