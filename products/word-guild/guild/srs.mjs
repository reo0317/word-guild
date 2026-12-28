// 習熟度（箱 0〜5）と出題選び。DOM は使わない。
// 語の状態：{box, due, seen}。未出題の語は状態なし。
import {shuffle} from './rng.mjs';
import {spelling} from './board.mjs';

export const INTERVALS = [0, 0, 1, 3, 7, 21]; // 箱ごとの、次に出るまでの日数
export const MAX_BOX = 5;
export const SESSION_SIZE = 12;
export const NEW_PER_SESSION = 5;
export const GROUP_SIZE = 3;
export const GROUP_LETTERS = 30;
export const SOLO_LETTERS = 13; // この文字数以上の語は1語だけの盤面
export const HEAVY_DUE = 12; // 期限の語がこれ以上たまったら、その日の最初の配達に霧が出る（12語すべて復習）。晴らした日と次の日は出ない
export const FRESH_MIN = 3; // 霧の配達以外は、新しい語を少なくとも3語入れる
export const LIT_BOX = 3; // 棚が灯る習熟度

// 盤面用の綴りが SOLO_LETTERS 以上の語。1クエストに1語まで。
export const isBig = word => spelling(word.w).length >= SOLO_LETTERS;

// 端末の現地時間での日番号。
export function todayNumber(now = Date.now(), offsetMinutes = new Date().getTimezoneOffset()) {
  return Math.floor((now - offsetMinutes * 60000) / 86400000);
}

// result: 'clean' | 'hint' | 'taught'
export function grade(state, result, today) {
  const seen = (state?.seen ?? 0) + 1;
  const isNew = !state || state.seen === 0;
  if (result === 'clean' && state && state.due > today) return {...state, seen}; // 期限前の正解は習熟度を動かさない
  if (result === 'taught') return {box: 1, due: today, seen};
  if (result === 'hint') return {box: Math.max(1, state?.box ?? 0), due: today, seen};
  if (result !== 'clean') throw new Error(`未知の結果: ${result}`);
  const box = isNew ? LIT_BOX : Math.min(MAX_BOX, state.box + 1);
  return {box, due: today + INTERVALS[box], seen};
}

export function isDue(state, today) {
  return Boolean(state) && state.due <= today;
}

// 次に復習に出る日の言い方。まだ答えていない語は空。
export function reviewDay(state, today) {
  if (!state?.box) return '';
  const days = state.due - today;
  return days <= 0 ? '今日' : days === 1 ? '明日' : `${days}日後`;
}

export function dueCount(words, progress, today) {
  return words.filter(word => isDue(progress.words[word.id], today)).length;
}

// 大物は横2列を使う。盤面に置ける列数と文字数を確認する。
export function fitsGroup(words) {
  const columns = words.reduce((sum, word) => sum + (isBig(word) ? 2 : 1), 0);
  return columns <= GROUP_SIZE
    && words.reduce((sum, word) => sum + spelling(word.w).length, 0) <= GROUP_LETTERS;
}

const byShelfThenId = (a, b) => a.shelf - b.shelf || a.id.localeCompare(b.id);

// 3語ずつに分ける。1組の合計は 30 文字以下。13文字以上の語は1語だけの組。
// 組の数を先に決めて長い語から配り、最後に文字数の少ない組を先頭にする。
export function groupWords(words, rand = null) {
  const ordered = rand ? shuffle(words, rand) : [...words];
  ordered.sort((a, b) => spelling(b.w).length - spelling(a.w).length);
  const solo = ordered.filter(isBig);
  const rest = ordered.filter(word => !isBig(word));
  const groups = Array.from({length: Math.ceil(rest.length / GROUP_SIZE)}, () => ({words: [], letters: 0}));
  for (const word of rest) {
    const length = spelling(word.w).length;
    let target = groups
      .filter(g => g.words.length < GROUP_SIZE && g.letters + length <= GROUP_LETTERS)
      .sort((a, b) => a.letters - b.letters)[0];
    if (!target) {
      target = {words: [], letters: 0};
      groups.push(target);
    }
    target.words.push(word);
    target.letters += length;
  }
  const small = groups.filter(g => g.words.length).sort((a, b) => a.letters - b.letters);
  return [...small.map(g => g.words), ...solo.sort((a, b) => spelling(a.w).length - spelling(b.w).length).map(word => [word])];
}

