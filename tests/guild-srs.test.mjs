import test from 'node:test';
import assert from 'node:assert/strict';
import {grade, pickSession, groupWords, shelfStatus, todayNumber, isDue, dueCount, INTERVALS, GROUP_LETTERS, isBig} from '../products/word-guild/guild/srs.mjs';
import {emptyProgress} from '../products/word-guild/guild/store.mjs';
import {spelling} from '../products/word-guild/guild/board.mjs';
import {mulberry32} from '../products/word-guild/guild/rng.mjs';
import {readFile} from 'node:fs/promises';

const words = JSON.parse(await readFile(new URL('../products/word-guild/data/words.json', import.meta.url), 'utf8'));
const TODAY = 20000;

test('新出：clean は習熟度3・3日後、hint は最低1・当日、taught は1・当日', () => {
  assert.deepEqual(grade(undefined, 'clean', TODAY), {box: 3, due: TODAY + 3, seen: 1});
  assert.deepEqual(grade(undefined, 'hint', TODAY), {box: 1, due: TODAY, seen: 1});
  assert.deepEqual(grade(undefined, 'taught', TODAY), {box: 1, due: TODAY, seen: 1});
});

test('復習の clean は +1 で、間隔は 箱1→当日 2→1日 3→3日 4→7日 5→21日', () => {
  assert.deepEqual(INTERVALS, [0, 0, 1, 3, 7, 21]);
  const expected = {1: [2, 1], 2: [3, 3], 3: [4, 7], 4: [5, 21]};
  for (const [box, [next, days]] of Object.entries(expected)) {
    const after = grade({box: Number(box), due: TODAY, seen: 2}, 'clean', TODAY);
    assert.equal(after.box, next);
    assert.equal(after.due, TODAY + days);
    assert.equal(after.seen, 3);
  }
  assert.equal(grade({box: 5, due: TODAY, seen: 9}, 'clean', TODAY).box, 5, '上限は5');
  assert.equal(grade({box: 1, due: TODAY, seen: 1}, 'clean', TODAY).due, TODAY + 1);
});

test('復習の hint は据え置き（最低1）・当日、taught は1・当日', () => {
  assert.deepEqual(grade({box: 4, due: TODAY, seen: 3}, 'hint', TODAY), {box: 4, due: TODAY, seen: 4});
  assert.equal(grade({box: 0, due: TODAY, seen: 1}, 'hint', TODAY).box, 1);
  assert.deepEqual(grade({box: 5, due: TODAY, seen: 3}, 'taught', TODAY), {box: 1, due: TODAY, seen: 4});
  assert.throws(() => grade(undefined, 'unknown', TODAY));
});

test('期限は due <= 今日。日番号は現地時間の日付で切り替わる', () => {
  assert.equal(isDue({box: 3, due: TODAY, seen: 1}, TODAY), true);
  assert.equal(isDue({box: 3, due: TODAY + 1, seen: 1}, TODAY), false);
  assert.equal(isDue(undefined, TODAY), false);
  assert.equal(todayNumber(Date.UTC(2026, 10, 11, 20, 0), -540), todayNumber(Date.UTC(2026, 10, 12, 0, 0), 0), '日本時間では UTC 20時が翌日');
});

test('pickSession（初回）：新出が12語、重複なし、棚と id の順', () => {
  const groups = pickSession(words, emptyProgress(), TODAY);
  const picked = groups.flat();
  assert.equal(groups.length, 4);
  assert.ok(groups.every(group => group.length === 3));
  assert.equal(picked.length, 12);
  assert.equal(new Set(picked.map(w => w.id)).size, 12);
  const firstTwelve = [...words].sort((a, b) => a.shelf - b.shelf || a.id.localeCompare(b.id)).slice(0, 12);
  assert.deepEqual(new Set(picked.map(w => w.id)), new Set(firstTwelve.map(w => w.id)));
});

