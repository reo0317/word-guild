// node run.mjs [各条件の試行数]。引数なしで本報告の表を再生成する。
import { sample, play, models, modes, settings, seed } from './simulate.mjs';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { spelling } from '../../../../products/word-guild/guild/board.mjs';
import { isBig } from '../../../../products/word-guild/guild/srs.mjs';

const N = Number(process.argv[2] ?? 1200);
assert(Number.isInteger(N) && N >= 2);
const summary = [],
  mix = [],
  failures = [];
const sum = (a) => a.reduce((x, y) => x + y, 0);
const avg = (a) => (a.length ? sum(a) / a.length : NaN);
const percentile = (a, p) => a.slice().sort((x, y) => x - y)[Math.ceil(p * a.length) - 1] ?? NaN;
const fmt = (v) => (Number.isFinite(v) ? +v.toFixed(3) : '');
const mean = (rows, k) => fmt(avg(rows.map((r) => r[k])));
const nIf = (rows, fn) => rows.filter(fn).length;
const pct = (n, d = N) => fmt((n * 100) / d);
const csv = (file, rows) => {
  const keys = Object.keys(rows[0]);
  writeFileSync(
    new URL(file + '.csv', import.meta.url),
    [keys, ...rows.map((r) => keys.map((k) => r[k]))].map((a) => a.join(',')).join('\n') + '\n',
  );
};
function summarize(mode, model, c, results, base) {
  const won = results.filter((r) => r.win),
    lost = results.filter((r) => !r.win);
  const times = won.map((r) => r.total / 1000);
  const diff = results.map((r, i) => r.win - base[i].win);
  const d = avg(diff),
    half = 196 * Math.sqrt(sum(diff.map((x) => (x - d) ** 2)) / (N * (N - 1)));
  const failStage = Object.fromEntries(
    ['読解', '想起', '頭文字後', '支援操作', '探索', '白紙確認', 'なぞり', '誤答後'].map((k) => [
      k,
      nIf(lost, (r) => r.loss === k),
    ]),
  );
  const failWhere = Object.fromEntries(
    ['本戦短語', '本戦大物', '再戦短語', '再戦大物'].map((k) => [k, nIf(lost, (r) => r.where === k)]),
  );
  assert.equal(sum(Object.values(failStage)), lost.length);
  assert.equal(sum(Object.values(failWhere)), lost.length);
  const labels = { 対象: mode, モデル: model, 設定: c.name };
  failures.push({
    ...labels,
    撤退: lost.length,
    ...failWhere,
    ...failStage,
    ...Object.fromEntries(
      Array.from({ length: 8 }, (_, i) => ['第' + (i + 1) + '面', nIf(lost, (r) => r.last === i + 1)]),
    ),
    以降: nIf(lost, (r) => r.last > 8),
  });
  const reached = sum(results.map((r) => r.reachedBig)),
    retry = sum(results.map((r) => r.reachedRetryBig));
  summary.push({
    ...labels,
    初期心: c.hearts,
    通常秒: c.idle / 1000,
    大物秒: c.big / 1000,
    大物再戦秒: (c.retryBig ? c.big : c.idle) / 1000,
    白紙秒: c.interval / 1000,
    上限: c.cap,
    支援待ち倍率: c.waitScale,
    即おしえて: Number(!!c.immediateTeach),
    試行: N,
    成功: won.length,
    撤退: lost.length,
    成功率pct: pct(won.length),
    改善件数: diff.filter((x) => x > 0).length,
    悪化件数: diff.filter((x) => x < 0).length,
    差pt: fmt(100 * d),
    差95半幅pt: fmt(half),
    成功残心: mean(won, 'hearts'),
    全残心: mean(results, 'hearts'),
    無傷成功pct: pct(nIf(won, (r) => r.hearts === c.hearts)),
    完全成功pct: pct(nIf(won, (r) => r.perfect)),
    成功秒平均: fmt(avg(times)),
    成功秒中央値: fmt(percentile(times, 0.5)),
    成功秒P90: fmt(percentile(times, 0.9)),
    成功操作秒: fmt(avg(won.map((r) => r.battle / 1000))),
    全秒平均: fmt(avg(results.map((r) => r.total / 1000))),
    ヒント: mean(results, 'hint'),
    おしえて: mean(results, 'teach'),
    自動攻撃: mean(results, 'auto'),
    成功ヒント: mean(won, 'hint'),
    成功おしえて: mean(won, 'teach'),
    誤答: mean(results, 'miss'),
    初答自力: mean(results, 'clean'),
    復元印: mean(results, 'stamps'),
    白紙累計: mean(results, 'blanks'),
    経路白紙回数: mean(results, 'hidden'),
    最大同時白紙: Math.max(...results.map((r) => r.peak)),
    上限到達: c.cap ? nIf(results, (r) => r.peak === c.cap) : '',
    大物到達: reached,
    大物正解: sum(results.map((r) => r.bigSolved)),
    大物被弾件数: nIf(results, (r) => r.damageBig > 0),
    大物再戦到達: retry,
    大物再戦被弾件数: nIf(results, (r) => r.damageRetryBig > 0),
  });
}
for (const mode of modes) {
  const configs = settings(mode);
  const blocks = Object.entries(models).map(([name, p]) => ({ name, p, runs: configs.map(() => []) }));
  const box = [0, 0, 0, 0, 0, 0];
  let letters = 0,
    big = 0,
    due = 0;
  for (let i = 0; i < N; i++) {
    const s = sample(mode, i);
    for (const w of s.groups.flat()) {
      const entry = s.progress.words[w.id];
      box[entry?.box ?? 0]++;
      letters += spelling(w.w).length;
      big += +isBig(w);
      due += +(entry?.due <= 20000);
    }
    for (const { p, runs } of blocks) configs.forEach((c, j) => runs[j].push(play(s, p, c)));
  }
  mix.push({
    対象: mode,
    試行: N,
    延べ語: sum(box),
    平均長: fmt(letters / sum(box)),
    大物: big,
    期限内訳当日以前: due,
    未出: box[0],
    箱1: box[1],
    箱2: box[2],
    箱3: box[3],
    箱4: box[4],
    箱5: box[5],
  });
  for (const { name, runs } of blocks) configs.forEach((c, j) => summarize(mode, name, c, runs[j], runs[0]));
  console.log(mode, configs.length * blocks.length * N);
}
csv('results', summary);
csv('failures', failures);
csv('prompts', mix);
console.log({ node: process.version, seed, N, conditions: summary.length, plays: N * summary.length });
