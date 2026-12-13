import test from 'node:test';
import assert from 'node:assert/strict';
import { sample, play, models, modes, settings, current } from './simulate.mjs';
import { isBig } from '../../../../products/word-guild/guild/srs.mjs';

test('白紙時計の代用は4秒・12マスで元のQuestと同じ結果', () => {
  for (let i = 0; i < 100; i++) {
    const s = sample('白紙卿', i);
    for (const p of Object.values(models)) {
      assert.deepEqual(play(s, p, current), play(s, p, current, { splitClock: true }));
    }
  }
});
test('白紙なし・上限2・最適操作の境界、同じ試行の再現', () => {
  for (let i = 0; i < 30; i++) {
    const s = sample('白紙卿', i);
    const one = play(s, models.初心者, current);
    assert.deepEqual(one, play(sample('白紙卿', i), models.初心者, current));
    assert.equal(play(s, models.初心者, { ...current, cap: 0 }).blanks, 0);
    assert(play(s, models.初心者, { ...current, cap: 2 }).peak <= 2);
    const ideal = play(s, models.最適操作, current);
    assert.equal(ideal.clean, 19);
    assert.equal(ideal.perfect, 1);
    assert.equal(ideal.hearts, 5);
    assert.equal(ideal.total - ideal.battle, 7 * (2800 + 560));
  }
});
test('全対象で出題と設定を検査し、同一試行で心4→5→6の成功が逆転しない', () => {
  for (const mode of modes) {
    const configs = settings(mode);
    for (let i = 0; i < 30; i++) {
      const s = sample(mode, i);
      const big = s.groups.flat().filter(isBig);
      if (mode === '通常') assert.equal(big.length, 0);
      if (mode === '大物入り') assert.equal(big.length, 1);
      if (mode === '初配達') assert.equal(Object.keys(s.progress.words).length, 0);
      if (mode === '開発対決') assert(s.groups.flat().every((w) => s.progress.words[w.id].box === 3));
      for (const p of Object.values(models)) {
        const rs = configs.map((c) => play(s, p, c));
        if (configs.some((c) => c.name === '心4')) {
          assert(rs[1].win <= rs[0].win && rs[0].win <= rs[2].win);
        }
        if (!s.boss) assert(rs.every((r) => r.blanks === 0));
      }
    }
  }
});
