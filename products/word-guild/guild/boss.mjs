// 白紙卿の出題と白紙の時計。画面や保存先には触れない。
import {spelling} from './board.mjs';
import {isBig, isRestored} from './srs.mjs';

export const BOSS_BLANK_INTERVAL = 4000;
export const BOSS_BLANK_LIMIT = 12;
export const BOSS_RULE = {interval: BOSS_BLANK_INTERVAL, limit: BOSS_BLANK_LIMIT};

// 門の前の白紙卿。1〜5区の門の最後の盤面に立ち、先の門ほど多くの字を消す。6区の門には出ず、灯台で待つ。
const GUARD_LIMITS = [3, 4, 5, 7, 8];
export const guardRule = ch => GUARD_LIMITS[ch - 1] ? {interval: BOSS_BLANK_INTERVAL, limit: GUARD_LIMITS[ch - 1]} : null;

// 紙魚が3匹そろう組を最後へ回す（大物の1匹だけの盤面を、白紙卿の前に置かない）。
export function guardGroups(groups) {
  const i = groups.findLastIndex(group => group.length === 3);
  return i < 0 ? groups : [...groups.slice(0, i), ...groups.slice(i + 1), groups[i]];
}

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

export function advanceBlanks(state, ms, size, rand, {interval, limit: most} = BOSS_RULE) {
  const limit = Math.min(size, most);
  if (!(ms > 0) || state.cells.length >= limit) return state;
  let elapsed = state.elapsed + ms;
  if (elapsed < interval) return {...state, elapsed};
  const cells = [...state.cells];
  const available = Array.from({length: size}, (_, i) => i).filter(i => !cells.includes(i));
  while (elapsed >= interval && cells.length < limit) {
    elapsed -= interval;
    cells.push(available.splice(Math.floor(rand() * available.length), 1)[0]);
  }
  return {elapsed, cells};
}
