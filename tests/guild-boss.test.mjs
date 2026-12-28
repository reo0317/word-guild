import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {BOSS_RULE, advanceBlanks, bossUnlocked, emptyBlanks, guardGroups, guardRule, pickBossBoards} from '../products/word-guild/guild/boss.mjs';
import {gateFiles, gateHtml} from '../products/word-guild/guild/gate-scene.mjs';
import {Quest, HEARTS} from '../products/word-guild/guild/quest.mjs';
import {emptyProgress} from '../products/word-guild/guild/store.mjs';
import {groupWords, isBig} from '../products/word-guild/guild/srs.mjs';
import {gateWords} from '../products/word-guild/guild/stages.mjs';
import {Trace} from '../products/word-guild/guild/trace.mjs';

const words = JSON.parse(readFileSync(new URL('../products/word-guild/data/words.json', import.meta.url)));
const makeProgress = () => ({...emptyProgress(), gates: [1, 2, 3, 4, 5, 6],
  words: Object.fromEntries(words.map(w => [w.id, {box: 3, seen: 1, due: 0, restored: true}]))});
function seeded(seed = 42) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('6区の門が灯台を開く', () => {
  assert.equal(bossUnlocked({gates: [1, 2, 3, 4, 5]}), false);
  assert.equal(bossUnlocked({gates: [6]}), true);
});

test('区ごとの復元済みの短い語を習熟度順に選び、最後は大物にする', () => {
  const progress = makeProgress();
  const weak = words.findLast(w => w.ch === 1 && !isBig(w));
  progress.words[weak.id].box = 1;
  const big = words.findLast(isBig);
  progress.words[big.id].box = 1;
  const first = words.find(w => w.ch === 1);
  progress.words[first.id] = {box: 0, seen: 1, restored: false};
  const duplicate = {...weak, id: 'duplicate', w: 'different'};
  progress.words[duplicate.id] = {box: 2, seen: 1, restored: true};
  const groups = pickBossBoards([...words, duplicate], progress);
  assert.equal(groups.length, 7);
  for (const [i, group] of groups.slice(0, 6).entries()) {
    assert.equal(group.length, 3);
    assert.equal(new Set(group.map(w => w.ja)).size, 3);
    assert.ok(group.every(w => w.ch === i + 1 && !isBig(w) && progress.words[w.id].restored));
  }
  assert.equal(groups[0][0], weak);
  assert.ok(!groups[0].includes(duplicate));
  assert.deepEqual(groups[6], [big]);
  const fallback = pickBossBoards(words.filter(w => !isBig(w)), progress);
  assert.equal(new Set(fallback.slice(5).flat()).size, 6);
  assert.ok(fallback[6].every(w => w.ch === 6 && !isBig(w)));
  assert.deepEqual(pickBossBoards(words, emptyProgress()), []);
});

test('白紙は4秒ごとに異なるマスを選び、最大12マスで止まる', () => {
  const start = emptyBlanks();
  const rand = seeded();
  const almost = advanceBlanks(start, 3999, 42, rand);
  assert.deepEqual(almost.cells, []);
  const one = advanceBlanks(almost, 1, 42, rand);
  assert.equal(one.cells.length, 1);
  const capped = advanceBlanks(one, 60000, 42, rand);
  assert.equal(new Set(capped.cells).size, 12);
  assert.ok(capped.cells.every(cell => cell >= 0 && cell < 42));
  assert.equal(advanceBlanks(capped, 4000, 42, rand), capped);
  assert.deepEqual(advanceBlanks(start, 48000, 42, seeded()).cells, capped.cells);
  assert.deepEqual(start, emptyBlanks());
});

test('白紙をなぞっても正解し、白紙の時計は停止と正解でリセットできる', () => {
  const progress = makeProgress();
  const quest = new Quest(pickBossBoards(words, progress), {mode: 'boss', progress, rand: seeded()});
  quest.next();
  assert.deepEqual(quest.advance(3900), []);
  assert.deepEqual(quest.advance(5000, {blanking: false}), []);
  assert.deepEqual(quest.advance(100), [{type: 'blank'}]);
  const slot = quest.slots[0];
  const path = quest.paths[slot.text];
  quest.blanks = {...quest.blanks, cells: [...path]};
  const trace = new Trace(quest.letters);
  trace.start(1, path[0]);
  for (const cell of path.slice(1)) trace.add(1, cell);
  assert.equal(quest.answer(trace.finish(1)).word, slot.word);
  assert.deepEqual(quest.blanks, emptyBlanks());
  assert.deepEqual(quest.advance(3999), []);
});

test('対決は7枚で終わり、初勝利だけ日を保存する。撤退では保存しない', () => {
  const progress = makeProgress();
  const saved = [];
  const play = (start, today) => new Quest(pickBossBoards(words, start), {
    mode: 'boss', progress: start, today, save: p => saved.push(p), rand: seeded(),
  });
  const retreat = play(progress, 20);
  retreat.next();
  retreat.advance(HEARTS * retreat.idleLimit);
  assert.equal(retreat.outcome.retreated, true);
  assert.equal(retreat.progress.ending, null);
  const win = quest => {
    for (let i = 0; i < 7; i++) {
      assert.equal(quest.index, i);
      quest.next();
      for (const slot of quest.slots) {
        quest.teach(slot.word.id);
        quest.answer(slot.text);
      }
      quest.next();
    }
    assert.equal(quest.phase, 'finished');
    assert.equal(quest.isNight, false);
    assert.deepEqual(quest.revengeGroups, []);
  };
  const first = play(progress, 21);
  win(first);
  assert.equal(first.outcome.firstVictory, true);
  assert.equal(saved.at(-1).ending, 21);
  const replay = play(first.progress, 22);
  win(replay);
  assert.equal(replay.outcome.firstVictory, false);
  assert.equal(saved.at(-1).ending, 21);
});

