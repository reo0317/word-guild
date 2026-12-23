// 7. 白紙卿との対決 → エンディング
import { open, wait, tap, tapEl, ready, unsolved, trace, progressUpTo, advanceShow } from './lib.mjs'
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
  if (n === 0) { await wait(9500); r.mark('blanked') }
  n++
  await trace(p, ids[0], { think: 700 }); await wait(400)
}
r.mark('won')
for (let i = 0; i < 40; i++) { await wait(4200); if (await p.locator('[class*=credit], [class*=roll]').count()) { r.mark('credits'); break } console.log(await advanceShow(p)) }
await wait(14000); r.mark('creditsEnd')
await r.stop(); await r.close()
