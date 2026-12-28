// 設定の画面：音、読みあげ、クレジットへの入口。transfer のときだけ「記録の引っ越し」（App Store 版と Windows 版では出さない）
//
// openSettings(container, deps) → {close()}
//
// deps（すべて省略できる。無い項目は下の既定で補う）：
//   progress   進捗。無ければ空の進捗。読み込みで置きかえるときは、この物の中身を入れ替える（参照を保つ）
//   words      語の配列。「集めた語」の数に使う。無ければ 保存の words の数
//   storage    getItem / setItem を持つ物（localStorage）。無ければ書き出しの日の保存・読み込みを無効にする
//   dev        真なら保存しない
//   transfer   真なら「記録の引っ越し」を出す
//   back()     戻るボタンで呼ぶ。読み込みで置きかえたあとも呼ぶ
//   music      createMusic() の物。音の切り替えで setEnabled を呼ぶ
//   soundOn    音の今の状態（真偽値）。無ければ localStorage の 'kiriharePost.sound' から読む
//   setSound(on)  音の切り替えを呼び出し側で保存するとき。無ければ localStorage に保存して music.setEnabled する
//   onProgress(progress)  書き出しの日や読み込みで進捗が変わったとき
// speak などは使わない。クレジットは library.mjs の renderCredits（戻ると設定に戻る）。
import {INTERVALS, LIT_BOX, MAX_BOX, HEAVY_DUE, SESSION_SIZE, FRESH_MIN, SOLO_LETTERS} from './srs.mjs';
import {IDLE_LIMIT, IDLE_LIMIT_BIG, MAX_REVENGE} from './quest.mjs';
import {saveProgress, emptyProgress, exportText, importText, backupProgress, STORAGE_KEY} from './store.mjs';
import {onUpdateReady, applyUpdate} from './pwa.mjs';
import {renderCredits} from './library.mjs';
import {esc, setSpeechEnabled, watchSpeechVoice, waxButton} from './dom.mjs';

const SOUND_KEY = 'kiriharePost.sound';
const CSS_URL = new URL('../album.css', import.meta.url).href;
export const IMPORT_ERRORS = {
  empty: '空です。書き出した文字列を貼り付けてください',
  format: '霧晴れ郵便局の記録ではありません',
  checksum: '途中で切れています。もう一度全部をコピーしてください',
  data: '読めない内容です',
};

function ensureCss() {
  if (typeof document === 'undefined' || document.getElementById('gq-album-css')) return;
  const link = document.createElement('link');
  link.id = 'gq-album-css';
  link.rel = 'stylesheet';
  link.href = CSS_URL;
  document.head.append(link);
}

// 「集めた切手」「クエスト」「連続」の要約（読み込みの前後を並べる）。DOM は使わない。
export function summarize(progress, words) {
  const states = words ? words.filter(w => progress.words[w.id]?.box >= 1).length
    : Object.values(progress.words).filter(s => s?.box >= 1).length;
  return {stamps: states, quests: progress.quests, streak: progress.streak?.count ?? 0};
}

