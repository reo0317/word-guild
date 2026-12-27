import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { captionLines, phraseBreaks, phrases } from '../products/word-guild/guild/phrase.mjs';

const data = name => JSON.parse(readFileSync(
  new URL(`../products/word-guild/data/${name}.json`, import.meta.url), 'utf8',
));
const captions = [...data('scenes').scenes, data('ending')].flatMap(scene => scene.lines);

test('切れ目を入れても、文の字は変わらない', () => {
  for (const text of captions) {
    assert.equal(phraseBreaks(text).replaceAll('\u200B', ''), text);
    for (const max of [15.5, 19.8]) assert.equal(captionLines(text, max).join(''), text);
  }
});

test('助詞や句読点は、行の頭に来ない', () => {
  for (const text of captions) {
    for (const part of [...phrases(text).slice(1), ...captionLines(text).slice(1)]) {
      assert.doesNotMatch(part, /^[、。！？」』）ーゃゅょん]/, `${text} → ${part}`);
      assert.doesNotMatch(part, /^[をがはにへ](?![ぁ-ん一-龠])/, `${text} → ${part}`);
    }
  }
});

test('字幕は、文と読点の切れ目で分かれる', () => {
  assert.deepEqual(captionLines('「払った！」「もらってない！」声がぶつかるたび、窓の霧が濃くなる'), [
    '「払った！」「もらってない！」', '声がぶつかるたび、窓の霧が濃くなる',
  ]);
  assert.deepEqual(captionLines('カフェの店主は戻ったレビューを声に出して読んだ。まず悪いほうから'), [
    'カフェの店主は', '戻ったレビューを声に出して読んだ。', 'まず悪いほうから',
  ]);
  assert.deepEqual(captionLines('「読んでください」「言葉はもう要らない」紙の手が手紙を裂きかけた', 19.8), [
    '「読んでください」', '「言葉はもう要らない」', '紙の手が手紙を裂きかけた',
  ]);
});

test('字幕は、次の語にかかる所や短い語のあとで分けない', () => {
  assert.deepEqual(captionLines('ツムギはランプを握り直して最初の石段を踏んだ'), ['ツムギはランプを握り直して', '最初の石段を踏んだ']);
  assert.deepEqual(captionLines('ある朝、白い霧が出て手紙の言葉が消えはじめた'), ['ある朝、白い霧が出て', '手紙の言葉が消えはじめた']);
  assert.deepEqual(captionLines('なのに、名前の欄はまっ白だ'), ['なのに、名前の欄はまっ白だ']);
});

test('字幕は、どのスマホの幅でも3行の枠に入る', () => {
  for (const text of captions) {
    for (const max of [15.5, 18.9, 19.8, 22.2]) {
      const lines = captionLines(text, max);
      assert.ok(lines.length <= 3, `${max}字：${lines.join('／')}`);
      for (const line of lines) assert.ok(line.replace(/[、。]$/, '').length <= Math.ceil(max) + 2, `${max}字：${line}`);
    }
  }
});

test('字幕の終わりに句点は付けず、1枚の読点は3つまでにする', () => {
  for (const text of captions) {
    assert.doesNotMatch(text, /。$/, text);
    assert.ok((text.match(/、/g) ?? []).length <= 3, text);
  }
});
