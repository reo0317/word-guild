// 4. 区の門を開ける → 門の配達 → 門が開く演出
import { open, wait, tapEl, playDelivery, progressUpTo, advanceShow } from './lib.mjs'
const prog = progressUpTo(6, { gates: [], quests: 40 })
const r = await open({ progress: prog, seed: 3, suffix: '?guild=1' }); const p = r.p
await wait(4000)
console.log('gate buttons', await p.locator('[data-gate]').count())
await r.start('s4'); r.mark('map'); await wait(3000)
await tapEl(p, '[data-gate="1"]'); r.mark('gateTap'); await wait(1500)
for (let i = 0; i < 6 && !(await p.locator('#gq-board').count()); i++) { await advanceShow(p); await wait(2500) }
r.mark('gateBattle')
await playDelivery(p, { think: 650 })
r.mark('gateResult')
for (let i = 0; i < 12; i++) { await wait(3000); if (await p.locator('.gq-map, #gq-go, #gq-board:not(.crumbling)').count()) break; console.log(await advanceShow(p)) }
await wait(4000)
await r.stop(); await r.close()
