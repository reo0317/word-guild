// 5. 手紙のそろった家 → 夜の再配達（まれびと）→ 手紙一覧 → 紙芝居
import { open, wait, tap, tapEl, playDelivery, progressUpTo, advanceShow } from './lib.mjs'
const prog = progressUpTo(12, { gates: [1], quests: 70, due: 9 })
const r = await open({ progress: prog, seed: 5, suffix: '?guild=1' }); const p = r.p
await wait(4000)
const house = '[data-shelf]:has(.gq-visitor)'
console.log('visitor houses', await p.locator(house).count())
// まれびとの来る家は日替わり。録る前に、その家を画面の中ほどへ
await p.evaluate(async sel => {
  const road = document.querySelector('.gq-road'), frame = () => new Promise(requestAnimationFrame)
  for (let y = road.scrollHeight; y > 0; y -= 80) {
    road.scrollTop = y; await frame(); await frame()
    const h = document.querySelector(sel), b = h.getBoundingClientRect()
    if (b.width > 85 && b.bottom < 690 && h.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))) return
  }
  throw Error('家が見つからない')
}, house)
await wait(1500)
await r.start('s5'); r.mark('map'); await wait(1500)
await wait(1500); await tap(p, house); r.mark('house'); await wait(4500)
await tapEl(p, '#gq-return'); r.mark('night')
await playDelivery(p, { think: 750, night: 11000 })
r.mark('nightResult'); await wait(8000)
for (let i = 0; i < 4 && !(await p.locator('#gq-guild, #gq-again').count()); i++) { await advanceShow(p); await wait(2500) }
await tapEl(p, '#gq-again'); r.mark('map2'); await wait(3000)
await tapEl(p, '#gq-letters'); r.mark('letters'); await wait(3500)
await p.mouse.wheel(0, 500); await wait(2000)
const kami = p.locator('[data-act="kami"]').first()
console.log('kami buttons', await p.locator('[data-act="kami"]').count())
if (await kami.count()) {
  await kami.scrollIntoViewIfNeeded(); await wait(800); await kami.click(); r.mark('kami'); await wait(4000)
  for (let i = 0; i < 4; i++) { await advanceShow(p); await wait(4500) }
}
await r.stop(); await r.close()
