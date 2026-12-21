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
  for (let y = road.scrollHeight; y > 0; y -= 200) {
    road.scrollTop = y; await frame(); await frame()
    const b = document.querySelector(sel).getBoundingClientRect()
    if (b.width > 70 && b.x > 10 && b.right < 380 && b.y > 330 && b.bottom < 640) return
  }
  
}, house)
await wait(1500)

console.log(JSON.stringify(await p.evaluate(sel => { const h = document.querySelector(sel), b = h.getBoundingClientRect(); const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return [h.dataset.shelf, b.x, b.y, b.width, b.height, document.querySelector('.gq-road').scrollTop, e.outerHTML.slice(0, 200)] }, house)))
await tap(p, house); await wait(1500); await p.screenshot({ path: 'clips/dbg.png' }); await r.close()
