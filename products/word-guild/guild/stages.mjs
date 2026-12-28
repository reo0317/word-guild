// 坂道の地図。DOM・保存先を触らず、words.json の順で石段を組む。
import {CHAPTER_NAMES} from './chapters.mjs';
import {HEAVY_DUE, LIT_BOX, MAX_BOX, isDue, isRestored} from './srs.mjs';

// step は街灯内の1始まり。lit / gold は該当語数（total と同数で点灯）。
// tomorrow は明日期限になる全ID（期限切れは含めない）。fog は真偽値。
// 霧は2日続けて出さない。1日1回だけの人が、毎日復習だけになって先の手紙へ進めなくなるのを防ぐ。
const clearedLately = (day, today) => day > 0 && (day === today || day === today - 1);

export function buildMap(words, progress, today) {
  const wards = [];
  const positions = [];
  const state = word => progress.words[word.id];
  for (const word of words) {
    let ward = wards.find(w => w.ch === word.ch);
    if (!ward) {
      ward = {ch: word.ch, name: CHAPTER_NAMES[word.ch - 1] ?? `${word.ch}区`, gate: 'hidden', lamps: []};
      wards.push(ward);
    }
    let lamp = ward.lamps.find(l => l.shelf === word.shelf);
    if (!lamp) {
      lamp = {shelf: word.shelf, total: 0, got: 0, lit: 0, gold: 0, steps: []};
      ward.lamps.push(lamp);
    }
    if (lamp.total % 5 === 0) {
      const step = {ids: [], passed: true};
      lamp.steps.push(step);
      positions.push({ch: ward.ch, shelf: lamp.shelf, step: lamp.steps.length, entry: step});
    }
    const step = lamp.steps.at(-1);
    step.ids.push(word.id);
    step.passed &&= isRestored(state(word));
    lamp.total++;
    if (isRestored(state(word))) lamp.got++;
    if (isRestored(state(word)) && state(word)?.box >= LIT_BOX) lamp.lit++;
    if (isRestored(state(word)) && state(word)?.box >= MAX_BOX) lamp.gold++;
  }
  for (const ward of wards) {
    for (const lamp of ward.lamps) lamp.done = lamp.got === lamp.total;
    ward.gate = progress.gates?.includes(ward.ch) ? 'cleared'
      : ward.lamps.every(l => l.steps.every(s => s.passed)) ? 'open' : 'hidden';
  }
  const position = positions.find(p => !p.entry.passed) ?? positions.at(-1);
  const blocked = wards.find(w => w.gate !== 'cleared' && position && w.ch < position.ch);
  const lastLamp = blocked?.lamps.at(-1);
  const here = blocked ? {ch: blocked.ch, shelf: lastLamp.shelf, step: lastLamp.steps.length, gate: true} : position ? {ch: position.ch, shelf: position.shelf, step: position.step} : null;
  const current = positions.indexOf(position);
  const next = positions.slice(current, current + 2).flatMap(p => p.entry.ids)
    .filter(id => !isRestored(progress.words[id])).slice(0, 3);
  const dueWords = words.filter(w => isDue(state(w), today))
    .sort((a, b) => state(a).due - state(b).due || a.shelf - b.shelf || a.id.localeCompare(b.id));
  const result = {wards, here, next, due: dueWords.slice(0, 3).map(w => w.id), dueCount: dueWords.length,
    fog: dueWords.length >= HEAVY_DUE && !clearedLately(progress.fogDay, today),
    tomorrow: words.filter(w => state(w)?.due === today + 1).map(w => w.id)};
  return result;
}

// 同じ盤面に並ぶ紙魚の見分け。種族・区・インクがすべて同じ組ができたら、あとの方のインクを
// まだ使っていないものへ替える（インクは区ごとに3色なので、1盤面の3体までは必ず分けられる）。
// specs は盤面の順の紙魚の設計値、wards は同じ順の区の番号。入力は変えず、新しい配列を返す。
// まれびと（夜色）は、もともと他と見分けがつくので数えない。
export function separateSpecs(specs, wards = [], inks = 3) {
  const used = new Set();
  return specs.map((spec, i) => {
    if (spec.kind === 'rare') return spec;
    const key = ink => [spec.species, wards[i] ?? 0, ink].join('/');
    let next = spec;
    if (used.has(key(spec.ink % inks))) {
      const free = Array.from({length: inks}, (_, k) => (spec.ink + k) % inks).find(ink => !used.has(key(ink)));
      if (free !== undefined) next = {...spec, ink: free};
    }
    used.add(key(next.ink % inks));
    return next;
  });
}

// 同順位は元の語順。入力配列・進捗は変更しない。戻り値は語オブジェクト。
const distinctPrompts = words => {
  const seen = new Set();
  return words.filter(word => {
    if (seen.has(word.ja)) return false;
    seen.add(word.ja);
    return true;
  });
};

export function gateWords(words, progress, ch) {
  return distinctPrompts(words.filter(w => w.ch === ch).sort((a, b) =>
    (progress.words[a.id]?.box ?? 0) - (progress.words[b.id]?.box ?? 0)
    || (progress.words[a.id]?.due ?? 0) - (progress.words[b.id]?.due ?? 0))).slice(0, 12);
}

// 次区の最初の石段から、新出の通常語を1盤面分選ぶ。
export function gateArrivalWords(words, progress, ch) {
  const next = words.find(w => w.ch > ch);
  if (!next) return [];
  return distinctPrompts(words.filter(w => w.ch === next.ch && w.shelf === next.shelf).slice(0, 5)
    .filter(w => !progress.words[w.id])).slice(0, 3);
}

export function accessibleWords(words, map) {
  return words.filter(word => word.ch <= (map.here?.ch ?? 6));
}
