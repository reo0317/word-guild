// 自動で配達を遊ぶ：盤面の語を words.json から引き、縦横に隣り合う道を探してマウスでなぞる。
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const [,, URL, D, PROG = '', LIMIT = '60'] = process.argv;
const b = await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, recordVideo: { dir: D, size: { width: 780, height: 1688 } } });
const p = await ctx.newPage();
p.on('pageerror', e => console.log('ERR', e.message));
if (PROG) await p.addInitScript(s => localStorage.setItem('wordGuild.progress.v1', s), PROG);
globalThis.__T0 = Date.now(); await p.goto(URL); await p.waitForTimeout(3500);
const shot = async () => {};
const text = async () => (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 160);
const dict = await p.evaluate(async () => {
  const out = {};
  for (const f of ['data/words.json', 'data/rare.json']) {
    try { const j = await (await fetch(f)).json(); for (const w of (Array.isArray(j) ? j : (j.words ?? j.rares ?? []))) out[w.id] = w.w; } catch {}
  }
  return out;
});
async function solveOnce() {
  const info = await p.evaluate(() => ({
    ids: [...document.querySelectorAll('.gq-mon[data-id]')].filter(e => !e.classList.contains('done') && !e.classList.contains('solved')).map(e => e.dataset.id),
    cells: [...document.querySelectorAll('.gq-cell')].map(e => { const r = e.getBoundingClientRect(); return {i: +e.dataset.cell, l: e.textContent.trim(), x: r.x + r.width / 2, y: r.y + r.height / 2}; }),
  }));
  if (!info.cells.length) return false;
  const grid = {}; for (const c of info.cells) grid[c.i] = c;
  for (const id of info.ids) {
    const word = (dict[id] ?? '').toUpperCase().replace(/[^A-Z]/g, '');
    if (!word) continue;
    const path = find(word, grid);
    if (!path) continue;
    const pts = path.map(i => grid[i]);
    await p.mouse.move(pts[0].x, pts[0].y); await p.mouse.down();
    for (const q of pts.slice(1)) { await p.mouse.move(q.x, q.y, { steps: 6 }); await p.waitForTimeout(90); }
    await p.mouse.up(); await p.waitForTimeout(900);
    return true;
  }
  return false;
}
function find(word, grid) {
  const adj = (a, b) => Math.abs(a % 7 - b % 7) + Math.abs(Math.floor(a / 7) - Math.floor(b / 7)) === 1;
  const go = (path) => {
    if (path.length === word.length) return path;
    for (const k of Object.keys(grid)) { const i = +k;
      if (path.includes(i) || grid[i].l !== word[path.length] || !adj(path.at(-1), i)) continue;
      const r = go([...path, i]); if (r) return r; }
    return null;
  };
  for (const k of Object.keys(grid)) if (grid[k].l === word[0]) { const r = go([+k]); if (r) return r; }
  return null;
}
export { };
globalThis.__play = { p, shot, text, solveOnce };
const steps = +LIMIT; const T0 = globalThis.__T0; let last = '';
const log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
for (let i = 0; i < steps; i++) {
  const t = await text();
  const screen = await p.evaluate(() => (document.querySelector('#view')?.className ?? '') + (document.querySelector('.gq-night, #view.gq-night') ? ' NIGHTBOARD' : ''));
  const kami = await p.locator('.kami-frame, .kami-caption').count(); const cine = await p.locator('.gq-cinema-host').count();
  if (screen + kami + cine !== last) { log('SCREEN', screen, kami ? 'KAMI' : '', cine ? 'CINEMA' : '', '|', t.slice(0, 90)); last = screen + kami + cine; await shot('s' + i); }
  if (cine && !kami) { await p.waitForTimeout(1500); if (await p.locator('.cin-hint').count()) { await p.waitForTimeout(1500); await p.mouse.click(195, 420); } continue; }
  if (kami) { await p.waitForTimeout(2600); await p.click('.kami-caption', {timeout: 2000}).catch(() => {}); continue; }
  if (await p.locator('#gq-night').count() && !(await p.locator('.gq-cell').count())) { await p.waitForTimeout(1500); log('NIGHT button'); await shot('nightbtn'); await p.click('#gq-night', {timeout: 2000}).catch(() => {}); await p.waitForTimeout(1500); continue; }
  if (screen.includes('NIGHTBOARD')) globalThis.__nightSeen = true;
  if (globalThis.__nightSeen && screen.includes('gq-result')) globalThis.__nightDone = true;
  if (screen.includes('NIGHTBOARD') && !globalThis.__nightWait) { globalThis.__nightWait = 1; await p.waitForTimeout(3500); }
  if (globalThis.__nightDone && screen.includes('gq-result')) {
    await p.waitForTimeout(5000); log('END-RESULT');
    await p.click('#gq-again', {timeout: 3000}).catch(() => {}); await p.waitForTimeout(3500); log('MAP');
    await p.locator('#gq-album').evaluate(e => e.click()); await p.waitForTimeout(4000); log('ALBUM');
    await p.mouse.wheel(0, 900); await p.waitForTimeout(2500);
    await p.locator('.gq-album-back, [data-act="back"]').first().evaluate(e => e.click()).catch(() => {}); await p.waitForTimeout(2500);
    await p.locator('.gq-lamp-node[data-shelf="1"]').evaluate(e => e.click()).catch(() => {}); await p.waitForTimeout(2500); log('LETTER');
    await p.locator('.gq-pop [data-act="kami"]').evaluate(e => e.click()).catch(() => log('nokami')); await p.waitForTimeout(3000); log('KAMI-SHADOW');
    for (let k = 0; k < 5; k++) { await p.click('.kami-caption', {timeout: 2000}).catch(() => {}); await p.waitForTimeout(2600); }
    log('END'); break;
  }
  if (await p.locator('#gq-again').count() && !(await p.locator('.gq-cell').count())) { await p.waitForTimeout(1500); await p.click('#gq-again', {timeout: 2000}).catch(() => {}); await p.waitForTimeout(1500); continue; }
  if (await p.locator('text=配達に出る').count()) { await p.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.includes('配達に出る'))?.click()); await p.waitForTimeout(2000); continue; }
  if (await p.locator('#kp-start').count()) { await p.waitForTimeout(2500); await p.click('#kp-start'); await p.waitForTimeout(1500); continue; }
  if (await p.locator('.kp-opening').count()) { await p.waitForTimeout(2800); await p.click('#kp-next'); await p.waitForTimeout(600); continue; }
  const ok = await solveOnce();
  if (!ok) { await p.waitForTimeout(1200); }
}
await ctx.close(); await b.close();
