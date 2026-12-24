# 企画書の財団用を作る。元はコンテスト用の ../proposal/index.html。氏名が入るので、出力はリポジトリの外へ。
# 使い方：python3 proposal.py <個人情報.json> <出力先フォルダー（リポジトリの外）>
import json, os, re, subprocess, sys
src, out = sys.argv[1], os.path.abspath(sys.argv[2]); here = os.path.dirname(os.path.abspath(__file__))
top = subprocess.run(['git', '-C', here, 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip()
if (out + '/').startswith(top + '/'): sys.exit('出力先がリポジトリの中です。個人情報を公開してしまうので止めました。')
name = json.load(open(src, encoding='utf8'))['name']; base = os.path.join(here, '..', 'proposal')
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
r('SQUARE ENIX GAME CONTEST 2026 応募作品', 'ゲームクリエイター助成制度 申請資料')
r('<span class="tag">モバイル（iPhone）</span>', '<span class="tag">iPhone・Android</span>')
r('<th>応募者</th><td>Reo（個人制作）', f'<th>申請者</th><td>{name}（個人制作）')
r('モバイル（iPhone）。審査用に Windows 11 バージョンも同梱（任意提出）', 'スマートフォン（iPhone・Android）。現在は iPhone の Safari で動くバージョンがあり、Windows バージョンも作成済み')
r('① iPhone アプリ化と TestFlight 配布 ② iPhone・Windows 実機での通しプレイと調整 ③ 初めて遊ぶ人の試遊と難しさの調整 ④ AI で作った絵の手作業での加筆',
  '① iPhone・Android のアプリ化 ② 初めて遊ぶ人の試遊と、説明・難しさの調整 ③ AI で作った絵の手作業での描き直し・加筆 ④ 実機での通しテストとアプリストアでの配信')
r('iPhone（iOS 17 以上、画面幅 375pt 以上）。縦持ち・片手', 'iPhone（iOS 17 以上、画面幅 375pt 以上）。縦持ち・片手。Android は助成期間に対応')
r('iPhone：WebView で包むネイティブアプリとして TestFlight 配布（準備中）／Windows：Electron 33', 'iPhone・Android：Capacitor でスマートフォンのアプリに包む（助成期間に実施）／Windows：Electron 33')
r('個人（Reo）', f'個人（{name}）')
r('応募書類の下書き', '申請書類の下書き')
rows = [('サービス利用費', '91.3', 'コード・物語・絵・英文の点検に使うAIサービスの月額（12か月）。アプリストアの開発者登録', 'iPhone・Android のアプリ化、絵の描き直し、追加の手紙'),
        ('素材・権利費', '14.6', '効果音・環境音の素材ライセンス。題名の商標登録', '音の仕上げと、題名を守って配信すること'),
        ('広告宣伝費', '43', 'なぞり操作が分かる短い動画の広告、プレスリリース', '各媒体に5万円ずつ試し、効果の高い媒体に残りを回す'),
        ('出展費', '16', 'インディーゲームの展示会への出展2回、ポスター・チラシなど', '初めて遊ぶ人の手元を見て、説明とヒントを直す'),
        ('旅費', '13', '会場（京都・東京を想定）までの往復2回、展示物の運送、宿泊', '同上')]
page(11, '''  <h2>助成金の使いみち<small>BUDGET</small></h2><div class="rule"></div>
  <p style="margin-bottom:4mm">いまのバージョンは、最初の配達からエンディングまで遊べます。助成金は、これを<b>多くの人の手に届く製品にするため</b>に使います。</p>
  <table class="info"><tr><th style="width:36mm">費目</th><th style="width:28mm">金額</th><th>内容</th><th>これで実現すること</th></tr>'''
  + ''.join(f'<tr><th style="width:36mm">{a}</th><td style="white-space:nowrap;font-weight:bold">{b}万円</td><td>{c}</td><td>{d}</td></tr>' for a, b, c, d in rows)
  + '''<tr><th style="width:36mm">合計</th><td style="white-space:nowrap;font-weight:bold;font-size:14pt">177.9万円</td><td colspan="2">数量・単価などの内訳は、助成申請書の「Ⅱ．申請助成金の支出予定」のとおり</td></tr></table>
  <div class="card" style="margin-top:6mm"><h3>助成期間の終わりに残るもの</h3><p>App Store と Google Play で、だれでも遊べる『霧晴れ郵便局』。最初の区は無料、続きは買い切り。広告と月額課金はありません。</p></div>''')
a = s.index('<h3>完成までの想定スケジュール</h3>'); b = s.index('</table>', a)
plan = [('2026年11月〜12月', '本編・物語56通・白紙卿・エンディングまで制作（現在）'),
        ('2027年4月〜6月', '展示会（5月ごろ）で試遊出展。初めて遊ぶ人の手元を見て、説明とヒントを調整。iPhone アプリ化と TestFlight での試遊'),
        ('2027年7月〜9月', 'Android アプリ化。AIで作った絵の手作業による描き直し・加筆。展示会（9月ごろ）で試遊出展'),
        ('2027年10月〜12月', '実機での通しテスト、題名の商標登録、アプリストアの審査、配信開始と告知'),
        ('2028年1月〜3月', '配信後の不具合修正と追加の手紙、継続の告知。完了報告')]
s = s[:a] + '<h3>これまでと、助成期間の予定</h3><table class="info">' + ''.join(f'<tr><th>{x}</th><td>{y}</td></tr>' for x, y in plan) + s[b:]
left = re.findall('SQUARE|スクウェア|コンテスト|Reo|一次審査|応募', s)
if left: sys.exit(f'コンテスト用の言葉が残っている：{left}')
os.makedirs(out + '/pages', exist_ok=True); h = out + '/企画書_財団用.html'; open(h, 'w', encoding='utf8').write(s)
f = out + '/企画書_霧晴れ郵便局.pdf'; subprocess.run(['node', base + '/make-pdf.mjs', h, f, out + '/pages/p'], check=True); print(f)
