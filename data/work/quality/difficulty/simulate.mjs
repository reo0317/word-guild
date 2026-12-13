// 単位はミリ秒。ゲーム側のファイルは読み込みのみ。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Quest, HEARTS, IDLE_LIMIT, IDLE_LIMIT_BIG } from '../../../../products/word-guild/guild/quest.mjs';
import {
  pickBossBoards,
  bossUnlocked,
  advanceBlanks,
  BOSS_BLANK_LIMIT,
  BOSS_BLANK_INTERVAL,
} from '../../../../products/word-guild/guild/boss.mjs';
import {
  pickSession,
  groupWords,
  isBig,
  SESSION_SIZE,
  INTERVALS,
} from '../../../../products/word-guild/guild/srs.mjs';
import { buildMap, accessibleWords, gateWords } from '../../../../products/word-guild/guild/stages.mjs';
import { rollDaily } from '../../../../products/word-guild/guild/daily.mjs';
import { emptyProgress } from '../../../../products/word-guild/guild/store.mjs';
import { validateWords } from '../../../../products/word-guild/guild/words.mjs';
import { Trace } from '../../../../products/word-guild/guild/trace.mjs';
import { mulberry32 } from '../../../../products/word-guild/guild/rng.mjs';

const data = (name) =>
  JSON.parse(
    readFileSync(new URL('../../../../products/word-guild/data/' + name + '.json', import.meta.url)),
  );
const words = validateWords(data('words'));
const lines = data('story').blank;
const today = 20000;
export const seed = 0x5eeda11;
export const modes = ['通常', '大物入り', '門', '白紙卿', '初配達', '開発対決'];
const bigIndices = words.flatMap((w, i) => (isBig(w) ? [i] : []));
const chapters = Array.from({ length: 6 }, (_, i) => words.flatMap((w, j) => (w.ch === i + 1 ? [j] : [])));

// recall は未出/箱0、箱1〜5。wait はヒント前とヒント後の探索打ち切りの中央値。
export const models = {
  初心者: {
    recall: [0.24, 0.35, 0.48, 0.61, 0.76, 0.88],
    remember: 3200,
    sigma: 0.55,
    wait: [5900, 3300],
    cue: 0.34,
    search: 1.25,
    cell: 420,
    slip: 0.023,
    obscured: 1550,
    confuse: 0.18,
  },
  一般: {
    recall: [0.49, 0.59, 0.72, 0.83, 0.92, 0.97],
    remember: 2250,
    sigma: 0.49,
    wait: [5200, 3000],
    cue: 0.52,
    search: 1,
    cell: 305,
    slip: 0.013,
    obscured: 1100,
    confuse: 0.12,
  },
  上級者: {
    recall: [0.76, 0.84, 0.91, 0.96, 0.985, 0.995],
    remember: 1300,
    sigma: 0.39,
    wait: [3600, 1900],
    cue: 0.73,
    search: 0.66,
    cell: 205,
    slip: 0.005,
    obscured: 650,
    confuse: 0.06,
  },
  最適操作: {
    recall: [1, 1, 1, 1, 1, 1],
    remember: 200,
    sigma: 0,
    wait: [0, 0],
    cue: 1,
    search: 0.12,
    cell: 100,
    slip: 0,
    obscured: 0,
    confuse: 0,
  },
};
export const current = {
  hearts: HEARTS,
  idle: IDLE_LIMIT,
  big: IDLE_LIMIT_BIG,
  interval: BOSS_BLANK_INTERVAL,
  cap: BOSS_BLANK_LIMIT,
  retryBig: false,
  waitScale: 1,
};
export function settings(mode) {
  const common = {
    現行: {},
    心4: { hearts: 4 },
    心6: { hearts: 6 },
    短12: { idle: 12000 },
    短16: { idle: 16000 },
    短18: { idle: 18000 },
    短20: { idle: 20000 },
  };
  const long = { 大20: { big: 20000 }, 大30: { big: 30000 } };
  const boss = {
    短22: { idle: 22000 },
    短24: { idle: 24000 },
    短22白5: { idle: 22000, interval: 5000 },
    遅め短22: { idle: 22000, waitScale: 1.2 },
    白3: { interval: 3000 },
    白5: { interval: 5000 },
    白6: { interval: 6000 },
    上限6: { cap: 6 },
    上限2: { cap: 2 },
    白なし: { cap: 0 },
    短18白5: { idle: 18000, interval: 5000 },
  };
  const retry = { 大再25: { retryBig: true }, 短18大再25: { idle: 18000, retryBig: true } };
  const behavior = {
    全語表示: { immediateTeach: true },
    早め: { waitScale: 0.8 },
    遅め: { waitScale: 1.2 },
    遅め短18: { waitScale: 1.2, idle: 18000 },
  };
  const configs =
    mode === '開発対決'
      ? { 現行: {}, 短18: { idle: 18000 } }
      : {
          ...common,
          ...(['大物入り', '門', '白紙卿'].includes(mode) ? long : {}),
          ...(['大物入り', '門'].includes(mode) ? retry : {}),
          ...(mode === '白紙卿' ? boss : {}),
          ...behavior,
        };
  return Object.entries(configs).map(([name, patch]) => ({ name, ...current, ...patch }));
}

