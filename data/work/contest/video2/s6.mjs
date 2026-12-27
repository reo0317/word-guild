// 6. 2回目の配達：1マス戻る・まちがえる・時間切れの攻撃 → ヒント・おしえて → 再戦 → 結果（切手を押して、次の復習の日を見る） → 地図（助けを借りた語が今日の復習に入る）
import { grid, open, wait, tap, tapEl, ready, route, trace, unsolved, today, words, W } from './lib.mjs'
const t = today(), done = {}
for (const w of words.filter(w => w.shelf === 1).slice(0, 12)) done[w.id] = [3, t + 3, 1, true]
const r = await open({ progress: { v: 1, words: done, rares: {}, quests: 1, lastDay: t, gates: [], settings: { fresh: 4, speech: true } }, seed: 21, suffix: '?guild=1' }); const p = r.p
const near = (a, b) => Math.abs(a % 7 - b % 7) + Math.abs(Math.floor(a / 7) - Math.floor(b / 7)) === 1
// 指を離さずに動かす。pts は通るマスの順（戻りも含む）
async function drag(pts, per = 230) {
  await p.mouse.move(pts[0].x, pts[0].y); await p.mouse.down(); await wait(260)
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], q = pts[k]
    for (let j = 1; j <= 6; j++) { const f = (1 - Math.cos(Math.PI * j / 6)) / 2; await p.mouse.move(a.x + (q.x - a.x) * f, a.y + (q.y - a.y) * f); await wait(per / 6) }
    if (q.stay) await wait(q.stay)
  }
  await wait(280); await p.mouse.up()
}
await wait(4000)
await r.start('s6'); r.mark('map'); await wait(1500)
await tapEl(p, '#gq-go'); await ready(p); r.mark('board'); await wait(900)
{ // 1語目：1マス行き過ぎて、戻って、続きをなぞる
  const id = (await unsolved(p)).sort((a, b) => W.get(b).w.length - W.get(a).w.length)[0], g = await grid(p), path = route(g, W.get(id).w)
  const k = path.length - 2, off = g.find(c => near(c.i, path[k].i) && !path.includes(c))
  r.mark('back'); await drag([...path.slice(0, k + 1), { ...off, stay: 500 }, { ...path[k], stay: 350 }, ...path.slice(k + 1)]); await wait(1900)
}
{ // まちがえてもハートは減らない
  const g = await grid(p), left = (await unsolved(p)).map(id => W.get(id).w.toUpperCase())
  let path = null
  for (const a of g.filter(c => c.i % 7 > 1 && c.i > 6)) for (const b of g.filter(c => near(c.i, a.i))) for (const c of g.filter(c => near(c.i, b.i) && c !== a)) if (!path && !left.some(w => w.startsWith(a.l + b.l)) && b.i === a.i - 1 && c.i === b.i - 7) path = [a, b, c]
  r.mark('wrong'); await drag(path); await wait(1500)
  console.log('誤答のあとのハート', await p.locator('#gq-hearts i.on').count())
}
await p.waitForFunction(() => document.querySelectorAll('#gq-hearts i.on').length < 5, null, { timeout: 20000 }); r.mark('attack')
const attacked = W.get((await p.locator('.gq-clue:not(.solved)').first().getAttribute('data-id'))).w; await wait(3200)
let board = 1
const helped = [] // 助けを借りた語の綴り
const solveAll = async (help = {}) => {
  for (;;) {
    const ids = await unsolved(p); if (!ids.length) break
    const kind = help[ids[0]] ?? help[ids.length]
    if (kind) { helped.push(W.get(ids[0]).w); await wait(500); r.mark(kind); await tap(p, kind === 'hint' ? '#gq-hint' : '#gq-teach'); await wait(700); await tap(p, `.gq-clue[data-id="${ids[0]}"]`); await wait(kind === 'hint' ? 1500 : 2200) }
    await trace(p, ids[0], { think: kind ? 300 : 650, per: 150 }); await wait(500)
  }
}
const nextBoard = async () => { // 次の盤面か、結果の画面が出るまで待つ
  for (let i = 0; i < 100; i++) {
    const s = await p.evaluate(() => document.querySelector('#gq-res') ? 'res' : document.querySelector('#gq-board:not(.entering):not(.crumbling)') && document.querySelector('.gq-clue:not(.solved)') ? 'board' : null)
    if (s) return s; await wait(200)
  }
}
await solveAll()                                  // 攻撃でヒントが開いた語も、自分でなぞる
await nextBoard(); r.mark('board2'); board = 2
await solveAll({ 3: 'hint', 2: 'teach' })
for (; board < 4; board++) { await nextBoard(); await solveAll() }
await nextBoard(); r.mark('revenge'); await solveAll()
await nextBoard(); r.mark('result'); await wait(6000)
// 切手を押すと、次の復習の日が出る：自力で解けた語は3日後、おしえてを使った語は今日
await p.evaluate(() => { const box = document.querySelector('#gq-res'), at = box.scrollTop, to = box.scrollHeight; const t0 = performance.now(); const step = t => { const f = Math.min(1, (t - t0) / 700); box.scrollTop = at + (to - at) * (1 - (1 - f) ** 3); if (f < 1) requestAnimationFrame(step) }; requestAnimationFrame(step) }); await wait(1300)
const taught = helped.at(-1), clean = (await p.locator('.gq-stamp-cell .lbl').allTextContents()).find(w => !helped.includes(w) && w !== attacked)
for (const [name, word] of [['zoomClean', clean], ['zoomHelp', taught]]) {
  await tap(p, `.gq-stamp-cell:has(.lbl:text-is("${word}"))`); r.mark(name); await wait(5200)
  console.log(name, (await p.locator('.gq-zoom-review').textContent()).replace(/\s+/g, ' ')); await tap(p, '.gq-zoom [data-act="close"]'); await wait(700)
}
await tapEl(p, '#gq-guild'); r.mark('map2'); await wait(5500)
await p.screenshot({ path: import.meta.dirname + '/clips/s6-map2.png' })
await r.stop(); await r.close()
