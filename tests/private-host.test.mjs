import test from 'node:test';
import assert from 'node:assert/strict';
import {createSave, createArt} from '../tools/private/host.mjs';
import {packBytes} from '../tools/private/pack.mjs';

const enc = text => new TextEncoder().encode(text);

const KEY = 'wordGuild.progress.v1';
const save = (quests, tag = '') => JSON.stringify({v: 1, words: {}, quests, tag});
function device() {
  const data = new Map();
  return {data, getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, String(v)); }, removeItem: k => { data.delete(k); }};
}
function server() {
  const s = {body: null, old: null, down: false};
  s.cloud = {read: async () => { if (s.down) throw new Error('down'); return s.body && structuredClone(s.body); },
    write: async body => { if (s.down) throw new Error('down'); s.body = structuredClone(body); }, keep: async body => { s.old = structuredClone(body); }};
  return s;
}
let clock = 1000;
const boot = (local, s, extra = {}) => createSave({local, cloud: s.cloud, now: () => ++clock, later: () => {}, ...extra});

test('端末の保存が消えても、写しから記録が戻る', async () => {
  const s = server();
  const first = boot(device(), s);
  assert.equal(await first.link(), false);
  first.storage.setItem(KEY, save(3));
  await first.flush();
  assert.equal(s.body.items[KEY], save(3));
  const second = boot(device(), s);
  assert.equal(await second.link(), true);
  assert.equal(second.storage.getItem(KEY), save(3));
});

test('写せないまま閉じた記録は、次に開いたとき写し直す', async () => {
  const s = server(), local = device();
  const first = boot(local, s);
  await first.link();
  first.storage.setItem(KEY, save(1));
  await first.flush();
  s.down = true;
  first.storage.setItem(KEY, save(2));
  await first.flush();
  s.down = false;
  const second = boot(local, s);
  assert.equal(await second.link(), false);
  await second.flush();
  assert.equal(s.body.items[KEY], save(2));
  assert.equal(second.storage.getItem(KEY), save(2));
});

test('つながる前に最初から遊びはじめても、前の記録を消さない', async () => {
  const s = server();
  s.body = {at: 5, items: {[KEY]: save(40)}};
  const fresh = boot(device(), s);
  fresh.storage.setItem(KEY, save(1)); // 読めないうちに始めた
  assert.equal(await fresh.link(), true);
  assert.equal(fresh.storage.getItem(KEY), save(40));
  assert.equal(s.old.items[KEY], save(1), '使わなかった方も控えに残る');
});

test('別の端末で進んだときは新しい方、読めないときは上書きしない', async () => {
  const s = server(), phone = device();
  const a = boot(phone, s);
  await a.link(); a.storage.setItem(KEY, save(1)); await a.flush();
  const pc = boot(device(), s);
  await pc.link(); pc.storage.setItem(KEY, save(2)); await pc.flush();
  const again = boot(phone, s);
  assert.equal(await again.link(), true);
  assert.equal(again.storage.getItem(KEY), save(2));
  s.down = true;
  const offline = boot(device(), s);
  await assert.rejects(offline.link());
  offline.storage.setItem(KEY, save(0));
  s.down = false;
  await offline.flush();
  assert.equal(s.body.items[KEY], save(2));
});

test('localStorage が使えなくても、起動中の記録と写しは残る', async () => {
  const s = server();
  const broken = {getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); }};
  const game = boot(broken, s);
  await game.link();
  game.storage.setItem(KEY, save(9));
  assert.equal(game.storage.getItem(KEY), save(9));
  await game.flush();
  assert.equal(s.body.items[KEY], save(9));
});

test('束の絵：届くまで仮の絵、届いたら切り出した絵。失敗したら次にまた読む', async () => {
  let calls = 0, fail = true;
  const fetcher = async () => { calls++; if (fail) { fail = false; return {ok: false}; } return {ok: true, arrayBuffer: async () => packBytes([['word/x', enc('aa')], ['word/y', enc('bbb')]]).buffer}; };
  const art = createArt({index: {0: ['word/x', 'word/y']}, fetcher, toUrl: async bytes => `url:${new TextDecoder().decode(bytes)}`});
  assert.match(art.now('art/word/y.webp'), /^data:image\/gif.*art\/word\/y\.webp$/);
  assert.equal(art.now('art/ward-1.webp'), 'art/ward-1.webp');
  assert.equal(await art.url('https://a.test/art/word/y.webp'), 'url:bbb');
  assert.equal(art.now('art/word/x.webp'), 'url:aa');
  assert.equal(calls, 2);
});
