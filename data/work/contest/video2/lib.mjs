// 応募用プレイ動画の録画部品。CDP の screencast で実時間のコマを撮り、時刻つきで保存する。
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'
export const URL0 = 'http://localhost:8018/products/word-guild/index.html'
const G = '/home/user/word-guild/products/word-guild/data/'
const all = [...JSON.parse(fs.readFileSync(G + 'words.json', 'utf8')), ...JSON.parse(fs.readFileSync(G + 'rare.json', 'utf8'))]
export const W = new Map(all.map(w => [w.id, w]))
export const words = JSON.parse(fs.readFileSync(G + 'words.json', 'utf8'))
export const wait = ms => new Promise(r => setTimeout(r, ms))

export async function open({ progress = null, seed = 7, suffix = '', today = null } = {}) {
  // 端末の倍率は起動の引数で2倍にする（viewport で指定すると、コマが390x844に縮んでぼやける）
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=2', '--window-size=390,844'] })
  const ctx = await b.newContext({ viewport: null, hasTouch: true, serviceWorkers: 'block', locale: 'ja-JP' })
  const p = await ctx.newPage()
  p.setDefaultTimeout(30000)
  p.on('pageerror', e => console.log('pageerror', e.message))
  await p.addInitScript(({ progress, seed }) => {
    localStorage.setItem('kiriharePost.sound', 'on')
    // ゲームの出す音（曲と効果音）をそのまま録る
    const Native = window.AudioContext
    window.AudioContext = class extends Native { constructor(...a) { super(...a); window.__ctx = this; window.__tap = this.createMediaStreamDestination() } }
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (to, ...a) { if (to === this.context.destination && window.__tap) connect.call(this, window.__tap); return connect.call(this, to, ...a) }
    window.__recStart = () => new Promise(ok => { const m = window.__mr = new MediaRecorder(window.__tap.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 }); window.__chunks = []; m.ondataavailable = e => window.__chunks.push(e.data); m.onstart = () => ok(Date.now() / 1000); m.start(1000) })
    window.__recStop = () => new Promise(ok => { const m = window.__mr; m.onstop = () => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(new Blob(window.__chunks)) }; m.stop() })
    if (progress && !sessionStorage.getItem('seeded')) { localStorage.setItem('wordGuild.progress.v1', JSON.stringify(progress)); sessionStorage.setItem('seeded', '1') }
    let s = seed >>> 0
    Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    addEventListener('DOMContentLoaded', () => {
      const dot = document.createElement('div')
      dot.style.cssText = 'display:none;position:fixed;z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);width:34px;height:34px;border-radius:50%;border:3px solid white;box-shadow:0 0 0 2.5px #e53f23,0 2px 7px 3px #28130070'
      document.body.append(dot)
      // 録画用：画面の全体を毎フレーム描き直させる。小さい点だけだと、魔物の動きが止まった所で
      // screencast が「動く範囲」を探し直し、0.27秒ずつコマが抜ける。色の変化は目に見えない大きさ。
      const tick = document.createElement('div')
      tick.style.cssText = 'position:fixed;inset:0;z-index:2147483646;pointer-events:none;background:#808080;animation:rec-tick .5s linear infinite alternate'
      const st = document.createElement('style'); st.textContent = '@keyframes rec-tick{from{opacity:.004}to{opacity:.012}}'
      document.head.append(st); document.body.append(tick)
      const mv = e => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px' }
      addEventListener('pointerdown', e => { if (!e.isTrusted) return; mv(e); dot.style.display = 'block' }, true) // 音を出すための合図では輪を出さない
      addEventListener('pointermove', e => { if (e.buttons) mv(e) }, true)
      for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { dot.style.display = 'none' }, true)
    })
  }, { progress, seed })
  const cdp = await ctx.newCDPSession(p)
  let frames = [], dir = null, events = [], audioT = 0
  cdp.on('Page.screencastFrame', async f => {
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
    if (!dir) return
    const file = path.join(dir, String(frames.length).padStart(6, '0') + '.jpg')
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'))
    frames.push({ file, t: f.metadata.timestamp })
  })
  const rec = {
    p, b, cdp,
    async start(name) {
      dir = path.join(import.meta.dirname, 'clips', name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
      frames = []; events = []
      // 音を出せる状態にしてから録り始める（タイトルからでも曲が鳴る）
      await p.evaluate(() => document.dispatchEvent(new Event('pointerdown'))); await wait(1200)
      audioT = await p.evaluate(() => window.__recStart())
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 })
    },
    mark(label) { events.push({ label, t: Date.now() / 1000 }) },
    async stop() {
      events.push({ label: 'end', t: Date.now() / 1000 })
      await cdp.send('Page.stopScreencast'); await wait(300)
      fs.writeFileSync(path.join(dir, 'audio.webm'), Buffer.from(await p.evaluate(() => window.__recStop()), 'base64'))
      fs.writeFileSync(path.join(dir, 'frames.json'), JSON.stringify({ frames, events, audioT }))
      const d = dir; dir = null; return d
    },
    async close() { await b.close() },
  }
  // 画像を先に読んで HTTP キャッシュを温める（録画中に絵が白く抜けないように）
  const warmProg = {v: 1, words: Object.fromEntries(words.slice(0, 300).map(w => [w.id, [3, 99999, 2, true]])), quests: 30, lastDay: 1, gates: [1]}
  await p.goto(URL0 + '?guild=1'); await p.evaluate(s => localStorage.setItem('wordGuild.progress.v1', s), JSON.stringify(warmProg))
  await p.goto(URL0 + '?guild=1'); await wait(5000)
  await p.evaluate(async () => { for (const f of ['art/key-visual.webp', 'art/open-2.webp', 'art/open-3.webp']) await fetch(f) })
  await p.evaluate(s => { localStorage.clear(); localStorage.setItem('kiriharePost.sound', 'on'); if (s) localStorage.setItem('wordGuild.progress.v1', s) }, progress ? JSON.stringify(progress) : '')
  await p.goto(URL0 + suffix)
  return rec
}

