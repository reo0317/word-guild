// 途中から見る（審査・試遊用）。長く遊んだ先の場面を、ふだんの記録とは別の保存で始める。
// 進捗の物と保存の包みだけを作る。画面は app.mjs、始め方は view.mjs の open({start})。
import {STORAGE_KEY, saveProgress, clearPending, emptyProgress} from './store.mjs';

const PREFIX = 'review.';
const GATES = [1, 2, 3, 4, 5, 6];

// start：open に渡す始め方（無ければ地図から）。
export const CHAPTERS = [
  {id: 'first', name: 'はじまり', note: '最初の配達', art: 'art/open-3.webp'},
  {id: 'letter', name: '手紙が届く', note: 'あと3語で紙芝居', art: 'art/kami/letter-01/03.webp'},
  {id: 'fog', name: '霧の日', note: '復習12匹で晴れる', art: 'art/key-visual.webp'},
  {id: 'gate', name: '区の門', note: '次の町を開く', art: 'art/gate-1.webp', start: 'gate'},
  {id: 'night', name: '夜の再配達', note: 'まれびとに会う', art: 'art/kami/scene-57/01.webp', start: 'night'},
  {id: 'boss', name: '白紙卿', note: '灯台での対決', art: 'art/boss-blank.webp', start: 'boss'},
  {id: 'ending', name: 'エンディング', note: '最後の紙芝居', art: 'art/kami/scene-57/07.webp', start: 'ending'},
  {id: 'album', name: '切手帳', note: '1680枚そろった姿', art: 'art/post-office.webp', start: 'album'},
];

// ふだんの保存に触れない、名前を分けた保存。
export function reviewStorage(storage) {
  const memory = new Map(); // 保存できない環境でも、この起動中は遊べる
  return {
    getItem(key) { try { return storage.getItem(PREFIX + key); } catch { return memory.get(key) ?? null; } },
    setItem(key, value) { try { storage.setItem(PREFIX + key, value); } catch { memory.set(key, String(value)); } },
    removeItem(key) { memory.delete(key); try { storage.removeItem(PREFIX + key); } catch { /* 無い */ } },
  };
}

function restoredUpTo(words, maxShelf, today, {box = 3, due = 5} = {}) {
  return Object.fromEntries(words.filter(word => word.shelf <= maxShelf)
    .map(word => [word.id, {box, due: today + due, seen: 2, restored: true}]));
}

export function chapterProgress(id, words, rares, today, speech = true) {
  const base = {...emptyProgress(), lastDay: today - 1, settings: {fresh: 4, speech}};
  const upTo = (shelf, quests, gates = [], options) => ({...base, words: restoredUpTo(words, shelf, today, options), quests, gates});
  if (id === 'letter') {
    const progress = upTo(1, 2);
    for (const word of words.filter(word => word.shelf === 1).slice(-3)) delete progress.words[word.id];
    return progress;
  }
  if (id === 'fog') {
    const progress = upTo(12, 60, [1]);
    for (const word of words.filter(word => word.shelf <= 12).slice(-15)) progress.words[word.id].due = today - 1;
    return progress;
  }
  if (id === 'gate') return upTo(6, 40);
  if (id === 'night') return upTo(12, 70, [1]);
  if (id === 'boss') return upTo(56, 400, GATES);
  if (id === 'ending') return {...upTo(56, 400, GATES), ending: today};
  if (id === 'album') {
    return {...upTo(56, 400, GATES, {box: 5, due: 21}), ending: today, seals: Array.from({length: 56}, (_, i) => i + 1),
      rares: Object.fromEntries(rares.map(word => [word.id, {box: 5, due: today + 21, seen: 2, restored: true}]))};
  }
  return {...emptyProgress(), settings: {fresh: 4, speech}};
}

export function seedChapter(storage, id, words, rares, today, speech) {
  clearPending(storage);
  storage.removeItem(STORAGE_KEY);
  return saveProgress(storage, chapterProgress(id, words, rares, today, speech));
}
