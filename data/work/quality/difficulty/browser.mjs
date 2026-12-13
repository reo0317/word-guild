import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

const browser = await chromium
  .launch()
  .catch(() => chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }));
try {
  const viewport = { width: 390, height: 844 };
  const page = await browser.newPage({ viewport, serviceWorkers: 'block', reducedMotion: 'no-preference' });
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const allowed =
      url.origin === 'http://localhost:8018' &&
      /^\/products\/word-guild\/(?:guild\/|data\/|art\/|[^/]+$)/.test(url.pathname);
    return allowed ? route.continue() : route.abort();
  });
  await page.addInitScript(() => localStorage.setItem('kiriharePost.sound', 'off'));
  await page.goto('http://localhost:8018/products/word-guild/index.html?dev=1#boss');
  await page.waitForSelector('#gq-teach:enabled');
  const records = [];
  const start = await page.evaluate(() => performance.now());
  async function read(action) {
    const r = await page.evaluate(() => ({
      now: performance.now(),
      label: document.querySelector('#gq-label').textContent,
      hearts: document.querySelector('#gq-hearts').getAttribute('aria-label'),
      cells: document.querySelectorAll('.gq-cell').length,
      blanks: document.querySelectorAll('.gq-cell.blank').length,
      solved: document.querySelectorAll('.gq-clue.solved').length,
    }));
    records.push({ action, ms: Math.round(r.now - start), ...r, now: undefined });
    return r;
  }
  assert.equal((await read('開始')).cells, 42);
  await page.click('#gq-teach');
  await page.locator('.gq-clue.pickable').first().click();
  const points = await page.locator('.gq-cell.hint-route').evaluateAll((cells) =>
    cells
      .map((c) => {
        const b = c.getBoundingClientRect();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2, n: Number(c.style.getPropertyValue('--n')) };
      })
      .sort((a, b) => a.n - b.n),
  );
  assert.ok(points.length > 1);
  await page.waitForSelector('.gq-cell.blank');
  assert.equal((await read('白紙出現')).blanks, 1);
  await page.mouse.move(points[0].x, points[0].y);
  await page.mouse.down();
  await page.waitForTimeout(4300);
  assert.equal((await read('始点を4.3秒押したまま')).blanks, 1);
  for (const p of points.slice(1)) await page.mouse.move(p.x, p.y);
  await page.mouse.up();
  const solved = await read('おしえての経路を正解');
  assert.equal(solved.solved, 1);
  assert.equal(solved.blanks, 0);
  await page.waitForSelector('#gq-hearts .off');
  assert.match((await read('次の正解なしでハート減少')).hearts, /中 4 個/);
  assert.equal(await page.evaluate(() => localStorage.getItem('wordGuild.progress.v1')), null);
  const output = { browser: browser.version(), viewport, routeLength: points.length, records };
  console.log(output);
  writeFileSync(new URL('./browser.json', import.meta.url), JSON.stringify(output, null, 2) + '\n');
} finally {
  await browser.close();
}
