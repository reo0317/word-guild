import test from 'node:test';
import assert from 'node:assert/strict';
import {Quest, IDLE_LIMIT, IDLE_LIMIT_BIG, TRACE_GRACE, HEARTS} from '../products/word-guild/guild/quest.mjs';
import {isBig, groupWords} from '../products/word-guild/guild/srs.mjs';
import {mulberry32} from '../products/word-guild/guild/rng.mjs';
import {emptyProgress} from '../products/word-guild/guild/store.mjs';

const TODAY = 20000;
const list = ['book', 'tree', 'door', 'fish', 'rain', 'moon', 'star', 'milk', 'road', 'bird', 'snow', 'bread'];
const words = list.map((w, i) => ({id: `w${i}`, w, ja: w, pos: 'n', shelf: 1}));
const groups = [0, 1, 2, 3].map(i => words.slice(i * 3, i * 3 + 3));

function newQuest(progress = emptyProgress()) {
  const saved = [];
  const quest = new Quest(groups, {rand: mulberry32(1), progress, today: TODAY, save: p => saved.push(p)});
  return {quest, saved};
}
function start(quest) { quest.next(); } // entering → battle
function solve(quest, ids = null) {
  for (const slot of [...quest.unsolved]) {
    if (!ids || ids.includes(slot.word.id)) quest.answer(slot.text.toUpperCase());
  }
}

test('入場中は進まず、next() で戦闘が始まる。誤答に罰はない', () => {
  const {quest} = newQuest();
  assert.equal(quest.phase, 'entering');
  assert.deepEqual(quest.advance(IDLE_LIMIT * 3), []);
  assert.equal(quest.hearts, HEARTS);
  assert.equal(quest.answer('BOOK'), null, '入場中は答えられない');
  start(quest);
  assert.equal(quest.answer('ZZZ'), null);
  assert.equal(quest.hearts, HEARTS);
  assert.equal(quest.idle, 0);
});

test('正解で語が解決し、idle が0に戻り、3語で撃破になる', () => {
  const {quest} = newQuest();
  start(quest);
  quest.advance(10000);
  const first = quest.answer('BOOK');
  assert.deepEqual([first.word.id, first.cleared], ['w0', false]);
  assert.equal(quest.idle, 0);
  assert.equal(quest.answer('book'), null, '解決済みの語は再び正解にならない');
  quest.answer('TREE');
  const last = quest.answer('DOOR');
  assert.equal(last.cleared, true);
  assert.equal(quest.phase, 'defeated');
  assert.deepEqual(quest.advance(IDLE_LIMIT), [], '撃破の表示中は時間が進まない');
});

test('15秒で攻撃：ハート-1、ヒントが最小の未回答語に+1、idle が戻る', () => {
  const {quest} = newQuest();
  start(quest);
  quest.hint('w0');
  assert.deepEqual(quest.advance(IDLE_LIMIT - 1), []);
  const events = quest.advance(1);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'attack');
  assert.equal(quest.hearts, HEARTS - 1);
  assert.equal(quest.idle, 0);
  assert.deepEqual(quest.slots.map(s => s.hint), [1, 1, 0], '先頭が最小の w1 に付く');
  quest.advance(IDLE_LIMIT);
  assert.deepEqual(quest.slots.map(s => s.hint), [1, 1, 1]);
  quest.advance(IDLE_LIMIT);
  assert.deepEqual(quest.slots.map(s => s.hint), [2, 1, 1]);
});

test('attacker は、次の攻撃を実際に行う語と一致する', () => {
  const {quest} = newQuest();
  start(quest);
  quest.hint('w0');
  for (let i = 0; i < 3; i++) {
    const expected = quest.attacker.word.id;
    assert.equal(quest.advance(IDLE_LIMIT)[0].word.id, expected);
  }
});

test('ヒント・おしえては1／2にそろえ、下げない', () => {
  const {quest} = newQuest();
  start(quest);
  quest.teach('w0');
  quest.hint('w0');
  assert.equal(quest.slots[0].hint, 2);
  assert.equal(quest.hint('nothing'), false);
  quest.answer('BOOK');
  assert.equal(quest.hint('w0'), false, '解決済みの語には付けない');
});

