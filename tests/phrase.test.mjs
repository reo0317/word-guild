import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { clauses, phraseBreaks, phrases } from '../products/word-guild/guild/phrase.mjs';

const data = name => JSON.parse(readFileSync(
  new URL(`../products/word-guild/data/${name}.json`, import.meta.url), 'utf8',
));
const captions = [...data('scenes').scenes, data('ending')].flatMap(scene => scene.lines);

test('切れ目を入れても、文の字は変わらない', () => {
  for (const text of captions) {
    assert.equal(phraseBreaks(text).replaceAll('\u200B', ''), text);
    assert.equal(clauses(text).flat().join(''), text.replaceAll('　', ''));
  }
});

test('助詞や句読点は、行の頭に来ない', () => {
  for (const text of captions) {
    for (const part of [...phrases(text).slice(1), ...clauses(text).flat().slice(1)]) {
      assert.doesNotMatch(part, /^[、。！？」』）ーゃゅょん]/, `${text} → ${part}`);
      assert.doesNotMatch(part, /^[をがはにへ](?![ぁ-ん一-龠])/, `${text} → ${part}`);
    }
  }
});

test('字幕は、文と読点の切れ目で分かれる', () => {
  assert.deepEqual(clauses('「払った！」「もらってない！」声がぶつかるたび、窓の霧が濃くなる。'), [
    ['「払った！」'], ['「もらってない！」'], ['声がぶつかるたび、', '窓の霧が濃くなる。'],
  ]);
  assert.deepEqual(clauses('小さな「ありがとう」が、二十も並んでいた。'), [
    ['小さな「ありがとう」が、', '二十も並んでいた。'],
  ]);
  assert.deepEqual(clauses('なのに、名前の欄はまっ白だ'), [['なのに、名前の欄はまっ白だ']]);
  assert.deepEqual(clauses('喜んでいいのよね、これ」'), [['喜んでいいのよね、これ」']]);
});