export async function grid(p) {
  return p.locator('.gq-cell').evaluateAll(es => es.map(e => { const r = e.getBoundingClientRect(); return { i: +e.dataset.cell, l: (e.querySelector('.letter')?.textContent ?? e.textContent).trim(), x: r.x + r.width / 2, y: r.y + r.height / 2 } }))
}
export function route(g, word) {
  word = word.normalize('NFD').toUpperCase().replace(/[^A-Z]/g, '')
  const find = a => {
    if (a.length === word.length) return a
    const j = a.at(-1)
    for (const { i, l } of g) if (l === word[a.length] && !a.includes(i) && (!a.length || Math.abs(i % 7 - j % 7) + Math.abs(Math.floor(i / 7) - Math.floor(j / 7)) === 1)) { const v = find([...a, i]); if (v) return v }
  }
  const r = find([]); if (!r) throw Error('no route ' + word)
  return r.map(i => g[i])
}
// 人がなぞる速さで。手前で少し考える。
// board：消える前に覚えておいた盤面（白紙卿で、消えたマスもなぞるとき）
export async function trace(p, id, { think = 900, per = 170, board = null } = {}) {
  await wait(think)
  const pts = route(board ?? await grid(p), W.get(id).w)
  await p.mouse.move(pts[0].x, pts[0].y); await p.mouse.down(); await wait(220)
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], q = pts[k]
    for (let j = 1; j <= 6; j++) { const f = (1 - Math.cos(Math.PI * j / 6)) / 2; await p.mouse.move(a.x + (q.x - a.x) * f, a.y + (q.y - a.y) * f); await wait(per / 6) }
  }
  await wait(250); await p.mouse.up()
}
export const unsolved = p => p.locator('.gq-clue:not(.solved)').evaluateAll(es => es.map(e => e.dataset.id))
export const ready = p => p.waitForSelector('#gq-board:not(.entering):not(.crumbling)', { timeout: 60000 })
export async function tap(p, sel, hold = 160) {
  let r = null; for (let i = 0; i < 30 && !r; i++) { r = await p.locator(sel).first().boundingBox({ timeout: 1000 }).catch(() => null); if (!r) await wait(200) }
  await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await wait(hold); await p.mouse.up()
}
// 配達を最後まで（再戦を含む）。opts.help = {id: 'hint'|'teach'}
export async function playDelivery(p, { help = {}, think = 900, night = think } = {}) {
  await p.waitForSelector('#gq-board', { timeout: 15000 }).catch(() => {})
  for (let guard = 0; guard < 40; guard++) {
    let res = null
    for (let t = 0; t < 300 && !res; t++) {
      res = await p.evaluate(() => document.querySelector('#gq-board:not(.entering):not(.crumbling)') ? 'board'
        : (document.querySelector('#gq-res, .cin-gate, .kami-player[open], .gq-ending') || !document.querySelector('#gq-board')) ? 'res' : null)
      if (!res) await wait(200)
    }
    if (res !== 'board') return
    const ids = await unsolved(p)
    if (!ids.length) { await wait(300); continue }
    const id = ids[0]
    if (help[id]) {
      const kind = help[id]; delete help[id]
      await wait(800); await tap(p, kind === 'hint' ? '#gq-hint' : '#gq-teach'); await wait(700)
      await tap(p, `.gq-clue[data-id="${id}"]`); await wait(1800)
    }
    await trace(p, id, { think: await p.locator('.gq-night').count() ? night : think })  // 夜の盤面は曲を聞かせる
    await wait(500)
  }
}

export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)
// shelves 以下の棚の語を、指定の箱・期限で取り戻し済みにした進捗
export function progressUpTo(maxShelf, { box = 3, due = 5, gates = [], quests = 100, extra = {} } = {}) {
  const t = today(), w = {}
  for (const x of words) if (x.shelf <= maxShelf) w[x.id] = [box, t + due, 2, true]
  return { v: 1, words: w, rares: {}, quests, lastDay: t - 1, gates, settings: { fresh: 4, speech: true }, ...extra }
}
export async function tapEl(p, sel, hold = 160) {
  await p.locator(sel).first().scrollIntoViewIfNeeded(); await wait(400); await tap(p, sel, hold)
}
// 紙芝居・演出を1つ送る（紙芝居はカードの右寄りを押す）
export async function advanceShow(p) {
  const fig = p.locator('.kami-player[open] figure').first()
  if (await fig.count()) { const b = await fig.boundingBox(); if (b) { await p.mouse.click(b.x + b.width * 0.7, b.y + b.height * 0.5); return 'kami' } }
  await p.mouse.click(195, 420); return 'screen'
}