test('ハート0で撤退し、回答済みの語だけが採点されて保存される', () => {
  const {quest, saved} = newQuest();
  start(quest);
  quest.answer('BOOK');
  let events = [];
  for (let i = 0; i < HEARTS; i++) events = quest.advance(IDLE_LIMIT);
  assert.equal(quest.hearts, 0);
  assert.equal(events.at(-1).type, 'retreat');
  assert.equal(quest.phase, 'finished');
  assert.equal(quest.retreated, true);
  assert.equal(saved.length, 1);
  assert.deepEqual(Object.keys(saved[0].words), ['w0']);
  assert.deepEqual(saved[0].words.w0, {box: 3, due: TODAY + 3, seen: 1, restored: true});
  assert.equal(saved[0].quests, 1);
  assert.equal(saved[0].lastDay, TODAY);
  assert.equal(quest.outcome.entries.length, 3, '出題済みの3語が並ぶ');
  assert.deepEqual(quest.outcome.entries.map(e => e.result), ['clean', 'missed', 'missed'], '未回答は末尾に missed');
  assert.deepEqual(quest.outcome.entries.slice(1).map(e => e.word.id), ['w1', 'w2']);
});

test('撤退の結果に、まだ出ていない盤面の語は含まれない', () => {
  const {quest} = newQuest();
  start(quest);
  quest.finish(true);
  assert.deepEqual(quest.outcome.entries.map(e => e.word.id), ['w0', 'w1', 'w2']);
});

test('撤退しない終了では missed を足さない', () => {
  const {quest} = newQuest();
  start(quest);
  for (const w of ['book', 'tree', 'door']) quest.answer(w);
  quest.finish(false);
  assert.ok(quest.outcome.entries.every(e => e.result !== 'missed'));
});

test('一度の大きな advance でも、ハート0で止まり保存は1回だけ', () => {
  const {quest, saved} = newQuest();
  start(quest);
  quest.advance(IDLE_LIMIT * 20);
  assert.equal(quest.hearts, 0);
  assert.equal(saved.length, 1);
});

test('全語 clean ならリベンジなしで結果へ。語の結果は hint 0/1/2 に対応する', () => {
  const {quest, saved} = newQuest();
  for (let board = 0; board < 4; board++) {
    start(quest);
    solve(quest);
    quest.next();
    if (board < 3) assert.equal(quest.phase, 'entering');
  }
  assert.equal(quest.phase, 'finished');
  assert.equal(quest.retreated, false);
  assert.equal(saved.length, 1);
  assert.equal(Object.keys(saved[0].words).length, 12);
  assert.ok(Object.values(saved[0].words).every(s => s.box === 3));
});

test('リベンジ盤面：clean 以外の語を最大3語、taught を優先して出す', () => {
  const {quest, saved} = newQuest();
  const plan = {w0: 'hint', w2: 'taught', w4: 'hint', w6: 'taught', w8: 'hint'};
  for (let board = 0; board < 4; board++) {
    start(quest);
    for (const slot of quest.slots) {
      if (plan[slot.word.id] === 'hint') quest.hint(slot.word.id);
      if (plan[slot.word.id] === 'taught') quest.teach(slot.word.id);
    }
    solve(quest);
    quest.next();
  }
  assert.equal(quest.isRevenge, true);
  assert.equal(quest.enemy, 'animal');
  assert.equal(quest.index, 4);
  assert.deepEqual(quest.slots.map(s => s.word.id), ['w2', 'w6', 'w0'], 'taught 2語 → hint の先頭');
  assert.ok(quest.slots.every(s => s.hint === 0), 'リベンジでは表示を新しくする');
  start(quest);
  solve(quest);
  assert.equal(quest.phase, 'defeated');
  quest.next();
  assert.equal(quest.phase, 'finished');
  const saved0 = saved[0].words;
  assert.equal(saved0.w2.box, 1, '最初の結果（taught）のまま');
  assert.equal(saved0.w0.box, 1, 'hint は新出なら最低1');
  assert.equal(saved0.w1.box, 3);
});

test('大物を含む再戦は盤面を分け、選ばれた3語すべてを出す', () => {
  const big = {id: 'big0', w: 'internationally', ja: '国際的に', pos: 'adv', shelf: 1};
  const picked = [big, ...words.slice(0, 2)];
  for (const mode of ['normal', 'return']) {
    const quest = new Quest(groupWords(picked), {mode, rand: mulberry32(1)});
    while (!quest.isRevenge) {
      start(quest);
      for (const {word} of quest.slots) quest.hint(word.id);
      solve(quest);
      quest.next();
      assert.notEqual(quest.phase, 'finished');
    }
    const retried = [];
    let boards = 0;
    while (quest.phase !== 'finished') {
      assert.equal(quest.isRevenge, true);
      const board = quest.slots.map(slot => slot.word);
      if (board.some(isBig)) assert.ok(board.length <= 2);
      if (board.length === 1 && isBig(board[0])) assert.equal(quest.isBig, true);
      retried.push(...board.map(word => word.id));
      boards++;
      start(quest);
      solve(quest);
      quest.next();
    }
    assert.equal(boards, 2);
    assert.deepEqual(retried.sort(), picked.map(word => word.id).sort());
    assert.ok(quest.outcome.entries.every(entry => entry.result === 'hint' && entry.restored));
  }
});

