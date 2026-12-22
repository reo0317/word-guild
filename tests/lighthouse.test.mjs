import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { artBox, artFile, setLighthouse, townFile } from '../products/word-guild/guild/art.mjs';

const product = new URL('../products/word-guild/', import.meta.url);
const TOWN = ['key', 'post', 'ward1', 'ward2', 'ward3', 'ward4', 'ward5', 'ward6'];

test('町の絵の灯台は、最後まで届けたあとだけ灯る', () => {
  setLighthouse(false);
  const dark = TOWN.map(artFile);
  setLighthouse(true);
  const lit = TOWN.map(artFile);
  assert.equal(artFile('open1'), 'art/key-visual.webp', 'はじまりの物語は、灯らないころの絵のまま');
  assert.equal(artFile('tsumugi'), 'art/tsumugi-normal.webp');
  assert.match(artBox('ward6'), /art\/ward-6-lit\.webp/);
  assert.equal(townFile('art/ward-6.webp'), 'art/ward-6-lit.webp');
  setLighthouse(false);
  TOWN.forEach((name, i) => {
    assert.doesNotMatch(dark[i], /-lit/);
    assert.equal(lit[i], dark[i].replace('.webp', '-lit.webp'));
    assert.ok(existsSync(new URL(dark[i], product)) && existsSync(new URL(lit[i], product)), name);
  });
});
