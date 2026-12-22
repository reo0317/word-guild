import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const directory = new URL('../data/work/kamishibai/color/', import.meta.url);
const data = name => JSON.parse(readFileSync(
  new URL(`../products/word-guild/data/${name}.json`, import.meta.url), 'utf8',
));
const scenes = [...data('scenes').scenes, data('ending')];
const cut = new URL('../products/word-guild/art/work/kami/parts/cut/', import.meta.url);

function readRows(filename) {
  return readFileSync(new URL(filename, directory), 'utf8')
    .split('\n')
    .filter(line => line.startsWith('| ') && line.endsWith(' |'))
    .map(line => line.slice(2, -2).split(' | '));
}

const library = readRows('library.md');
const backgrounds = new Set(library.filter(([id]) => /^cbg-/.test(id)).map(([id]) => id));
const [variantHeader, ...variantRows] = readRows('variants.md');
const variantBackgrounds = new Set(variantRows.map(([id]) => id));
const tones = new Set(library.flatMap(([id]) => /^(?:昼|夜|夕|火|暗|灯|霧|濃霧|夕霧|夜霧|夜明け|夜光)(?:・|$)/.test(id) ? id.split('・') : []));
const puppets = new Map(library.filter(([id]) => /^cpuppet-/.test(id)).map(
  ([id, , ...poses]) => [id, poses],
));

test('カラー紙芝居の背景差分は既存の背景を元にする', () => {
  assert.deepEqual(variantHeader, [
    'id', '元の背景', '変えること（英語で、画像編集の指示として具体的に）', '使うカード',
  ]);
  const ids = new Set();
  for (const row of variantRows) {
    assert.equal(row.length, 4);
    const [id, base, instruction, cards] = row;
    assert.ok(backgrounds.has(base), `${id}の未定義の元背景 ${base}`);
    assert.ok(id.startsWith(`${base}--`), `${id}の元背景と接頭辞`);
    assert.match(id.slice(base.length + 2), /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(!ids.has(id) && !backgrounds.has(id), `背景IDが重複 ${id}`);
    assert.ok(instruction && cards, `${id}の編集指示と使用カード`);
    ids.add(id);
  }
});

for (const { shelf, title, lines } of scenes) {
  const nn = String(shelf).padStart(2, '0');

  test(`カラー紙芝居 ${nn} ${title}`, () => {
    const board = readRows(`scene-${nn}.md`);
    assert.deepEqual(board.shift(), [
      '#', '文', '背景', '人物（シート-ポーズ番号、向き、位置）', '記号', '絵の説明',
    ]);
    assert.deepEqual(board.map(row => row[1]), lines, '文の件数、順序、原文が一致する');

    for (const [index, cells] of board.entries()) {
      const label = `場面${nn}の${index + 1}行目`;
      assert.equal(cells.length, 6, label);
      const [number, , background, people, icon, description] = cells;
      assert.equal(number, String(index + 1), label);
      const [, place, tone] = /^([a-z0-9-]+)(?:（(.+)）)?$/.exec(background) ?? [];
      assert.ok(
        backgrounds.has(place) || variantBackgrounds.has(place) || place === 'bg-storm',
        `${label}の未定義背景 ${background}`,
      );
      assert.ok(tone === undefined || tones.has(tone), `${label}の未定義の光 ${tone}`);
      assert.ok(description, `${label}の絵の説明`);

      if (people !== 'なし') {
        const positions = [];
        for (const person of people.split('<br>')) {
          const match = /^(cpuppet-[a-z0-9-]+)-([1-6])、(?:右|左|奥)向き、x=(0\.\d{2}|1\.00)$/.exec(person);
          assert.ok(match, `${label}の人物指定 ${person}`);
          const [, id, pose, x] = match;
          const poses = puppets.get(id);
          assert.equal(poses?.length, 6, `${label}の人物シート ${id}`);
          assert.match(poses[Number(pose) - 1], /^(?:右|左|奥)／.+$/);
          // Compare hundredths so exactly 0.16 is accepted without rounding error.
          const position = Number(x.replace('.', ''));
          assert.ok(position >= 8 && position <= 92, `${label}の人物位置 ${x} は0.08〜0.92`);
          positions.push(position);
        }
        positions.sort((a, b) => a - b);
        for (let i = 1; i < positions.length; i++) {
          assert.ok(positions[i] - positions[i - 1] >= 16, `${label}の人物間隔は0.16以上`);
        }
      }

      if (icon === 'なし') continue;
      const [, part] = /^(cicons-\d{2}-\d{1,2}|cprop-[a-z]+-\d)（(?:大写し|回想)）$/.exec(icon) ?? [];
      assert.ok(part, `${label}の記号指定 ${icon}`);
      assert.equal(people, 'なし', `${label}の大写しに人物は重ねない`);
      assert.ok(existsSync(new URL(`${part}.png`, cut)), `${label}の小物の絵 ${part}`);
    }
  });
}

test('灯台は、最後の夜まで灯らない', () => {
  for (const { shelf } of scenes) {
    for (const [index, [, , background]] of readRows(`scene-${String(shelf).padStart(2, '0')}.md`).slice(1).entries()) {
      if (/lamp-lit$|dawn-clear|（灯）/.test(background) && !/hill|dock|street/.test(background)) {
        assert.ok(shelf === 57 && index >= 5, `場面${shelf}の${index + 1}枚目 ${background}`);
      }
    }
  }
});

test('紙芝居の先読みは、使う絵を重複なく実在のファイルから読む', async () => {
  const {warmCards, sceneCards} = await import('../products/word-guild/guild/kami-play.mjs');
  const {readFileSync, existsSync} = await import('node:fs');
  const {fileURLToPath} = await import('node:url');
  const kami = JSON.parse(readFileSync(new URL('../products/word-guild/data/kamishibai.json', import.meta.url)));
  const ending = JSON.parse(readFileSync(new URL('../products/word-guild/data/ending.json', import.meta.url)));
  const urls = [];
  class FakeImage { set src(url) { urls.push(url); } }
  const cards = sceneCards(kami, {shelf: 57, lines: ending.lines});
  assert.equal(cards.length, ending.lines.length);
  assert.equal(warmCards([...cards, cards[0]], FakeImage), ending.lines.length);
  assert.ok(urls.every(url => existsSync(fileURLToPath(url))));
  assert.equal(warmCards(null, FakeImage), 0);
});