// 各試行を独立に生成。出題、盤面、白紙、語ごとの判断に別々の乱数列を割り当てる。
function stream(key, tag) {
  let x = key;
  for (const c of String(tag)) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return mulberry32(x);
}
function history(count, gates, rand, dev) {
  const p = emptyProgress();
  p.gates = Array.from({ length: gates }, (_, i) => i + 1);
  p.quests = Math.ceil(count / 6);
  for (let i = 0; i < count; i++) {
    const u = rand();
    const box = dev ? 3 : u < 0.02 ? 1 : u < 0.1 ? 2 : u < 0.45 ? 3 : u < 0.8 ? 4 : 5;
    const due = dev ? today + 3 : today + INTERVALS[box] - Math.floor(rand() * (INTERVALS[box] + 2));
    p.words[words[i].id] = { box, seen: dev ? 1 : box + 1, due, restored: true };
  }
  return rollDaily(p, words, today);
}
export function sample(mode, i) {
  const key = (seed + Math.imul(i, 0x9e3779b1) + Math.imul(modes.indexOf(mode), 0x85ebca6b)) >>> 0;
  const rand = stream(key, 'mix');
  const boss = mode === '白紙卿' || mode === '開発対決',
    gate = mode === '門',
    tutorial = mode === '初配達';
  for (let tries = 0; tries < 100; tries++) {
    let ch = (i % 6) + 1;
    const indices = chapters[ch - 1];
    let n = indices[0] + 12 + Math.floor(rand() * (indices.length - 25));
    if (mode === '大物入り') {
      n = bigIndices[Math.floor(rand() * bigIndices.length)];
      ch = words[n].ch;
    } else if (gate) n = indices.at(-1) + 1;
    else if (boss) n = words.length;
    else if (tutorial) {
      n = 0;
      ch = 1;
    }
    const progress = history(n, boss ? 6 : ch - 1, rand, mode === '開発対決');
    const map = buildMap(words, progress, today);
    if (boss) assert(bossUnlocked(progress));
    if (gate) assert.equal(map.wards[ch - 1].gate, 'open');
    const groups = boss
      ? pickBossBoards(words, progress)
      : gate
        ? groupWords(gateWords(words, progress, ch), rand)
        : pickSession(
            accessibleWords(words, map),
            progress,
            today,
            SESSION_SIZE,
            rand,
            progress.settings.fresh,
          );
    const selected = groups.flat();
    assert.equal(selected.length, boss ? 19 : 12);
    if (boss) {
      assert.equal(groups.length, 7);
      assert(isBig(groups[6][0]));
    }
    if (mode === '通常' && selected.some(isBig)) continue;
    if (mode === '大物入り' && !selected.some((w) => w === words[n])) continue;
    return { key, groups, progress, map, gate: gate ? ch : null, boss, tutorial };
  }
  throw Error('条件に合う出題がない ' + mode + ' ' + i);
}

class Variant extends Quest {
  get idleLimit() {
    if (this.config.retryBig && this.isRevenge && this.targetBig) return this.config.big;
    return super.idleLimit === IDLE_LIMIT_BIG ? this.config.big : this.config.idle;
  }
}