test('リベンジでの結果は習熟度を変えない（ヒントなしで解いても、教わったまま）', () => {
  const progress = emptyProgress();
  progress.words.w0 = {box: 4, due: TODAY, seen: 5};
  const {quest, saved} = newQuest(progress);
  for (let board = 0; board < 4; board++) {
    start(quest);
    if (board === 0) quest.hint('w0');
    solve(quest);
    quest.next();
  }
  start(quest);
  assert.deepEqual(quest.slots.map(s => s.word.id), ['w0']);
  solve(quest);
  quest.next();
  assert.deepEqual(saved[0].words.w0, {box: 4, due: TODAY, seen: 6, restored: true}, 'hint は据え置き・当日');
});

test('リベンジ中の撤退でも、最初の結果で保存される', () => {
  const {quest, saved} = newQuest();
  for (let board = 0; board < 4; board++) {
    start(quest);
    if (board === 1) quest.teach('w3');
    solve(quest);
    quest.next();
  }
  start(quest);
  quest.advance(IDLE_LIMIT * HEARTS);
  assert.equal(quest.retreated, true);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].words.w3.box, 1);
  assert.equal(Object.keys(saved[0].words).length, 12);
});

test('結果の分類：新出 clean（知ってた）・復習 clean（正解）・ヒント・教わった', () => {
  const progress = emptyProgress();
  progress.words.w1 = {box: 2, due: TODAY, seen: 2};
  const {quest} = newQuest(progress);
  start(quest);
  quest.hint('w2');
  solve(quest);
  for (let board = 1; board < 4; board++) { quest.next(); start(quest); solve(quest); }
  quest.next(); // リベンジ入場
  quest.next();
  solve(quest);
  quest.next();
  const entries = Object.fromEntries(quest.outcome.entries.map(e => [e.word.id, e]));
  assert.deepEqual([entries.w0.result, entries.w0.isNew], ['clean', true]);
  assert.deepEqual([entries.w1.result, entries.w1.isNew, entries.w1.box], ['clean', false, 3]);
  assert.equal(entries.w2.result, 'hint');
});

test('finish：追加項目を落とさず、entries に due と big が付く', () => {
  const progress = {...emptyProgress(), settings: {fresh: 6}, dailyDone: 7, exportDay: 123, streak: {count: 2, last: TODAY - 1, best: 5}};
  progress.words.w1 = {box: 2, due: TODAY, seen: 2};
  progress.words.w2 = {box: 2, due: TODAY + 3, seen: 2};
  const {quest, saved} = newQuest(progress);
  for (let board = 0; board < 4; board++) { start(quest); solve(quest); quest.next(); }
  assert.equal(quest.phase, 'finished');
  const p = saved[0];
  assert.deepEqual(p.settings, {fresh: 6});
  assert.equal(p.dailyDone, 7);
  assert.equal(p.exportDay, 123);
  assert.deepEqual(p.streak, {count: 3, last: TODAY, best: 5});
  assert.equal(quest.outcome.streakUp, true);
  assert.equal(quest.outcome.streak, 3);
  const entries = Object.fromEntries(quest.outcome.entries.map(e => [e.word.id, e]));
  assert.equal(entries.w1.due, true);
  assert.equal(entries.w2.due, false);
  assert.equal(entries.w0.due, false);
  assert.ok(quest.outcome.entries.every(e => e.big === false));
  assert.equal(progress.streak.count, 2, '開始時の進捗は書き換えない');
});

