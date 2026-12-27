// 動画の枠と説明の絵。電話の穴だけ透明の 1920x1080 PNG を、場面ごとに作る。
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
#t{position:fixed;left:900px;top:0;width:940px;height:1080px;display:flex;flex-direction:column;justify-content:center;text-shadow:0 2px 6px #0009}
#n{font-size:28px;letter-spacing:.12em;color:#f2b84b;margin-bottom:20px}h1{font-size:68px;line-height:1.25;letter-spacing:.03em;font-weight:700}
h1:after{content:"";display:block;width:120px;height:7px;border-radius:4px;background:#d64a31;margin:28px 0 30px}p{font-size:39px;line-height:1.6}p+p{margin-top:22px}
.big h1{font-size:104px}.note{font-size:26px;color:#c9d3d9;margin-top:34px}</style><div id=bg><i></i></div><div id=fr></div><div id=t></div>`)
await p.waitForTimeout(500)
for (const [i, c] of parts.entries()) {
  await p.evaluate(c => { const t = document.querySelector('#t'); t.className = c.big ? 'big' : ''; t.innerHTML = `<div id=n>${c.no ?? ''}</div><h1>${c.head}</h1>${c.text.split('\n\n').map(s => `<p>${s.replaceAll('\n', '<br>')}</p>`).join('')}${c.note ? `<p class=note>${c.note.replaceAll('\n', '<br>')}</p>` : ''}` }, c)
  await p.screenshot({ path: `${out}/card-${i}.png`, omitBackground: true })
}
await b.close()
