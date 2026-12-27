// 動画の枠と説明の絵。電話の穴だけ透明の枠 plate.png と、文字だけの card-N.png（どちらも 1920x1080）を作る。
// 札は3つ：遊び方＝水色、復習＝金、物語＝朱。物語の札だけ明朝にして、操作の説明と見分けやすくする
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import fs from 'node:fs'
const [list, out] = process.argv.slice(2)
const parts = JSON.parse(fs.readFileSync(list))
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
const key = 'data:image/webp;base64,' + fs.readFileSync('/home/user/word-guild/products/word-guild/art/key-visual.webp').toString('base64')
await p.setContent(`<style>*{box-sizing:border-box;margin:0}html,body{background:transparent;font-family:"BIZ UDPGothic","BIZ UDPゴシック",IPAPGothic,sans-serif;color:#f8f0de}
#bg{position:fixed;inset:0;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1920' height='1080'%3E%3Cpath fill-rule='evenodd' d='M0 0H1920V1080H0ZM330 40H764A24 24 0 0 1 788 64V1016A24 24 0 0 1 764 1040H350A24 24 0 0 1 326 1016V64A24 24 0 0 1 350 40Z'/%3E%3C/svg%3E")}
#bg i{position:absolute;inset:-40px;background:url(${key}) center 60%/cover;filter:blur(16px) brightness(.34) saturate(.8)}
#fr{position:fixed;left:320px;top:34px;width:474px;height:1012px;border:7px solid #f3ead8;border-radius:30px;box-shadow:0 14px 40px #0008}
#t{--c:#d64a31;position:fixed;left:900px;top:0;width:940px;height:1080px;display:flex;flex-direction:column;justify-content:center;text-shadow:0 2px 6px #0009}
#t.play{--c:#8fc9dc}#t.review{--c:#f2b84b}#t.story{--c:#e0573c;font-family:"Noto Serif CJK JP",serif}
#n{display:flex;align-items:center;gap:24px;margin-bottom:26px;font-size:28px;letter-spacing:.06em;color:#d5dde1;font-family:"BIZ UDPGothic",sans-serif}
#n b{background:var(--c);color:#1f2a44;font-size:32px;line-height:1;letter-spacing:.08em;padding:13px 28px 12px;border-radius:99px;text-shadow:none}.story #n b{color:#fff8e8}
h1{font-size:68px;line-height:1.28;letter-spacing:.02em;font-weight:700}h1:after{content:"";display:block;width:120px;height:7px;border-radius:4px;background:var(--c);margin:26px 0 30px}
p{font-size:40px;line-height:1.55}p+p{margin-top:22px}.story p{font-weight:600}p b{display:inline-block;width:5em;color:var(--c)}.big h1{font-size:104px}
.fig{margin:0 0 34px;text-shadow:none;font-family:"BIZ UDPGothic",sans-serif;font-weight:700}
.keys{display:flex;align-items:center;gap:14px;font-size:40px}.keys b{background:#f8f0de;color:#1f2a44;border-radius:14px;padding:16px 26px;margin-right:4px}.keys s{text-decoration:none;color:#8fc9dc}
.keys i{font-style:normal;width:84px;height:84px;display:grid;place-items:center;font-size:48px;background:#f2b84b;color:#1f2a44;border-radius:12px;box-shadow:0 5px 0 #0006}
.gaps{display:flex;align-items:center}.gaps i{flex:none;width:116px;height:116px;border-radius:50%;background:#f8f0de;color:#1f2a44;display:grid;place-items:center;text-align:center;font-style:normal;font-size:26px;line-height:1.3}
.gaps b{flex:1;text-align:center;font-size:37px;line-height:1;color:#f2b84b;margin:0 8px;padding-bottom:22px;position:relative;top:-8px;white-space:nowrap}
.gaps b:before{content:"";position:absolute;left:0;right:14px;bottom:0;height:6px;background:#f8f0de}.gaps b:after{content:"";position:absolute;right:0;bottom:-9px;border:12px solid transparent;border-left:18px solid #f8f0de;border-right:0}
.gaps+small{display:block;text-align:right;font:700 28px/1 "BIZ UDPGothic",sans-serif;margin:-14px 10px 34px;color:#d5dde1}#t>.note{font-size:28px;line-height:1.7;color:#d5dde1;margin-top:64px}
.seats{display:grid;grid-template-columns:repeat(12,1fr);gap:8px;width:900px}.seats i{font-style:normal;height:74px;border-radius:10px;display:grid;place-items:center;font-size:34px;background:#f2b84b;color:#1f2a44}.seats i.new{background:#8fc9dc}
.seats span{grid-column:span 9;border-top:5px solid #f2b84b;margin-top:8px;padding-top:14px;font-size:30px;line-height:1.2;text-align:center;color:#f2b84b}.seats span.new{grid-column:span 3;border-color:#8fc9dc;color:#8fc9dc}
</style><div id=bg><i></i></div><div id=fr></div><div id=t></div>`)
await p.waitForTimeout(500)
const fig = { '': '',
  keys: '<div class="fig keys"><b>知っている</b><s>▶</s><i>K</i><i>N</i><i>O</i><i>W</i></div>',
  gaps: '<div class="fig gaps"><i>自力で<br>解けた</i><b>3日後</b><i>復習も<br>自力</i><b style="flex:1.15">7日後</b><i>復習も<br>自力</i><b style="flex:1.5">21日後</b><i>復習</i></div><small>以後は21日ごと</small>',
  normal: `<div class="fig seats">${'<i>復</i>'.repeat(9)}${'<i class="new">新</i>'.repeat(3)}<span>復習の日が来た言葉 9語まで</span><span class="new">新しい言葉</span></div>`,
  fog: `<div class="fig seats">${'<i>復</i>'.repeat(12)}</div>` }
await p.screenshot({ path: `${out}/plate.png`, omitBackground: true })
await p.evaluate(() => { for (const id of ['bg', 'fr']) document.getElementById(id).remove() })
for (const [i, c] of parts.entries()) {
  const over = await p.evaluate(({ c, fig }) => {
    const t = document.querySelector('#t'), br = s => s.replaceAll('\n', '<br>')
    t.className = `${{ 遊び方: 'play', 復習: 'review', 物語: 'story' }[c.tag] ?? ''}${c.big ? ' big' : ''}`
    t.innerHTML = `${c.tag ? `<div id=n><b>${c.tag}</b>${c.no}</div>` : ''}<h1>${br(c.head)}</h1>${fig}${c.text ? c.text.split('\n\n').map(s => `<p>${br(s)}</p>`).join('') : ''}${c.note ? `<p class=note>${br(c.note)}</p>` : ''}`
    // 欄からはみ出す行、思わぬ所で折り返した行がないか
    const wrap = [...t.querySelectorAll('h1,p')].filter(e => { const lh = parseFloat(getComputedStyle(e).lineHeight), h = e.tagName === 'H1' ? e.offsetHeight - 63 : e.offsetHeight; return Math.round(h / lh) !== e.innerHTML.split('<br>').length }).map(e => e.textContent)
    return [...wrap, ...[...t.children].filter(e => e.scrollWidth > 940).map(e => 'はみ出し ' + e.textContent)]
  }, { c, fig: fig[c.fig ?? ''] })
  if (over.length) console.log('カード', i, over)
  await p.screenshot({ path: `${out}/card-${i}.png`, omitBackground: true })
}
await b.close()
