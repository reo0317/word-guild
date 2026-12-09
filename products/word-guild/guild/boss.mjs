// 白紙卿の出題と白紙の時計。画面や保存先には触れない。
import {spelling} from './board.mjs';
import {isBig, isRestored} from './srs.mjs';

export const BOSS_BLANK_INTERVAL = 4000;
export const BOSS_BLANK_LIMIT = 12;

export const bossUnlocked = progress => progress.gates?.includes(6) ?? false;

export function pickBossBoards(words, progress) {
  const restored = words.filter(word => isRestored(progress.words[word.id]))
    .sort((a, b) => progress.words[a.id].box - progress.words[b.id].box);
  const used = new Set();
  function wardBoard(ch) {
    const meanings = new Set();
    const spellings = new Set();
    const group = [];
    for (const word of restored) {
      if (word.ch !== ch || isBig(word) || used.has(word.id)) continue;
      const text = spelling(word.w);
      if (meanings.has(word.ja) || spellings.has(text)) continue;
      group.push(word);
      used.add(word.id);
      meanings.add(word.ja);
      spellings.add(text);
      if (group.length === 3) break;
    }
    return group;
  }
  const boards = [1, 2, 3, 4, 5, 6].map(wardBoard);
  const big = restored.find(isBig);
  const last = big ? [big] : wardBoard(6);
  if (boards.some(group => group.length !== 3) || (!big && last.length !== 3)) return [];
  return [...boards, last];
}

export const emptyBlanks = () => ({elapsed: 0, cells: []});

export function advanceBlanks(state, ms, size, rand) {
  const limit = Math.min(size, BOSS_BLANK_LIMIT);
  if (!(ms > 0) || state.cells.length >= limit) return state;
  let elapsed = state.elapsed + ms;
  if (elapsed < BOSS_BLANK_INTERVAL) return {...state, elapsed};
  const cells = [...state.cells];
  const available = Array.from({length: size}, (_, i) => i).filter(i => !cells.includes(i));
  while (elapsed >= BOSS_BLANK_INTERVAL && cells.length < limit) {
    elapsed -= BOSS_BLANK_INTERVAL;
    cells.push(available.splice(Math.floor(rand() * available.length), 1)[0]);
  }
  return {elapsed, cells};
}
