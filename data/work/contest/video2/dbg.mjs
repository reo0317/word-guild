import { open, wait, tap } from './lib.mjs'
const r = await open({ seed: 18 }); const p = r.p
await p.waitForSelector('#kp-start'); await wait(1000)
await tap(p, '#kp-start'); await wait(2000)
console.log(await p.evaluate(() => [...document.querySelectorAll('img')].map(i => [i.src.slice(-30), i.complete, i.naturalWidth, getComputedStyle(i).display, getComputedStyle(i.parentElement).opacity, i.getBoundingClientRect().height])))
await p.mouse.click(195,420); for (const t of [100,500,1500,3000]) { await wait(t); console.log(t, await p.evaluate(() => [...document.querySelectorAll('img')].map(i => [i.src.slice(-20), i.complete, i.naturalWidth, getComputedStyle(i).opacity, getComputedStyle(i.parentElement).opacity, getComputedStyle(i).visibility]))) }
await p.screenshot({ path: 'clips/dbg.png' })
await r.close()
