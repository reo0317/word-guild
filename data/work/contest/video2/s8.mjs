// 8. 終わりの題名：タイトル画面をしばらく映す（結末やスタッフロールは見せない）
import { open, wait } from './lib.mjs'
const r = await open({ seed: 18 })
await r.p.waitForSelector('#kp-start'); await wait(1500)
await r.start('s8'); r.mark('title'); await wait(11000)
await r.stop(); await r.close()