// progress.words は {id: {box, due, seen}}。戻り値は 3語ずつの組の配列。
export function pickSession(words, progress, today, size = SESSION_SIZE, rand = null, fog = false) {
  const state = word => progress.words[word.id];
  const maxDue = fog ? size : Math.max(0, size - FRESH_MIN);
  const dueAll = words
    .filter(word => isDue(state(word), today))
    .sort((a, b) => state(a).due - state(b).due || byShelfThenId(a, b));
  const picked = [];
  const taken = new Set();
  const meanings = new Set();
  const spells = new Set(); // 盤面の綴りが同じ語は1クエストに1つだけ
  let bigTaken = false; // 大物は1クエストに1語まで
  const add = word => {
    if (picked.length >= size || taken.has(word)) return false;
    const text = spelling(word.w);
    if (spells.has(text) || (word.ja && meanings.has(word.ja))) return false;
    if (isBig(word)) {
      if (bigTaken) return false;
      bigTaken = true;
    }
    taken.add(word);
    spells.add(text);
    if (word.ja) meanings.add(word.ja);
    picked.push(word);
    return true;
  };
  let dueTaken = 0;
  for (const word of dueAll) {
    if (dueTaken >= maxDue) break;
    if (add(word)) dueTaken++;
  }
  const addUnseen = () => words.filter(word => !state(word)).sort(byShelfThenId).forEach(add);
  const addSeen = () => {
    if (picked.length >= size) return;
    words.filter(word => state(word) && !taken.has(word))
      .sort((a, b) => Number(isDue(state(b), today)) - Number(isDue(state(a), today)) // 期限の語が残っていれば先に
        || state(a).box - state(b).box || byShelfThenId(a, b))
      .forEach(add);
  };
  // 霧の配達は12語すべて復習。大物や同じ意味の語が重なって期限の語だけで足りないときも、新しい語ではなく前に会った語で埋める
  for (const fill of fog ? [addSeen, addUnseen] : [addUnseen, addSeen]) fill();
  return groupWords(picked, rand);
}

// 棚ごとの進み具合。全語が箱3以上で灯り、全語が箱5で金色。
export function shelfStatus(words, progress) {
  const shelves = new Map();
  for (const word of words) {
    const entry = shelves.get(word.shelf) ?? {shelf: word.shelf, total: 0, lit: 0, gold: 0};
    const box = progress.words[word.id]?.box ?? 0;
    entry.total++;
    if (box >= LIT_BOX) entry.lit++;
    if (box >= MAX_BOX) entry.gold++;
    shelves.set(word.shelf, entry);
  }
  return [...shelves.values()]
    .sort((a, b) => a.shelf - b.shelf)
    .map(s => ({...s, isLit: s.lit === s.total, isGold: s.gold === s.total}));
}

// 印のない旧保存は、これまでどおり復元済みとして読む。
export const isRestored = state => Boolean(state) && state.restored !== false;

// 戻り道は出会った語だけ。最終日の専用保存は持たず、期限と箱の間隔から並べる。
export function pickReturn(words, progress, today, shelf, rand = null) {
  const state = word => progress.words[word.id];
  const last = word => state(word).due - INTERVALS[state(word).box];
  const candidates = words.filter(word => word.shelf === shelf && state(word)?.seen > 0)
    .sort((a, b) => Number(isDue(state(b), today)) - Number(isDue(state(a), today))
      || state(a).box - state(b).box || last(a) - last(b) || a.id.localeCompare(b.id));
  const spells = new Set();
  const meanings = new Set();
  const picked = candidates.filter(word => {
    const text = spelling(word.w);
    if (spells.has(text) || (word.ja && meanings.has(word.ja))) return false;
    spells.add(text);
    if (word.ja) meanings.add(word.ja);
    return true;
  }).slice(0, SESSION_SIZE);
  return groupWords(picked, rand);
}

// 早取りの正解では箱を上げず、忘れた語は箱を守って今日の復習へ戻す。
export function gradeReturn(state, result, today) {
  const next = grade(state, result, today);
  return {...next, box: Math.max(state?.box ?? 0, next.box)};
}
