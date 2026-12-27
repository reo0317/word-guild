import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bindInfo, infoDialog} from '../products/word-guild/guild/map.mjs';
import {helpHtml} from '../products/word-guild/guild/settings.mjs';
import {grade, pickSession, reviewDay} from '../products/word-guild/guild/srs.mjs';

test('依頼・霧・明日の説明をクリックとキー操作で開き、×で閉じたら元へ戻す', () => {
  const triggers = new Map(['.gq-daily[role="button"]', '.gq-fog-count', '.gq-tomorrow'].map(key => [key, {focus(options) {this.focused = options;}}]));
  let html = '', open = false, removed = 0, onClose;
  const dialog = {
    remove() {removed++;},
    addEventListener(event, callback) {assert.equal(event, 'close'); onClose = callback;},
    showModal() {open = true;},
  };
  const view = {
    querySelector(selector) {return selector === '.gq-fog-intro' ? dialog : triggers.get(selector);},
    insertAdjacentHTML(position, markup) {assert.equal(position, 'beforeend'); html = markup;},
  };
  bindInfo(view, {kind: 'finish', goal: 2, count: 1});
  for (const [selector, trigger] of triggers) {
    trigger.onclick();
    assert.equal(open, true);
    assert.match(html, /class="gq-fog-intro"/);
    assert.match(html, /method="dialog"/);
    assert.match(html, /aria-label="とじる"/);
    if (selector.includes('daily')) {
      assert.match(html, /毎日ひとつおまけの依頼/);
      assert.match(html, /配達を2回やりとげる　1\/2/);
    } else if (selector.includes('fog')) assert.match(html, /12語以上たまると霧が出ます\n.*\n届け終えるとその日は霧が晴れます/);
    else assert.match(html, /3日後 7日後 21日後と\n[^]*次の配達からまた出ます/);
    onClose();
    assert.deepEqual(trigger.focused, {preventScroll: true});
    for (const key of ['Enter', ' ']) {
      open = false;
      let prevented = false;
      trigger.onkeydown({key, preventDefault() {prevented = true;}});
      assert.ok(open && prevented);
    }
  }
  assert.equal(removed, 9);
});

test('説明の見出しと本文をHTMLとして解釈しない', () => {
  assert.match(infoDialog('<依頼>', '<script>'), /&lt;依頼&gt;/);
  assert.doesNotMatch(infoDialog('<依頼>', '<script>'), /<script>/);
});

test('設定の「遊び方と復習のしくみ」に書いた日数と語数が、実際の決まりと合う', () => {
  const html = helpHtml();
  const day = result => { let state, at = 0; const gaps = []; for (const r of result) { state = grade(state, r, at); gaps.push(state.due - at); at = state.due; } return gaps; };
  assert.deepEqual(day(['clean', 'clean', 'clean']), [3, 7, 21]);
  assert.match(html, /<b>3日後<\/b> → <b>7日後<\/b> → <b>21日後<\/b>/);
  assert.deepEqual(day(['taught', 'clean', 'clean']), [0, 1, 3], 'おしえてのあとは、その日のうち → 1日後 → 3日後');
  assert.match(html, /おしえてを使った言葉は 1日後からやり直し/);
  const words = JSON.parse(readFileSync(new URL('../products/word-guild/data/words.json', import.meta.url), 'utf8')).slice(0, 60);
  const progress = {words: Object.fromEntries(words.slice(0, 30).map(w => [w.id, {box: 3, due: 5, seen: 1}]))};
  const count = fog => pickSession(words, progress, 5, 12, null, fog).flat().filter(w => progress.words[w.id]).length;
  assert.equal(count(false), 9); assert.match(html, /ふだんは復習が9語まで/);
  assert.equal(count(true), 12); assert.match(html, /復習が12語以上たまると霧が出て すべて復習になる/);
  assert.match(html, /正解のないまま15秒たつと攻撃される/);
});

test('次の復習の日は、期限が来ていれば今日、ほかは明日・何日後', () => {
  assert.equal(reviewDay(undefined, 10), '');
  assert.deepEqual([7, 10, 11, 13, 31].map(due => reviewDay({box: 3, due}, 10)), ['今日', '今日', '明日', '3日後', '21日後']);
});