// 遊び方と復習の決まり。日数や語数はゲームの定数から出す。条件がいくつもある所は表にする。
export function helpHtml() {
  const after = n => `<b>${n}日後</b>`;
  const part = (title, ...lines) => `<h4>${title}</h4><p>${lines.join('<br>')}</p>`;
  const table = (title, ...rows) => `<h4>${title}</h4><table>${rows.map(([name, ...lines]) => `<tr><th scope="row">${name}</th><td>${lines.join('<br>')}</td></tr>`).join('')}</table>`;
  return `<details class="gs-help" id="gs-help"><summary>遊び方と復習のしくみ</summary>
    ${part('なぞる', '日本語に合う英単語を上下左右になぞる', '1マス戻ると1文字取り消せる', '指を離すと答え合わせ 何度でもやり直せる')}
    ${part('助けを借りる', '「ヒント」で頭文字が光る', '「おしえて」で綴りと道が見える なぞるのは自分', 'どちらも使わずに解くと「自力」', 'まちがえたあとでも自力になる')}
    ${part('攻撃とハート', `正解のないまま${IDLE_LIMIT / 1000}秒たつと紙魚に攻撃される`, `（${SOLO_LETTERS}文字以上の大物は${IDLE_LIMIT_BIG / 1000}秒）`, 'ハートが1つ減り ヒントが1つ開く', 'このヒントも助けに数える', 'まちがえても 助けを借りても ハートは減らない', 'ハートがなくなるとその配達は終わる', '解いた言葉は残る')}
    ${part('再戦', `助けを借りた言葉が 最後に${MAX_REVENGE}つまで出直してくる`, '自力で解けば切手になる')}
    ${part('切手と手紙', '自力で解いた言葉は切手になり 手紙に戻る', '同じ家の25語がそろうと手紙が届く', '切手を押すと次の復習の日がわかる')}
    ${table('次の復習の日',
      ['自力', INTERVALS.slice(LIT_BOX).map(after).join(' → '), '復習の日にまた自力で解けると次へ進む', `${INTERVALS[MAX_BOX]}日後のあとは${INTERVALS[MAX_BOX]}日ごと`],
      ['ヒント', '<b>今日</b>', 'そのあと自力で解けると 前の続きから', `（はじめての言葉は${after(INTERVALS[2])}から）`],
      ['おしえて', '<b>今日</b>', `そのあと自力で解けると ${after(INTERVALS[2])}から`])}
    <p>復習の日より前に解いても 日は変わらない<br>再戦で切手になっても 日は今日のまま<br>休んでも 切手と手紙はなくならない</p>
    ${table(`配達に出る${SESSION_SIZE}語`,
      ['ふだん', `復習の日が来た言葉は${SESSION_SIZE - FRESH_MIN}語まで`, '残りは新しい言葉'],
      ['霧の日', `復習の日が来た言葉が${HEAVY_DUE}語たまると`, `霧が出て ${SESSION_SIZE}語すべて復習になる`, '届け終えると晴れて その日と次の日は出ない'])}
    ${part('再配達', '手紙が届いた家の25語から12語を復習する', '復習の日が来た言葉と 苦手な言葉が先に出る', '夜の客に会えることがある', '地図に✦が出た家なら必ず会える', 'まちがえず 助けも借りず ハート5つで届けると', '家に消印がつく')}
    ${part('区の門', '区の手紙をすべて届けると 門の配達に挑める', 'その区の苦手な言葉から12語', '最後の盤面では 字が消えていく', '消えた字も そのままなぞれる', '解き終えると次の区へ進む', '開けた門を押すと もう一度挑める')}
  </details>`;
}