test('大物の盤面は25秒で攻撃し、isBig と idleLimit が切り替わる', () => {
  const big = {id: 'big0', w: 'internationally', ja: 'x', pos: 'adv', shelf: 1};
  const bigGroups = [[big], words.slice(0, 3)];
  const quest = new Quest(bigGroups, {rand: mulberry32(1), progress: emptyProgress(), today: TODAY});
  assert.equal(quest.isBig, true);
  assert.equal(quest.idleLimit, IDLE_LIMIT_BIG);
  start(quest);
  assert.deepEqual(quest.advance(IDLE_LIMIT), [], '15秒では攻撃されない');
  assert.equal(quest.advance(IDLE_LIMIT_BIG - IDLE_LIMIT).length, 1);
  quest.answer(quest.slots[0].text);
  quest.next();
  assert.equal(quest.isBig, false);
  assert.equal(quest.idleLimit, IDLE_LIMIT);
});

test('撤退でも依頼と連続日数が動く', () => {
  const progress = {...emptyProgress(), daily: {day: TODAY, kind: 'clean', goal: 10, count: 0, done: false}};
  const {quest, saved} = newQuest(progress);
  start(quest);
  solve(quest, ['w0']);
  quest.advance(IDLE_LIMIT * HEARTS);
  assert.equal(quest.retreated, true);
  assert.equal(saved[0].daily.count, 1);
  assert.deepEqual(saved[0].streak, {count: 1, last: TODAY, best: 1});
  assert.equal(quest.outcome.dailyDone, false);
  assert.deepEqual(quest.outcome.daily, saved[0].daily);
});

test('依頼の達成は outcome.dailyDone に出る', () => {
  const progress = {...emptyProgress(), daily: {day: TODAY, kind: 'clean', goal: 3, count: 0, done: false}};
  const {quest, saved} = newQuest(progress);
  for (let board = 0; board < 4; board++) { start(quest); solve(quest); quest.next(); }
  assert.equal(quest.outcome.dailyDone, true);
  assert.equal(saved[0].dailyDone, 1);
  assert.equal(saved[0].daily.done, true);
});

test('リベンジ盤面の結果は依頼に数えない', () => {
  const progress = {...emptyProgress(), daily: {day: TODAY, kind: 'clean', goal: 12, count: 0, done: false}};
  const {quest, saved} = newQuest(progress);
  for (let board = 0; board < 4; board++) {
    start(quest);
    if (board === 0) quest.hint('w0');
    solve(quest);
    quest.next();
  }
  start(quest);
  solve(quest); // リベンジで w0 を clean で解く
  quest.next();
  assert.equal(saved[0].daily.count, 11, 'w0 は最初の結果 hint のまま');
});

test('門の配達は完了時だけ開き、通常どおり速達と連続日数に数える', () => {
  const progress = {...emptyProgress(), gates: [1], daily: {day: TODAY, kind: 'finish', goal: 1, count: 0, done: false}};
  const saved = [];
  const quest = new Quest(groups, {rand: mulberry32(1), progress, today: TODAY, gate: 2, save: p => saved.push(p)});
  while (quest.phase !== 'finished') {
    if (quest.phase === 'battle') solve(quest);
    else quest.next();
  }
  assert.deepEqual(saved[0].gates, [1, 2]);
  assert.equal(saved[0].daily.done, true);
  assert.equal(saved[0].streak.count, 1);
  assert.deepEqual(progress.gates, [1]);
  const retreat = new Quest(groups, {rand: mulberry32(1), progress, today: TODAY, gate: 2});
  retreat.next();
  retreat.advance(IDLE_LIMIT * HEARTS);
  assert.deepEqual(retreat.progress.gates, [1]);
  const repeat = new Quest(groups, {rand: mulberry32(1), progress, today: TODAY, gate: 1});
  repeat.finish(false);
  assert.deepEqual(repeat.progress.gates, [1]);
});

test('門の先の1回戦は通常採点で保存し、ヒントでも再戦しない', () => {
  const p = {...emptyProgress(), gates: [1]};
  const q = new Quest([groups[0]], {mode: 'arrival', progress: p, today: TODAY, rand: mulberry32(1)});
  q.next();
  q.slots[0].hint = 1;
  solve(q);
  q.next();
  assert.equal(q.phase, 'finished');
  assert.equal(q.outcome.entries.length, 3);
  assert.deepEqual(q.progress.gates, [1]);
  assert.equal(q.progress.quests, 1);
  assert.ok(q.outcome.entries.every(e => q.progress.words[e.word.id]));
});

