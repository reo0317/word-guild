// 2. 霧の配達 → 霧が晴れる → ふだんの配達（ヒント・おしえて・再戦）→ 切手帳・手紙
import { open, wait, tap, tapEl, playDelivery, unsolved, ready, progressUpTo, today, words, advanceShow } from './lib.mjs'
const prog = progressUpTo(12, { gates: [1], quests: 60 })
// 15語を今日が期限に
let k = 0; for (const id of Object.keys(prog.words)) { if (k++ < 15) prog.words[id][1] = today() - 1 }
const r = await open({ progress: prog, seed: 11, suffix: '?guild=1' }); const p = r.p
await wait(4000)
await r.start('s2'); r.mark('fogMap'); await wait(4000)
const intro = p.locator('.gq-fog-intro[open] button, dialog[open] .gq-close, dialog[open] [aria-label="とじる"]').first()
if (await intro.count()) { await wait(2500); await intro.click(); await wait(800) }
await tapEl(p, '#gq-go'); r.mark('fogDelivery')
await playDelivery(p, { think: 650 })
r.mark('fogResult'); await wait(7000)
await tapEl(p, '#gq-guild'); r.mark('clearMap'); await wait(5000)
await tapEl(p, '#gq-go'); r.mark('normal')
await ready(p)
const ids = await unsolved(p)
await playDelivery(p, { help: { [ids[0]]: 'hint', [ids[1]]: 'teach' }, think: 800 })
r.mark('normalResult'); await wait(7000)
await tapEl(p, '#gq-guild'); await wait(2500)
await tapEl(p, '#gq-album'); r.mark('album'); await wait(4000)
await p.mouse.wheel(0, 900); await wait(2500)
await r.stop(); await r.close()