export function openSettings(container, deps = {}) {
  ensureCss();
  const progress = deps.progress ?? emptyProgress();
  const storage = deps.storage ?? null;
  const writable = Boolean(storage) && !deps.dev;
  let closed = false;
  let soundOn = deps.soundOn;
  if (soundOn === undefined) {
    soundOn = true;
    try { soundOn = localStorage.getItem(SOUND_KEY) !== 'off'; } catch { /* 読めなくても動く */ }
  }
  let updateReady = false;
  const off = onUpdateReady(() => { if (!closed && container.isConnected) { updateReady = true; paintUpdate(); } });
  let child = null; // クレジットから戻って開き直した設定
  const release = () => { closed = true; off(); offVoice(); };
  const handle = {close() { handle.dead = true; release(); child?.close(); child = null; container.innerHTML = ''; }};

  const back = () => { handle.close(); deps.back?.(); };
  const $ = selector => container.querySelector(selector);

  container.className = 'gq gq-settings';
  container.innerHTML = `
    <p class="eyebrow">設定</p>
    <section><div class="gq-switch"><h3>曲と効果音</h3><button type="button" class="gs-toggle" aria-label="曲と効果音" id="gs-sound" aria-pressed="${soundOn}"></button></div></section>
    <section class="gs-speech"><div class="gq-switch"><h3>読みあげ</h3><button type="button" class="gs-toggle" aria-label="読みあげ" id="gs-speech" aria-pressed="${progress.settings.speech !== false}">${progress.settings.speech !== false ? 'オン' : 'オフ'}</button></div>
      <p class="note" id="gs-voice" hidden></p>
      <details><summary>声をもっと自然にするには</summary><p>iPhone の 設定 → アクセシビリティ → <span class="nb">読み上げコンテンツ</span> → 声 → English で「拡張」や「プレミアム」の声を追加してください</p></details>
    </section>
    ${deps.transfer && writable ? `<section class="gs-move"><h3>記録の引っ越し</h3>
      <p class="note">遊んだ記録を文字にして写し、別の場所の「霧晴れ郵便局」に貼り付けます</p>
      <div class="row">${waxButton({label: '記録を<br>写す', id: 'gs-copy'})}${waxButton({label: '記録を<br>もらう', id: 'gs-paste'})}</div>
      <textarea id="gs-text" rows="3" hidden></textarea>
      <div id="gs-result" role="status"></div></section>` : ''}
    ${helpHtml()}
    <section id="gs-update" hidden><p>新しいバージョンがあります</p><div class="row">${waxButton({label: '更新', id: 'gs-apply'})}</div></section>
    <div class="row gs-footer"><button class="text-button" type="button" id="gs-credits">クレジット</button><button class="text-button" type="button" id="gs-back">地図へ</button></div>`;

  const offVoice = watchSpeechVoice(name => { $('#gs-voice').textContent = name ?? '端末の既定音声'; });


  const paintSound = () => { const b = $('#gs-sound'); if (b) { b.textContent = soundOn ? 'オン' : 'オフ'; b.setAttribute('aria-pressed', soundOn); } };
  function paintUpdate() { const s = $('#gs-update'); if (s) s.hidden = !updateReady; }
  paintSound();
  paintUpdate();

  $('#gs-sound').onclick = () => {
    soundOn = !soundOn;
    if (deps.setSound) deps.setSound(soundOn);
    else {
      try { localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); } catch { /* 保存できなくても切り替わる */ }
      try { deps.music?.setEnabled(soundOn); } catch { /* 音は設定を止めない */ }
    }
    paintSound();
  };

  $('#gs-speech').onclick = () => {
    progress.settings.speech = progress.settings.speech === false;
    setSpeechEnabled(progress.settings.speech);
    if (deps.updateSettings) deps.updateSettings({speech: progress.settings.speech});
    else { if (writable) saveProgress(storage, progress); deps.onProgress?.(progress); }
    $('#gs-speech').textContent = progress.settings.speech ? 'オン' : 'オフ';
    $('#gs-speech').setAttribute('aria-pressed', progress.settings.speech);
  };
  if ($('.gs-move')) bindMove();
  function bindMove() {
    const area = $('#gs-text');
    const result = $('#gs-result');
    const say = (text, error = false) => { result.innerHTML = `<p class="msg${error ? ' err' : ''}">${esc(text)}</p>`; };
    $('#gs-copy').onclick = async () => {
      area.oninput = null;
      area.hidden = false;
      area.readOnly = true;
      area.setAttribute('aria-label', '写した記録');
      area.value = exportText(progress);
      try {
        await navigator.clipboard.writeText(area.value);
        say('コピーしました。もらう側の設定で貼り付けてください');
      } catch {
        area.focus();
        area.select();
        say('枠の文字をすべて選んでコピーしてください', true);
      }
    };
    $('#gs-paste').onclick = () => {
      area.hidden = false;
      area.readOnly = false;
      area.value = '';
      area.placeholder = '写した文字をここに貼り付け';
      area.setAttribute('aria-label', 'もらう記録');
      result.innerHTML = '';
      area.focus();
      area.oninput = () => {
        const read = importText(area.value);
        if (!read.ok) { if (read.error === 'empty') result.innerHTML = ''; else say(IMPORT_ERRORS[read.error] ?? IMPORT_ERRORS.data, true); return; }
        const now = summarize(progress, deps.words);
        const next = summarize(read.progress, deps.words);
        result.innerHTML = `<table class="gq-compare"><tr><th></th><th>いま</th><th>もらう記録</th></tr>
          <tr><th>集めた切手</th><td>${now.stamps}</td><td>${next.stamps}</td></tr>
          <tr><th>配達</th><td>${now.quests}回</td><td>${next.quests}回</td></tr></table>
          <div class="row">${waxButton({label: '置き<br>かえる', id: 'gs-replace'})}</div>`;
        $('#gs-replace').onclick = () => {
          let saved = true;
          try { saved = storage.getItem(STORAGE_KEY) != null; } catch { /* あるものとして控えを試す */ }
          if ((saved && !backupProgress(storage)) || !saveProgress(storage, read.progress)) { say('保存できませんでした。記録は置きかえていません', true); return; }
          for (const key of Object.keys(progress)) delete progress[key]; // 呼び出し側の参照を保ったまま中身を入れ替える
          Object.assign(progress, read.progress);
          deps.onProgress?.(progress);
          back();
        };
      };
    };
  }

  $('#gs-apply').onclick = () => applyUpdate();
  $('#gs-credits').onclick = () => {
    release(); // 古い設定の更新通知の購読を解除してから移る
    renderCredits(container, {onBack: () => { if (handle.dead) return; child = openSettings(container, deps); }});
  };
  $('#gs-back').onclick = back;
  return handle;
}