// 標準では Quest.advance に白紙処理も委ねる。他の周期・上限では
// 白紙時計だけ外で区切り、1回ごとに実物の advanceBlanks を1周期分呼ぶ。
export function play(s, p, c, { splitClock = false } = {}) {
  const { key, groups, progress, map, gate, boss, tutorial } = s;
  const boardRand = stream(key, 'board');
  const opts = { rand: boardRand, progress, map, today, gate, mode: boss ? 'boss' : 'normal', tutorial };
  const base = c.idle === IDLE_LIMIT && c.big === IDLE_LIMIT_BIG && !c.retryBig;
  const q = base ? new Quest(groups, opts) : new Variant(groups, opts);
  q.config = c;
  q.hearts = c.hearts;
  const native = !splitClock && c.interval === BOSS_BLANK_INTERVAL && c.cap === BOSS_BLANK_LIMIT;
  assert(c.cap <= BOSS_BLANK_LIMIT);
  const r = {
    battle: 0,
    total: 0,
    hint: 0,
    teach: 0,
    miss: 0,
    auto: 0,
    blanks: 0,
    peak: 0,
    hidden: 0,
    damageBig: 0,
    damageRetryBig: 0,
    reachedBig: 0,
    reachedRetryBig: 0,
    bigSolved: 0,
    loss: '',
    where: '',
    last: 0,
  };
  let hold = 0,
    elapsed = 0,
    activity,
    focus;
  function clock(duration, stage, dragging = false) {
    activity = stage;
    let left = Math.round(duration);
    while (left > 0 && q.phase === 'battle') {
      const frozen = tutorial && q.results.size === 0;
      const blanking = boss && !dragging && !hold;
      const external = blanking && !native && q.blanks.cells.length < c.cap;
      const ms = Math.min(
        left,
        hold || Infinity,
        frozen ? Infinity : q.idleLimit - q.idle,
        external ? c.interval - elapsed : Infinity,
      );
      assert(ms > 0);
      r.battle += ms;
      r.total += ms;
      left -= ms;
      hold = Math.max(0, hold - ms);
      const prev = boss ? q.blanks.cells.length : 0;
      if (external && (elapsed += ms) >= c.interval) {
        elapsed = 0;
        q.blanks = advanceBlanks(q.blanks, BOSS_BLANK_INTERVAL, q.letters.length, q.rand);
      }
      const events = q.advance(ms, { blanking: blanking && native });
      if (boss) {
        r.blanks += q.blanks.cells.length - prev;
        r.peak = Math.max(r.peak, q.blanks.cells.length);
      }
      for (const e of events) {
        if (e.type === 'attack') {
          r.auto++;
          if (boss) hold = 400;
          if (isBig(focus.word)) q.isRevenge ? r.damageRetryBig++ : r.damageBig++;
        }
        if (e.type === 'retreat') {
          r.loss = activity;
          r.where = (q.isRevenge ? '再戦' : '本戦') + (isBig(focus.word) ? '大物' : '短語');
          r.last = q.index + 1;
        }
      }
    }
    return q.phase === 'battle';
  }
  function solve(slot) {
    focus = slot;
    const big = isBig(slot.word);
    q.targetBig = big;
    if (big) q.isRevenge ? r.reachedRetryBig++ : r.reachedBig++;
    const path = q.paths[slot.text],
      len = path.length;
    const turns = path.filter((x, i) => i >= 2 && x - path[i - 1] !== path[i - 1] - path[i - 2]).length;
    const distractors = q.letters.filter((l) => l === q.letters[path[0]]).length - 1;
    const tag = (q.isRevenge ? 'R' : 'M') + slot.word.id;
    q.rand = stream(key, 'ink' + tag);
    const rand = stream(key, 'mind' + tag);
    const log = (median, sd) =>
      median * Math.exp(sd * Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()));
    const box = progress.words[slot.word.id]?.box ?? 0;
    const extra = Math.max(0, len - 7);
    let prob = p.recall[box] * (p.slip ? Math.max(0.65, 1 - 0.035 * extra) : 1);
    if (q.isRevenge) prob += 0.65 * (1 - prob);
    let known = rand() < prob;
    const recall = log(p.remember * (1 + 0.05 * extra) * (q.isRevenge ? 0.65 : 1), p.sigma);
    const taught = () => slot.hint === 2;
    const cue = () => slot.hint === 1 || slot.tutorialHint;
    function help(level) {
      if (!clock((q.unsolved.length === 1 ? 430 : 810) * p.search, '支援操作')) return false;
      if (slot.hint < level) {
        if (level === 1) {
          q.hint(slot.word.id);
          r.hint++;
        } else {
          q.teach(slot.word.id);
          r.teach++;
        }
      }
      return true;
    }
    if (!clock(360 * p.search, '読解')) return;
    if (c.immediateTeach && !taught() && !help(2)) return;
    if (!taught()) {
      const budget = log(p.wait[0] * c.waitScale, 0.26);
      if (known) {
        if (!clock(recall, '想起')) return;
      } else {
        if (!cue() && !clock(budget, '想起')) return;
        if (!cue() && !taught() && !help(1)) return;
        if (!taught()) {
          const hiddenFirst = boss && q.blanks.cells.includes(path[0]);
          known = rand() < p.cue * (hiddenFirst ? 0.5 : 1);
          if (
            !clock(known ? log(p.remember * 0.55, p.sigma) : log(p.wait[1] * c.waitScale, 0.26), '頭文字後')
          )
            return;
          if (!known && !taught() && !help(2)) return;
        }
      }
    }
    for (let attempt = 0; attempt < 100; attempt++) {
      if (attempt >= 2 && !taught() && !help(2)) return;
      const plan = taught()
        ? 550 + 95 * len
        : 550 + 170 * len + 110 * turns + (cue() ? 0 : 240 * distractors);
      if (!clock(log(plan * p.search * (attempt ? 0.6 : 1), p.sigma * 0.65), '探索')) return;
      const hidden = () => (boss ? path.filter((k) => q.blanks.cells.includes(k)).length : 0);
      const before = hidden();
      if (before && !clock(before * p.obscured * (taught() ? 0.35 : 1), '白紙確認')) return;
      const count = hidden();
      if (count) r.hidden++;
      const risk =
        1 - (1 - p.slip) ** (len + 0.45 * turns) * (1 - p.confuse * (taught() ? 0.35 : 1)) ** count;
      const mistake = rand() < risk;
      const route = mistake ? path.slice(0, -1) : path;
      const trace = new Trace(q.letters);
      assert(trace.start(1, route[0]));
      for (const cell of route.slice(1)) assert(trace.add(1, cell));
      if (!clock(log(p.cell * (route.length + 0.32 * turns), p.sigma * 0.36), 'なぞり', true)) return;
      const text = trace.finish(1);
      const result = q.answer(text);
      if (result) {
        elapsed = 0;
        if (boss) hold = Math.max(650, route.length * 55 + 220);
        if (isBig(result.word) && !q.isRevenge) r.bigSolved++;
        return;
      }
      assert(mistake);
      r.miss++;
      if (boss && text.length > 1) hold = 400;
      if (!clock(620 * p.search, '誤答後')) return;
    }
    throw Error('再入力上限');
  }
  while (q.phase !== 'finished') {
    assert.equal(q.phase, 'entering');
    hold = elapsed = 0;
    r.total += boss && (q.index === 6 || lines.some((l) => l.ch === q.index + 1)) ? 2800 : 1000;
    q.next();
    if (tutorial && q.index === 0) q.slots[0].tutorialHint = true;
    while (q.phase === 'battle') solve(q.unsolved[0]);
    if (q.phase === 'defeated') {
      r.total += q.isRevenge ? 740 : 560;
      q.rand = boardRand;
      q.next();
    }
  }
  r.win = +!q.outcome.retreated;
  r.hearts = q.hearts;
  r.clean = [...q.results.values()].filter((x) => x === 'clean').length;
  r.stamps = q.restoredIds.size;
  r.perfect = +(r.win && r.clean === groups.flat().length && !q.wrong && !r.auto);
  assert.equal(c.hearts - r.hearts, r.auto);
  assert.equal(r.win, +(r.loss === ''));
  if (gate) assert.equal(q.progress.gates.includes(gate), !!r.win);
  if (boss) assert.equal(q.outcome.firstVictory, !!r.win);
  return r;
}
