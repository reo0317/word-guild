import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {FLIGHT_MS, SLAM_MS, createFx, flightPoint, fogCurtain, hitAfter, letterGap, stepParticle} from '../products/word-guild/guild/fx.mjs';
import {SFX, scaleNote} from '../products/word-guild/guild/music.mjs';

const read = path => readFile(new URL(`../products/word-guild/${path}`, import.meta.url), 'utf8');

// 描画の命令を受け流す Canvas と、手で進める時計。
function stage(options = {}) {
  const ctx = new Proxy({createRadialGradient: () => ({addColorStop() {}})}, {get: (target, key) => target[key] ?? (() => {}), set: (target, key, value) => (target[key] = value, true)});
  const canvas = {setAttribute() {}, getContext: () => ctx};
  const host = {clientWidth: 390, clientHeight: 844, clientLeft: 0, clientTop: 0, append() {}, getBoundingClientRect: () => ({left: 0, top: 0, width: 390, height: 844})};
  let time = 0, next = null, seed = 1;
  const fx = createFx({document: {createElement: () => canvas}, now: () => time, rand: () => (seed = seed * 16807 % 2147483647) / 2147483647,
    frame: callback => { next = callback; return 1; }, cancel: () => { next = null; }, ...options});
  fx.attach(host);
  const run = ms => { for (const end = time + ms; time < end;) { time += 16; const callback = next; next = null; callback?.(); } };
  return {fx, run, canvas};
}

test('粒は寿命で消え、重さで落ちる', () => {
  const p = {x: 0, y: 0, vx: 10, vy: 0, life: .1, max: .1, grav: 100, drag: 0, rot: 0, spin: 0};
  assert.equal(stepParticle(p, .05), true);
  assert.ok(p.x > 0 && p.y > 0);
  assert.equal(stepParticle(p, .06), false);
});

test('飛ぶ文字は、マスの中心から出て的の中心へ着く', () => {
  const from = {x: 40, y: 700}, to = {x: 200, y: 260};
  assert.deepEqual(flightPoint(from, to, 0), from);
  const end = flightPoint(from, to, 1);
  assert.ok(Math.abs(end.x - to.x) < 1e-6 && Math.abs(end.y - to.y) < 1e-6);
});

test('長い語でも、当たるまで0.5秒を超えない', () => {
  assert.equal(letterGap(1), 0);
  assert.equal(hitAfter(1), FLIGHT_MS);
  for (let n = 2; n <= 16; n++) assert.ok(hitAfter(n) <= 500, `${n}文字で${hitAfter(n)}ms`);
});

test('文字は1字ずつ当たり、最後の1字で1度だけ決まる。終わったら描画を止める', () => {
  const {fx, run} = stage();
  const each = []; let hits = 0;
  fx.throwLetters([..."BOOK"].map((letter, i) => ({x: 30 + i * 50, y: 600, letter})), {x: 200, y: 200}, {onEach: i => each.push(i), onHit: () => hits++});
  assert.equal(hits, 0);
  run(hitAfter(4) + 40);
  assert.deepEqual(each, [0, 1, 2, 3]);
  assert.equal(hits, 1);
  run(200);
  assert.equal(fx.busy, false);
});

test('粒の数には上限があり、時間がたてば空になる', () => {
  const {fx, run} = stage();
  for (let i = 0; i < 20; i++) fx.burst({x: 100, y: 100}, {paper: 30, ink: 20, gold: 20, ring: 40});
  fx.storm({x: 100, y: 100}); fx.shower();
  assert.ok(fx.count <= 220);
  run(4000);
  assert.equal(fx.count, 0);
  assert.equal(fx.busy, false);
});

const HAND = {x: 280, y: 100}, ARENA = {x: 20, y: 56, w: 350, h: 360}, BOARD = {x: 20, y: 450, w: 350, h: 300};

test('白紙卿のため：正解で破ると紙が散り、描画が止まる', () => {
  const {fx, run} = stage();
  assert.equal(fx.charging, false);
  for (let k = .05; k < 1; k += .05) { fx.gather(HAND, k, ARENA); run(32); }
  assert.equal(fx.charging, true);
  assert.equal(fx.count, 0, '集めている間は、まだ粒にしない');
  fx.release();
  assert.equal(fx.charging, false);
  assert.ok(fx.count > 20);
  run(2500);
  assert.equal(fx.busy, false);
  fx.release(); // 集めていないときは何もしない
  assert.equal(fx.count, 0);
});

test('白紙卿の攻撃：白紙が盤面に当たると1度だけ砕け、描画が止まる', () => {
  const {fx, run} = stage();
  fx.gather(HAND, 1, ARENA);
  assert.equal(fx.slam(HAND, BOARD), SLAM_MS);
  assert.equal(fx.charging, false);
  const thrown = fx.count;
  run(SLAM_MS + 32);
  assert.ok(fx.count > thrown);
  run(3000);
  assert.equal(fx.count, 0);
  assert.equal(fx.busy, false);
});

test('動きを減らす設定では描かず、当たった合図だけをすぐ返す', () => {
  const {fx} = stage({reduced: () => true});
  let hits = 0;
  fx.throwLetters([{x: 1, y: 1, letter: 'A'}], {x: 2, y: 2}, {onHit: () => hits++});
  fx.burst({x: 1, y: 1}, {paper: 9, ring: 9}); fx.storm({x: 1, y: 1}); fx.shower();
  fx.gather(HAND, .5, ARENA);
  assert.equal(fx.slam(HAND, BOARD), 0, '待たずに、すぐ攻撃が決まる');
  assert.equal(hits, 1);
  assert.equal(fx.count, 0);
  assert.equal(fx.busy, false);
  let changed = 0;
  fogCurtain({animate() {}}, () => changed++, {reduced: true});
  fogCurtain({}, () => changed++); // animate が無い環境でも、画面はかわる
  assert.equal(changed, 2);
});

test('隠れた所や無い要素からは粒を出さない', () => {
  const {fx} = stage();
  assert.equal(fx.center(null), null);
  assert.equal(fx.center({getBoundingClientRect: () => ({width: 0})}), null);
  fx.burst(null, {paper: 10});
  assert.equal(fx.count, 0);
});

test('画面で鳴らす効果音は、すべて用意してある', async () => {
  const used = [...(await read('guild/view.mjs')).matchAll(/sfx\('([a-z]+)'/g)].map(match => match[1]);
  assert.ok(used.length > 10);
  for (const name of used) assert.ok(SFX.includes(name), name);
});

test('なぞる音は、曲の音階の上を1段ずつ上がる', () => {
  for (const scene of ['delivery', 'big', 'rare', 'boss', 'なし']) {
    const notes = Array.from({length: 12}, (_, step) => scaleNote(scene, step));
    assert.ok(notes.every(Number.isFinite), scene);
    assert.ok(notes.every((note, i) => !i || note >= notes[i - 1]), scene);
  }
});

test('動きを減らす設定では、戦いの演出の動きを止める', async () => {
  const css = await read('style.css');
  const tail = css.slice(css.lastIndexOf('@media(prefers-reduced-motion:reduce)'));
  for (const name of ['.gq-fx', '.gq-veil', '.gq-big-band', '.gq-mon-live', '.gq-finale', '.gq-boss-seals i.fresh', '.gq-boss-portrait.throwing>img', '.gq-tense .gq-boss-portrait>img']) assert.ok(tail.includes(name), name);
});