test('初回の説明ヒントは採点に含めず、最初の正解まで時計を止める', () => {
  const quest = new Quest(groups, {tutorial: true, rand: mulberry32(1)});
  quest.next();
  quest.slots[0].tutorialHint = true;
  assert.deepEqual(quest.advance(IDLE_LIMIT * 10), []);
  assert.equal(quest.idle, 0);
  quest.answer(quest.slots[0].text);
  assert.equal(quest.results.get(words[0].id), 'clean');
  assert.ok(quest.restoredIds.has(words[0].id));
  assert.equal(quest.advance(IDLE_LIMIT)[0].type, 'attack');
});

test('配達中に別のタブが保存していたら、その進捗の上に今回の結果を重ねる', () => {
  const other = {...emptyProgress(), quests: 5, words: {x1: {box: 3, due: TODAY + 3, seen: 2, restored: true}}};
  const saved = [];
  const quest = new Quest(groups, {rand: mulberry32(1), progress: emptyProgress(), today: TODAY, save: p => saved.push(p), latest: () => other});
  start(quest);
  solve(quest);
  quest.finish(true);
  const result = saved.at(-1);
  assert.equal(result.quests, 6, '別タブの便数に1便足す');
  assert.ok(result.words.x1, '別タブで覚えた語を消さない');
  assert.ok(result.words.w0, '今回の語も入る');
});

test('1マスだけ触れて離したのは誤答に数えない（2文字以上は数える）', () => {
  const {quest} = newQuest();
  start(quest);
  quest.answer('B');
  assert.equal(quest.wrong, false);
  quest.answer('ZZ');
  assert.equal(quest.wrong, true);
});

test('霧の配達を届け終えると、その日の霧が晴れる（撤退では晴れない）', () => {
  for (const [retreat, expected] of [[false, TODAY], [true, 0]]) {
    const saved = [];
    const quest = new Quest(groups, {rand: mulberry32(1), progress: emptyProgress(), today: TODAY, save: p => saved.push(p), fog: true});
    start(quest);
    solve(quest);
    quest.finish(retreat);
    assert.equal(saved.at(-1).fogDay, expected);
  }
});

test('snapshot：配達を続けたまま、今残すべき進捗を返す。何も書き換えない', () => {
  const {quest, saved} = newQuest();
  start(quest);
  assert.equal(quest.snapshot(), null, '答えた語がなければ控えは要らない');
  solve(quest);
  const kept = quest.snapshot();
  assert.deepEqual(Object.keys(kept.words).sort(), ['w0', 'w1', 'w2']);
  assert.equal(kept.quests, 1);
  assert.equal(quest.phase, 'defeated', '配達は続いている');
  assert.equal(quest.outcome, null);
  assert.equal(saved.length, 0);
  quest.finish(true);
  assert.equal(saved.at(-1).quests, 1, '控えのぶんを二重に数えない');
});

test('夜の盤面を開いていない配達は、別のタブで進んだまれびとの記録を戻さない', () => {
  const other = {...emptyProgress(), rare: {miss: 2, day: TODAY, met: [3]}};
  const saved = [];
  const quest = new Quest(groups, {rand: mulberry32(1), progress: emptyProgress(), today: TODAY, save: p => saved.push(p), latest: () => other});
  start(quest);
  solve(quest);
  quest.finish(true);
  assert.deepEqual(saved.at(-1).rare, other.rare);
});

test('なぞっている間だけ、時間切れのあと1秒待つ。離せばすぐ攻撃、待った分は次の持ち時間から引かない', () => {
  const {quest} = newQuest();
  start(quest);
  assert.deepEqual(quest.advance(IDLE_LIMIT, {tracing: true}), []);
  assert.deepEqual(quest.advance(TRACE_GRACE - 1, {tracing: true}), []);
  assert.equal(quest.hearts, HEARTS);
  assert.deepEqual(quest.advance(1, {tracing: true}).map(e => e.type), ['attack'], '1秒を過ぎたら、なぞっていても攻撃');
  assert.equal(quest.idle, 0);

  quest.advance(IDLE_LIMIT + 400, {tracing: true});
  assert.equal(quest.hearts, HEARTS - 1);
  assert.deepEqual(quest.advance(16).map(e => e.type), ['attack'], '指を離したら待たない');
  assert.equal(quest.idle, 0);

  quest.advance(IDLE_LIMIT + 400, {tracing: true});
  const word = quest.unsolved[0].text.toUpperCase();
  assert.ok(quest.answer(word), '待っている間に答えられる');
  assert.equal(quest.idle, 0);
  assert.deepEqual(quest.advance(IDLE_LIMIT - 1), []);
  assert.equal(quest.hearts, HEARTS - 2);
});
