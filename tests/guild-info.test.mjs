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
    } else if (selector.includes('fog')) assert.match(html, /12語たまると霧が出ます\n.*12語すべて復習です\n届け終えると霧が晴れて\nその日と次の日は出ません/);
    else assert.match(html, /3日後に戻ってきます\n復習の日にまた自力で解けると\n次は7日後 その次は21日後です\n\n助けを借りた言葉は\n今日の復習に戻ります/);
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
  assert.deepEqual(day(['clean', 'clean', 'clean', 'clean']).slice(2), [21, 21]); assert.match(html, /21日後のあとは21日ごと/);
  assert.deepEqual(day(['taught', 'clean', 'clean']), [0, 1, 3], 'おしえてのあとは、その日のうち → 1日後 → 3日後');
  assert.match(html, /おしえて<\/th><td><b>今日<\/b><br>そのあと自力で解けると <b>1日後<\/b>から/);
  assert.deepEqual(day(['hint', 'clean', 'clean']), [0, 1, 3], 'はじめての言葉のヒントは、1日後から');
  assert.deepEqual(day(['clean', 'hint', 'clean']), [3, 0, 7], '前に覚えた言葉のヒントは、続きの日数へ');
  assert.match(html, /ヒント<\/th><td><b>今日<\/b><br>そのあと自力で解けると 前の続きから<br>（はじめての言葉は<b>1日後<\/b>から）/);
  assert.equal(grade({box: 3, due: 5, seen: 1}, 'clean', 3).due, 5); assert.match(html, /復習の日より前に解いても 日は変わらない/);
  const words = JSON.parse(readFileSync(new URL('../products/word-guild/data/words.json', import.meta.url), 'utf8')).slice(0, 60);
  const progress = {words: Object.fromEntries(words.slice(0, 30).map(w => [w.id, {box: 3, due: 5, seen: 1}]))};
  const count = fog => pickSession(words, progress, 5, 12, null, fog).flat().filter(w => progress.words[w.id]).length;
  assert.equal(count(false), 9); assert.match(html, /ふだん<\/th><td>復習の日が来た言葉は9語まで<br>残りは新しい言葉/);
  assert.equal(count(true), 12); assert.match(html, /復習の日が来た言葉が12語たまると<br>霧が出て 12語すべて復習になる<br>届け終えると晴れて その日と次の日は出ない/);
  assert.match(html, /正解のないまま15秒たつと紙魚に攻撃される<br>（13文字以上の大物は25秒）/);
  assert.match(html, /助けを借りた言葉が 最後に3つまで出直してくる/);
});

test('次の復習の日は、期限が来ていれば今日、ほかは明日・何日後', () => {
  assert.equal(reviewDay(undefined, 10), '');
  assert.deepEqual([7, 10, 11, 13, 31].map(due => reviewDay({box: 3, due}, 10)), ['今日', '今日', '明日', '3日後', '21日後']);
});
