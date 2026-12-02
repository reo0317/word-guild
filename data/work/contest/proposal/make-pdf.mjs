import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const b = await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
const p = await b.newPage();
await p.goto('file://' + process.argv[2]); await p.waitForTimeout(1500);
await p.pdf({ path: process.argv[3], format: 'A4', landscape: true, printBackground: true, preferCSSPageSize: true });
await p.setViewportSize({ width: 1123, height: 794 });
const n = await p.locator('.page').count();
for (let i = 0; i < n; i++) await p.locator('.page').nth(i).screenshot({ path: `${process.argv[4]}-${i + 1}.png` });
await b.close();