test('pickSession：期限語を古い順に最大9、新出3、不足は新出で補う', () => {
  const progress = emptyProgress();
  words.slice(0, 10).forEach((word, i) => {
    progress.words[word.id] = {box: 2, due: TODAY - i, seen: 2}; // i が大きいほど古い
  });
  progress.words[words[10].id] = {box: 4, due: TODAY + 5, seen: 3}; // 期限前は選ばれない
  const picked = pickSession(words, progress, TODAY).flat();
  const due = picked.filter(w => progress.words[w.id]);
  assert.equal(due.length, 9);
  assert.deepEqual(new Set(due.map(w => w.id)), new Set(words.slice(1, 10).map(w => w.id)), '最も古い9語');
  assert.equal(picked.filter(w => !progress.words[w.id]).length, 3);
  assert.ok(!picked.includes(words[10]));
  assert.equal(new Set(picked.map(w => w.id)).size, 12);
});

test('pickSession：期限語が少ないと新出で埋め、新出も尽きたら習熟度の低い順', () => {
  const progress = emptyProgress();
  words.slice(0, 3).forEach(word => { progress.words[word.id] = {box: 2, due: TODAY, seen: 2}; });
  assert.equal(pickSession(words, progress, TODAY).flat().filter(w => !progress.words[w.id]).length, 9);

  const all = emptyProgress();
  words.forEach((word, i) => { all.words[word.id] = {box: i === 59 ? 0 : 3, due: TODAY + 9, seen: 1}; });
  const picked = pickSession(words, all, TODAY).flat();
  assert.equal(picked.length, 12);
  assert.ok(picked.includes(words[59]), '習熟度0の語が最初に選ばれる');
});

test('groupWords：1組は3語以下かつ30文字以下。乱数を渡しても条件は同じ', () => {
  const long = ['abcdefghij', 'klmnopqrst', 'uvwxyzabcd', 'efghij', 'klmn', 'opq']
    .map((w, i) => ({id: `x${i}`, w, ja: w, pos: 'n', shelf: 1}));
  for (const rand of [null, mulberry32(5)]) {
    const groups = groupWords(long, rand);
    assert.equal(groups.flat().length, long.length);
    for (const group of groups) {
      assert.ok(group.length <= 3);
      assert.ok(group.reduce((sum, w) => sum + spelling(w.w).length, 0) <= GROUP_LETTERS);
    }
  }
});

test('shelfStatus：全語が箱3以上で灯り、全語が箱5で金色', () => {
  const progress = emptyProgress();
  const shelf1 = words.filter(w => w.shelf === 1);
  shelf1.forEach(word => { progress.words[word.id] = {box: 3, due: TODAY, seen: 1}; });
  let [s1, s2] = shelfStatus(words, progress);
  assert.deepEqual([s1.total, s1.lit, s1.isLit, s1.isGold, s2.isLit], [25, 25, true, false, false]);
  shelf1.forEach(word => { progress.words[word.id].box = 5; });
  [s1] = shelfStatus(words, progress);
  assert.equal(s1.isGold, true);
  progress.words[shelf1[0].id].box = 2;
  [s1] = shelfStatus(words, progress);
  assert.deepEqual([s1.isLit, s1.lit], [false, 24]);
  assert.equal(dueCount(words, progress, TODAY), 25, '期限は due で決まり、習熟度とは別');
});

test('期限前の clean は習熟度も期限も変えず、seen だけ増える', () => {
  const before = {box: 3, due: TODAY + 3, seen: 2};
  assert.deepEqual(grade(before, 'clean', TODAY), {box: 3, due: TODAY + 3, seen: 3});
  assert.deepEqual(grade({box: 3, due: TODAY, seen: 2}, 'clean', TODAY), {box: 4, due: TODAY + 7, seen: 3}, '当日期限なら上がる');
  assert.equal(grade(before, 'taught', TODAY).box, 1, '期限前でも教わったら下がる');
});

const mk = (list, shelf = 1) => list.map((w, i) => ({id: `z${String(i).padStart(3, '0')}`, w, ja: w, pos: 'n', ch: 1, shelf}));
const letters = group => group.reduce((sum, w) => sum + spelling(w.w).length, 0);

test('groupWords：13文字以上は1語だけの組、組の合計は30文字以下', () => {
  const list = mk(['internationally', 'abcdefghijklm', 'cat', 'dog', 'sun', 'tree']);
  for (const rand of [null, mulberry32(3)]) {
    const groups = groupWords(list, rand);
    assert.equal(groups.flat().length, list.length);
    for (const group of groups) {
      if (group.some(w => spelling(w.w).length >= 13)) assert.equal(group.length, 1);
      assert.ok(group.length <= 3 && letters(group) <= 30);
    }
  }
});