// ---------- 門の前の白紙卿 ----------
const gateQuest = (ch, options = {}) => {
  const progress = {...makeProgress(), gates: [1, 2, 3, 4, 5, 6].filter(n => n < ch)};
  const groups = guardGroups(groupWords(gateWords(words, progress, ch), seeded(ch)));
  return new Quest(groups, {gate: ch, guard: guardRule(ch), progress, today: 30, rand: seeded(ch), ...options});
};
const clearBoard = (quest, help = false) => {
  quest.next();
  for (const slot of [...quest.slots]) { if (help) quest.teach(slot.word.id); quest.answer(slot.text); }
  return quest.next();
};

test('白紙卿は1〜5区の門の最後の盤面だけに立ち、先の門ほど多くの字を消す。6区の門には出ない', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(ch => guardRule(ch).limit), [3, 4, 5, 7, 8]);
  assert.ok([1, 2, 3, 4, 5].every(ch => guardRule(ch).interval === 4000));
  assert.deepEqual([null, 0, 6, 7].map(guardRule), [null, null, null, null]);
  assert.deepEqual(BOSS_RULE, {interval: 4000, limit: 12});
  for (const ch of [1, 2, 3, 4, 5]) {
    const quest = gateQuest(ch);
    while (quest.index < quest.total - 1) {
      assert.equal(quest.isGuard, false);
      assert.equal(quest.blankRule, null);
      quest.next();
      assert.ok(quest.advance(8000).every(event => event.type !== 'blank'), '白紙卿のいない盤面では字が消えない');
      for (const slot of [...quest.slots]) quest.answer(slot.text);
      quest.next();
    }
    assert.equal(quest.isGuard, true);
    assert.equal(quest.slots.length, 3, '白紙卿の前には紙魚が3匹');
    quest.next();
    for (let i = 0; i < 40 && quest.phase === 'battle'; i++) { quest.idle = 0; quest.advance(4000); }
    assert.equal(new Set(quest.blanks.cells).size, guardRule(ch).limit);
  }
  const last = gateQuest(6);
  while (last.index < last.total - 1) clearBoard(last);
  assert.equal(last.isGuard, false);
});

test('門の前でも、消えた字をそのままなぞれて、正解すると字が戻る。なぞる間は消えない', () => {
  const quest = gateQuest(3);
  while (!quest.isGuard) clearBoard(quest);
  quest.next();
  assert.deepEqual(quest.advance(3900), []);
  assert.deepEqual(quest.advance(5000, {blanking: false}), []);
  assert.deepEqual(quest.advance(100), [{type: 'blank'}]);
  const slot = quest.slots[0], path = quest.paths[slot.text];
  quest.blanks = {...quest.blanks, cells: [...path]};
  const trace = new Trace(quest.letters);
  trace.start(1, path[0]);
  for (const cell of path.slice(1)) trace.add(1, cell);
  assert.equal(quest.answer(trace.finish(1)).word, slot.word);
  assert.deepEqual(quest.blanks, emptyBlanks());
  assert.equal(quest.advance(quest.idleLimit).at(-1).type, 'attack', '攻撃してくるのは、いつもどおり紙魚');
});

test('助けを借りた語の再戦に白紙卿は出ない。倒しきると門が開き、開けた門にも同じように挑める', () => {
  const quest = gateQuest(1);
  while (!quest.isGuard) clearBoard(quest);
  assert.equal(clearBoard(quest, true), 'entering');
  assert.equal(quest.isRevenge, true);
  assert.equal(quest.isGuard, false);
  assert.equal(clearBoard(quest), 'finished');
  assert.deepEqual(quest.progress.gates, [1]);
  const again = gateQuest(1, {progress: quest.progress});
  while (!again.isGuard) clearBoard(again);
  assert.equal(clearBoard(again), 'finished');
  assert.deepEqual(again.progress.gates, [1]);
  assert.equal(new Quest([[words[0]]], {guard: guardRule(1)}).isGuard, false, '門の配達でなければ立たない');
});

test('3匹の組を最後へ回し、ほかの順は変えない。3匹の組が無ければそのまま', () => {
  const [a, b, c, big] = [['a', 'a', 'a'], ['b', 'b', 'b'], ['c', 'c'], ['big']];
  assert.deepEqual(guardGroups([a, b, c, big]), [a, c, big, b]);
  assert.deepEqual(guardGroups([c, big]), [c, big]);
  assert.deepEqual(guardGroups([]), []);
});

test('門の前の絵がそろい、せりふは1〜5区に1つずつある', () => {
  for (const ch of [1, 2, 3, 4, 5, 6]) {
    for (const file of gateFiles(ch)) assert.ok(existsSync(new URL(`../products/word-guild/${file}`, import.meta.url)), file);
    assert.equal((gateHtml(ch).match(/<img /g) ?? []).length, 3);
    assert.doesNotMatch(gateHtml(ch), /NaN|undefined/);
  }
  const story = JSON.parse(readFileSync(new URL('../products/word-guild/data/story.json', import.meta.url)));
  assert.deepEqual(story.gate.map(line => line.ch), [1, 2, 3, 4, 5]);
  assert.ok(story.gate.every(line => !/白紙卿|シラセ|灯台守/.test(line.ja) && !/Shirase|keeper/i.test(line.en)), '正体を先に明かさない');
});
