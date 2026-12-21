import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CHAPTERS, chapterProgress, reviewStorage, seedChapter} from '../products/word-guild/guild/review.mjs';
import {loadProgress, serializeProgress, validateProgress} from '../products/word-guild/guild/store.mjs';
import {buildMap} from '../products/word-guild/guild/stages.mjs';
import {visitors} from '../products/word-guild/guild/rare.mjs';

const data = name => JSON.parse(fs.readFileSync(new URL(`../products/word-guild/data/${name}.json`, import.meta.url)));
const words = data('words'), rares = data('rare');
const TODAY = 20443;
const at = (id, today = TODAY) => { const progress = chapterProgress(id, words, rares, today); return {progress, map: buildMap(words, progress, today)}; };

test('どの場面の記録も、保存して読み直しても変わらず、絵がある', () => {
  for (const {id, art} of CHAPTERS) {
    const {progress} = at(id);
    assert.deepEqual(validateProgress(JSON.parse(JSON.stringify(serializeProgress(progress)))), progress, id);
    assert.ok(fs.existsSync(new URL(`../products/word-guild/${art}`, import.meta.url)), art);
  }
});

test('場面ごとに、見せたいものが出る状態になっている', () => {
  const missing = words.filter(word => word.shelf === 1 && !at('letter').progress.words[word.id]);
  assert.equal(missing.length, 3);
  assert.ok(at('fog').map.fog);
  assert.ok(!at('letter').map.fog);
  for (let day = 0; day < 14; day++) { // どの日に開いても、まれびとが訪れている家がある
    const {progress, map} = at('night', TODAY + day);
    assert.ok(visitors(map, rares, progress, TODAY + day)[0] >= 1);
  }
  assert.equal(at('gate').progress.gates.length, 0);
  assert.equal(at('boss').progress.ending, null);
  assert.equal(Object.keys(at('album').progress.words).length + Object.keys(at('album').progress.rares).length, 1680);
});

test('ふだんの記録には触れない', () => {
  const store = new Map([['wordGuild.progress.v1', 'mine']]);
  const local = {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k)};
  const review = reviewStorage(local);
  seedChapter(review, 'boss', words, rares, TODAY);
  assert.equal(loadProgress(review).progress.gates.length, 6);
  assert.equal(store.get('wordGuild.progress.v1'), 'mine');
  const blocked = reviewStorage(null);
  seedChapter(blocked, 'gate', words, rares, TODAY);
  assert.equal(loadProgress(blocked).progress.quests, 40, '保存できなくても、この起動中は見られる');
});