test('groupWords：組は文字数の少ない順で、長い語が1枚目に集まらない', () => {
  const list = mk(['abcdefghijkl', 'mnopqrstuvwx', 'yzabcdefghij', 'klmnopqrstuv', 'wxyzab', 'cdefgh', 'ijklmn', 'opqrst', 'uvwxyz', 'abcdef', 'ghijkl', 'mnopqr']);
  const groups = groupWords(list);
  const sums = groups.map(letters);
  assert.deepEqual(sums, [...sums].sort((a, b) => a - b));
  assert.ok(groups.length >= Math.ceil(list.length / 3));
  assert.ok(groups.every(g => letters(g) <= 30));
});

test('groupWords：先に ceil(語数/3) 組を作って配る（短い語は4組に均等）', () => {
  const groups = groupWords(mk(['aaaa', 'bbbbb', 'cccccc', 'dddd', 'eeeee', 'ffffff', 'gggg', 'hhhhh', 'iiiiii', 'jjjj', 'kkkkk', 'llllll']));
  assert.equal(groups.length, 4);
  assert.ok(groups.every(g => g.length === 3));
});

test('pickSession：期限語が20語以上でも新出を3語残し、不足は復習で埋める', () => {
  const many = Array.from({length: 24}, (_, i) => ({id: `d${i}`, w: `w${String.fromCharCode(97 + i)}x`, ja: `d${i}`, pos: 'n', ch: 1, shelf: 1}));
  const fresh = mk(['newone', 'newtwo']);
  const progress = emptyProgress();
  many.forEach((w, i) => { progress.words[w.id] = {box: 2, due: TODAY - i, seen: 2}; });
  const picked = pickSession([...many, ...fresh], progress, TODAY).flat();
  assert.equal(picked.length, 12);
  assert.equal(picked.filter(w => !progress.words[w.id]).length, 2);
  const few = emptyProgress();
  many.slice(0, 19).forEach((w, i) => { few.words[w.id] = {box: 2, due: TODAY - i, seen: 2}; });
  const normal = pickSession([...many.slice(0, 19), ...fresh], few, TODAY).flat();
  assert.equal(normal.filter(w => !few.words[w.id]).length, 2, '19語なら従来どおり新出が入る');
});

test('pickSession：盤面の綴りが同じ語は1クエストに2つ入れない', () => {
  const list = [
    {id: 'a1', w: 'e-book', ja: 'a', pos: 'n', ch: 1, shelf: 1},
    {id: 'a2', w: 'ebook', ja: 'b', pos: 'n', ch: 1, shelf: 1},
    ...mk(['one', 'two', 'six', 'ten', 'red', 'bus', 'pen', 'cup', 'hat', 'map', 'key']).map((w, i) => ({...w, id: `b${i}`, shelf: 2})),
  ];
  const picked = pickSession(list, emptyProgress(), TODAY).flat();
  assert.equal(picked.length, 12);
  assert.equal(new Set(picked.map(w => spelling(w.w))).size, 12);
  assert.ok(picked.some(w => w.id === 'a1') && !picked.some(w => w.id === 'a2'), '後の方を次回へ');
});

const dueWords = n => Array.from({length: n}, (_, i) => ({id: `u${i}`, w: `due${String.fromCharCode(97 + i)}x`, ja: `due${i}`, pos: 'n', shelf: 1}));
const freshWords = n => Array.from({length: n}, (_, i) => ({id: `f${i}`, w: `new${String.fromCharCode(97 + i)}y`, ja: `fresh${i}`, pos: 'n', shelf: 2}));
const bigWords = n => Array.from({length: n}, (_, i) => ({id: `b${i}`, w: `internationa${String.fromCharCode(97 + i)}`, ja: `big${i}`, pos: 'n', shelf: 3}));

test('pickSession：霧の配達は12語すべて復習、ふだんは復習9・新出3', () => {
  const due = dueWords(12);
  const progress = emptyProgress();
  due.forEach((w, i) => { progress.words[w.id] = {box: 2, due: TODAY - i, seen: 2}; });
  const all = [...due, ...freshWords(12)];
  const fog = pickSession(all, progress, TODAY, 12, null, true).flat();
  assert.equal(fog.filter(w => progress.words[w.id]).length, 12);
  const dflt = pickSession(all, progress, TODAY).flat();
  assert.equal(dflt.filter(w => progress.words[w.id]).length, 9);
  assert.equal(dflt.length, 12);
});

