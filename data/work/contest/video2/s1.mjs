// 1. はじめて遊ぶ：タイトル → オープニング → 最初の配達 → 結果と手紙 → 紙芝居 → 地図
import { open, wait, tap, playDelivery, unsolved, ready } from './lib.mjs'
const r = await open({ seed: 18 })
const p = r.p
await p.waitForSelector('#kp-start'); await wait(1500)
await r.start('s1')
r.mark('title'); await wait(3500)
await tap(p, '#kp-start'); r.mark('opening')
for (let i = 0; i < 3; i++) { await wait(3800); await p.mouse.click(195, 420) }
await ready(p); r.mark('board')
const first = await unsolved(p)
await playDelivery(p, { help: { [first[2]]: 'hint' } })
r.mark('result'); await wait(9000)
await p.locator('#gq-paper').evaluate(e => e.scrollBy(0, 0)).catch(() => {})
const next = await p.locator('#gq-again, #gq-guild').first().getAttribute('id')
console.log('next button', next)
await tap(p, '#gq-guild'); r.mark('afterResult'); await wait(12000)
await r.stop(); await r.close()
