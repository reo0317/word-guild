// 7. 白紙卿との対決 → エンディング
import { grid, open, wait, tap, tapEl, ready, unsolved, trace, progressUpTo, advanceShow, W } from './lib.mjs'
const prog = progressUpTo(56, { gates: [1, 2, 3, 4, 5, 6], quests: 400 })
const r = await open({ progress: prog, seed: 5, suffix: '?guild=1' }); const p = r.p
await wait(4000)
await r.start('s7'); r.mark('map'); await wait(2500)
await tapEl(p, '[data-boss-door]'); r.mark('door')
// 紙芝居（場面56）を送る
for (let i = 0; i < 30; i++) {
  if (await p.locator('#gq-board').count()) break
  await wait(3500); await advanceShow(p)
}
r.mark('battle')
let n = 0
for (let guard = 0; guard < 60; guard++) {
  if (!(await p.locator('#gq-board').count())) break
  const st = await Promise.race([ready(p).then(() => 'b'), p.waitForSelector('.kami-player[open], .gq-ending', { timeout: 60000 }).then(() => 'e')]).catch(() => 'e')
  if (st === 'e') break
  const ids = await unsolved(p); if (!ids.length) { await wait(400); continue }
  if (n === 0) { // 1度だけ攻撃を受ける：白紙が盤面に当たる所まで待つ
    await wait(9500); r.mark('blanked')
    await p.waitForFunction(() => document.querySelectorAll('#gq-hearts i.on').length < 5, null, { timeout: 20000 }); r.mark('slam'); await wait(2200)
  }
  const breaks = n === 3 // 紙を集めている間に正解して、技を破る
  let board = null
  if (breaks) {
    board = await grid(p); r.mark('idle'); await p.waitForSelector('.gq-tense', { timeout: 40000 }); r.mark('tense'); await wait(500)
    ids.sort((a, b) => W.get(a).w.length - W.get(b).w.length)
  }
  await trace(p, ids[0], breaks ? { think: 200, per: 110, board } : { think: 700 })
  if (breaks) { r.mark('broke'); await wait(1200); if (await p.locator('#gq-hearts i.on').count() !== 4) throw Error('間に合わず、攻撃を受けた') }
  await wait(400)
  n++
}
r.mark('won')
for (let i = 0; i < 40; i++) { await wait(4200); if (await p.locator('[class*=credit], [class*=roll]').count()) { r.mark('credits'); break } console.log(await advanceShow(p)) }
await wait(14000); r.mark('creditsEnd')
await r.stop(); await r.close()