test('pickSession：霧の配達は、大物や同じ意味の語が重なって期限の語が足りなくても、新しい語を混ぜない', () => {
  const due = [...dueWords(9), ...bigWords(2), {id: 'same', w: 'same', ja: 'due0', pos: 'n', shelf: 1}]; // 選べるのは10語
  const seen = freshWords(6).map(w => ({...w, id: `s${w.id}`, w: `seen${w.w}`, ja: `seen${w.ja}`}));
  const progress = emptyProgress();
  due.forEach(w => { progress.words[w.id] = {box: 2, due: TODAY - 1, seen: 2}; });
  seen.forEach(w => { progress.words[w.id] = {box: 3, due: TODAY + 5, seen: 1}; });
  const all = [...due, ...seen, ...freshWords(6)];
  const fog = pickSession(all, progress, TODAY, 12, null, true).flat();
  assert.equal(fog.length, 12);
  assert.equal(fog.filter(w => isDue(progress.words[w.id], TODAY)).length, 10);
  assert.ok(fog.every(w => progress.words[w.id]), '残りの2語は前に会った語');
});

test('isBig：13文字以上', () => {
  assert.equal(isBig({w: 'internationala'}), true);
  assert.equal(isBig({w: 'abcdefghijkl'}), false);
});

test('pickSession：大物は1クエストに1語まで（新出・期限・穴埋めのどの段でも）', () => {
  const big = bigWords(5);
  const small = freshWords(3);
  const fresh = pickSession([...big, ...small], emptyProgress(), TODAY).flat();
  assert.equal(fresh.filter(isBig).length, 1);
  const due = emptyProgress();
  big.forEach((w, i) => { due.words[w.id] = {box: 2, due: TODAY - i, seen: 2}; });
  assert.equal(pickSession([...big, ...small], due, TODAY).flat().filter(isBig).length, 1, '期限の大物');
  const seen = emptyProgress();
  big.forEach(w => { seen.words[w.id] = {box: 3, due: TODAY + 5, seen: 1}; });
  assert.equal(pickSession([...big, ...small], seen, TODAY).flat().filter(isBig).length, 1, '穴埋めの大物');
});

test('groupWords：大物の組がいちばん最後', () => {
  const list = [...bigWords(1), ...mk(['aaaa', 'bbbbb', 'cccccc', 'dddd', 'eeeee', 'ffffff', 'gggg', 'hhhhh', 'iiiiiiiiiiiii'.slice(0, 12)])];
  const groups = groupWords(list);
  assert.deepEqual(groups.at(-1).map(w => w.id), ['b0']);
  assert.ok(groups.slice(0, -1).every(g => !g.some(isBig)));
  // 小さい組どうしは文字数の少ない順のまま
  const sums = groups.slice(0, -1).map(g => g.reduce((n, w) => n + spelling(w.w).length, 0));
  assert.deepEqual(sums, [...sums].sort((a, b) => a - b));
});

test('同じ訳の語は同じ配達に入らず、ふだんの配達は新出3語を含む', () => {
  const due = dueWords(24), fresh = freshWords(5);
  fresh[1].ja = fresh[0].ja;
  const progress = emptyProgress();
  due.forEach(w => progress.words[w.id] = {box:3,due:TODAY,seen:1});
  const picked = pickSession([...due,...fresh], progress,TODAY).flat();
  assert.equal(picked.length,12);
  assert.equal(picked.filter(w => !progress.words[w.id]).length,3);
  assert.equal(new Set(picked.map(w=>w.ja)).size,12);
});

test('pickSession：新出が尽きたら、残りの枠は期限の語を先に入れる', () => {
  const progress = {...emptyProgress(), words: Object.fromEntries(words.map((word, i) => [word.id,
    i < 40 ? {box: 5, due: TODAY - 3, seen: 5} : {box: 3, due: TODAY + 2, seen: 1}]))};
  const picked = pickSession(words, progress, TODAY).flat();
  assert.equal(picked.length, 12);
  assert.ok(picked.every(word => isDue(progress.words[word.id], TODAY)));
});
