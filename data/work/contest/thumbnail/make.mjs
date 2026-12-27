// サムネイルを書き出す：node make.mjs [出力.jpg] [倍率]
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const D = new URL('.', import.meta.url), out = process.argv[2] ?? new URL('../霧晴れ郵便局_サムネイル.jpg', D).pathname, scale = Number(process.argv[3] ?? 2)
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale })
await p.goto(new URL('index.html', D).href); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400)
await p.screenshot({ path: decodeURIComponent(out), type: out.endsWith('.png') ? 'png' : 'jpeg', ...(out.endsWith('.png') ? {} : { quality: 93 }) }); await b.close()
