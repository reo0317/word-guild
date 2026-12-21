// 3. 一通が届く：最後の語が戻る → 封をする → フウロウが判を押す → 窓に灯 → 紙芝居
import { open, wait, tapEl, playDelivery, progressUpTo, advanceShow, words, today } from './lib.mjs'
const prog = progressUpTo(1, { quests: 2 })
const last = words.filter(w => w.shelf === 1).slice(-3); for (const w of last) delete prog.words[w.id]
const r = await open({ progress: prog, seed: 21, suffix: '?guild=1' }); const p = r.p
await wait(3000); await r.start('s3'); r.mark('map'); await wait(1500)
await tapEl(p, '#gq-go'); r.mark('delivery')
await playDelivery(p, { think: 300 })
r.mark('result')
for (let i = 0; i < 100 && !(await p.locator('.cin-letter').count()); i++) await wait(100)
r.mark('cinema')
for (let i = 0; i < 160 && !(await p.locator('.kami-player[open]').count()); i++) await wait(100)
r.mark('kami'); await wait(4200)
for (let i = 0; i < 6 && await p.locator('.kami-player[open]').count(); i++) { await advanceShow(p); await wait(3600) }
r.mark('after'); await wait(2500)
await r.stop(); await r.close()
