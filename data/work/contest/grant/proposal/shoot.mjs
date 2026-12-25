// 画面イメージ（mock.html）と表紙の絵（cover.html）を img/ に書き出す。使い方：node shoot.mjs
import {chromium} from '/opt/node22/lib/node_modules/playwright/index.mjs';
const here = new URL('.', import.meta.url).pathname, browser = await chromium.launch(), page = await browser.newPage({viewport: {width: 1700, height: 1760}, deviceScaleFactor: 2});
for (const [file, find] of [['mock.html', '.s'], ['cover.html', '#cover']]) {
  await page.goto(`file://${here}${file}`); await page.waitForTimeout(800);
  for (const box of await page.locator(find).all()) await box.screenshot({path: `${here}img/${await box.getAttribute('id')}.jpg`, type: 'jpeg', quality: 86});
}
await browser.close();
