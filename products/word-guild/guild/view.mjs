import {isRestored} from './srs.mjs';
// 地図・配達の画面・結果画面と、盤面の入力。
// app.mjs からは mountGuild() だけを使う。ゲームの進行は quest.mjs、地図の形は stages.mjs に任せる。
import {Trace} from './trace.mjs';
import {artBox, artFile, setLighthouse} from './art.mjs';
import {loadWords} from './words.mjs';
import {bossUnlocked, guardGroups, guardRule, pickBossBoards} from './boss.mjs';
import {gateFiles, gateHtml, guardHtml, leftCardHtml} from './gate-scene.mjs';
import {loadEnding, rollCredits} from './ending.mjs';
import {Quest, HEARTS} from './quest.mjs';
import {pickSession, pickReturn, groupWords, fitsGroup, todayNumber, reviewDay, SESSION_SIZE} from './srs.mjs';
import {emptyProgress, loadProgress, saveProgress, validateProgress, savePending, clearPending, adoptPending, serializeProgress, STORAGE_KEY} from './store.mjs';
import {COLS, spelling} from './board.mjs';
import {visitors} from './rare.mjs';
import {buildMap, accessibleWords, gateWords, gateArrivalWords, separateSpecs} from './stages.mjs';
import {letterView, clipParts, loadScenes, letterWeights} from './story.mjs';
import {charaSpec, pageSpecs, stampState as rawStampState} from './chara.mjs';
import {charaDefs, charaSvg, stampHtml} from './chara-svg.mjs';
import {rollDaily} from './daily.mjs';
import {onUpdateReady, applyUpdate} from './pwa.mjs';
import {esc, speak, prepareSpeech, setSpeechEnabled, starsMarkup, loadStyle, reducedMotion, ensureDefs, fab, mapButton, bindMapButtonImages, waxButton, helpButton, icon,
  ensureLetterCss, letterHtml, lineBody, lampRing, deliveryLetter, deliveryLineLights, shadowLinesOf, wordLineHtml, handleLetterClick, envelopeScene} from './dom.mjs';
import {showStampZoom, ensureCss as ensureAlbumCss, sceneFor, gateCard, newlyOpenedGate, playOptionalCinema, showPaperCard, sceneCardHtml, blankCardHtml, postscriptHtml, handlePostscriptClick} from './album.mjs';
import {renderMap, dailyBrief, bindInfo} from './map.mjs';
import {loadKami, letterCards, sceneCards, playCards, warmCards} from './kami-play.mjs';
import {createFx, fogCurtain, hitAfter} from './fx.mjs';

const POS_LABEL = {v: '動', n: '名', a: '形', o: '他'}; // 色の意味を文字でも示す
const RESULT_LABEL = {known: '知ってた', correct: '正解', hint: 'ヒント', taught: '教わった', missed: '未回答'};
const COACH = '日本語に合う英単語を上下左右になぞろう';
const CRUMBLE_MS = 560; // 撃破 → 盤面が崩れる
const AFTER_HIT_MS = 820; // 最後の文字が当たってから、次の盤面まで（切手が押され、数へ飛ぶ）
const FINALE_MS = 1700;   // 白紙卿の最後の一撃から、結末まで
const GUARD_LINE_MS = 1700; // 門の前の白紙卿のせりふを、戦いが始まってからも残す長さ
const GUARD_LEAVE_MS = 1900; // 門の前の白紙卿が、カードを残して消えるまで
const ENTER_MS = 1000;  // 霧から紙魚が現れてから、配達の時計を始める
const ENTER_BIG_MS = 1500; // 大物は、帯が走ってから地面へ降り立つ
const SPEECH_WAIT_MS = 900;
const MAX_FRAME_MS = 250; // 長い停止の後に、まとめて攻撃されないための上限
const MAP_CSS = new URL('../map.css', import.meta.url).href;
const TAGS_URL = new URL('../data/chara.json', import.meta.url);
const STORY_URL = new URL('../data/story.json', import.meta.url);

// 中の魔物なども動いている所は、子の animationend が届いて途中で切れる。決まった時間で外す。
const PULSE_MS = {throwing: 640, quake: 420, thump: 220, hurt: 500, struck: 160, bump: 220, broken: 600, whiten: 420, casting: 460};
// 白紙卿が紙を集める所（絵の中の割合）：上げた手と、最後の盤面では持っている手紙。
const BOSS_HAND = [[.785, .125], [.275, .41]];
const BLANK_NOTE = '消えた字もそのままなぞれる';
const TENSE = 0.2; // 攻撃の前ぶれを出す、残り時間の割合
const pulseTimers = new WeakMap();
function pulse(element, className) {
  if (!element) return;
  element.classList.remove(className);
  void element.offsetWidth; // アニメーションを最初からやり直す
  element.classList.add(className);
  const done = () => element.classList.remove(className);
  if (!PULSE_MS[className]) { element.addEventListener('animationend', done, {once: true}); return; }
  const timers = pulseTimers.get(element) ?? {};
  clearTimeout(timers[className]);
  timers[className] = setTimeout(done, PULSE_MS[className] + 20);
  pulseTimers.set(element, timers);
}

function resultKind(entry) {
  if (entry.result === 'clean') return entry.isNew ? 'known' : 'correct';
  return entry.result;
}

// deps: {view, dev, setScreen, exit, music, storage, transfer}。storage は無ければ localStorage。dev のときは使わない（保存しない）。
// transfer が真なら、設定に「記録の引っ越し」を出す。
// music は guild/music.mjs の createMusic()。なくても動く。
export function mountGuild({view, dev = false, setScreen, exit, music = null, storage = null, transfer = false}) {
  if (dev) storage = null;
  else if (!storage) {
    try { storage = localStorage; } catch { storage = null; }
  }
  let words = null;
  let byId = null;
  let rares = [];
  let postscript = [];
  let tags = {};
  let story = {v: 1, letters: []}; // 物語の英文。data/story.json が無い・一部の街灯だけでも遊べる
  let storyLoaded = false;
  let scenes = null;
  let bossIntroSeen = false;
  let bossAnimationUntil = 0;
  let kami = null; // 紙芝居の台本（data/kamishibai.json）。無ければボタンを出さない
  let presentationClose = null;
  if (storage) adoptPending(storage); // 前回、配達の途中で消えた画面の控えを取り込む
  let progress = loadProgress(storage).progress;
  setLighthouse(progress.ending != null);
  let knownRaw = readRaw(); // 最後に読んだ・書いた保存の文字列。別タブの書き込みを見分ける
  setSpeechEnabled(progress.settings.speech !== false);
  let saveFailed = false;
  let updateReady = false;
  let onMap = false;

  let quest = null;
  let currentLetter = null;
  let lineLights = [];
  let questWard = 1;        // 配達の背景になる区
  let tutorial = false;     // 最初の配達：1枚目にハトリ局長の説明とヒント1
  let trace = null;
  let strikes = [];
  let picking = null;       // 'hint' | 'teach'：お題の選択待ち
  let message = '';
  let timers = [];
  let frameId = 0;
  let lastFrame = 0;
  let observer = null;
  let lib = null;           // 切手帳・設定の handle。画面を移るとき close() する
  let zoomClose = null;     // 結果画面の切手の拡大。画面を移るとき閉じる
  let popEl = null;         // 地図で開いた通の窓
  let dealt = new Map();    // 今回の配達で、盤面ごとに見分けをつけた紙魚の設計値（id → spec）
  let letterSteps = [];     // 結果画面の1通の動き（飛ばすとき残りをまとめて進める）
  let clipSeq = 0;
  let lastClip = null;
  let flushLetter = () => {}; // 結果の1通の動きを飛ばす
  let hiddenFinish = false; // pagehide で終わらせた配達（bfcache から戻ったとき結果へ移す）
  let sessionToken = 0;     // 画面を離れたあと、古いタイマーを無効にする
  let streak = 0;           // ヒントなしの正解が続いた数。当てる音の高さだけに使う
  let blankTold = false;    // この配達で、消えた字もなぞれることを伝えたか
  const fx = createFx({reduced: reducedMotion});
  const sfx = (name, step) => { try { music?.sfx(name, step); } catch { /* 音は遊びを止めない */ } };
  const bgm = scene => { try { music?.play(scene); } catch { /* 同上 */ } };

  const $ = selector => view.querySelector(selector);

  try {
    onUpdateReady(() => { updateReady = true; if (onMap && words) showMap(); });
  } catch { /* 更新の通知がなくても遊べる */ }

  function closeLib() {
    const handle = lib;
    lib = null;
    try { handle?.close(); } catch { /* 閉じ損ねても画面は移る */ }
  }

  function stopSession() {
    presentationClose?.();
    presentationClose = null;
    closeLib();
    try { zoomClose?.(); } catch { /* 閉じ損ねても画面は移る */ }
    zoomClose = null;
    popEl?.remove();
    popEl = null;
    letterSteps = [];
    hiddenFinish = false;
    sessionToken++;
    timers.forEach(clearTimeout);
    timers = [];
    cancelAnimationFrame(frameId);
    frameId = 0;
    observer?.disconnect();
    observer = null;
    trace?.cancel();
    fx.clear();
    quest = null;
    strikes = [];
    picking = null;
  }

  function later(ms, callback) {
    const token = sessionToken;
    timers.push(setTimeout(() => { if (token === sessionToken) callback(); }, ms));
  }

  function readRaw() {
    try { return storage?.getItem(STORAGE_KEY) ?? null; } catch { return null; }
  }

  // 別のタブが保存を書き換えていたら、そちらを今の進捗にする（古い進捗で上書きしない）。
  function refreshProgress() {
    if (dev || !storage) return false;
    const raw = readRaw();
    if (raw === knownRaw) return false;
    knownRaw = raw;
    if (raw === null) return false;
    try { progress = validateProgress(JSON.parse(raw)); } catch { return false; }
    setLighthouse(progress.ending != null);
    setSpeechEnabled(progress.settings.speech !== false);
    return true;
  }

  function persist(next) {
    progress = next;
    setLighthouse(progress.ending != null);
    setSpeechEnabled(progress.settings.speech !== false);
    if (!dev && !saveProgress(storage, next)) saveFailed = true;
    if (!dev) knownRaw = readRaw();
    if (storage) clearPending(storage);
  }

  let kept = new Set(); // この配達で自分が書いた控えの中身
  // 配達の途中の控え。裏に回ったときと、盤面を取り切るたびに書く。
  function keepPending() {
    if (dev || !storage) return;
    const snapshot = quest?.snapshot();
    if (snapshot && savePending(storage, snapshot)) kept.add(JSON.stringify(serializeProgress(snapshot)));
  }

  function updateSettings(patch) {
    refreshProgress();
    persist({...progress, settings: {...progress.settings, ...patch}});
  }

  // ---------- 紙魚の絵 ----------

  const specCache = new Map();
  function specOf(word) {
    if (/^r\d{4}$/.test(word.id)) return charaSpec(word, tags[word.id] ?? '', {rare: true});
    if (!specCache.has(word.id)) {
      const page = words.filter(other => other.shelf === word.shelf);
      pageSpecs(page, page.map(other => tags[other.id] ?? '')).forEach((spec, i) => specCache.set(page[i].id, spec));
    }
    return specCache.get(word.id);
  }

  // 配達中・結果の紙魚の設計値。同じ盤面で見分けがつくよう、インクを振り直したものがあればそれを使う。
  const specFor = word => dealt.get(word.id) ?? specOf(word);

  const faceCache = new Map();
  function faceOf(id, state = 'print') {
    const word = byId.get(id);
    const key = `${id}:${state}`;
    if (!faceCache.has(key)) faceCache.set(key, charaSvg(specOf(word), {state, ward: word.ch}));
    return faceCache.get(key);
  }

  // ---------- 物語の紙 ----------

  // その街灯の通。英文が無い・壊れているときは null（英文なしで遊べる）。
  function letterAt(shelf, prog = progress, today = todayNumber()) {
    if (!story.letters.length) return null;
    try { return letterView(story, words, prog, shelf, today); } catch { return null; }
  }

  const lampOf = (map, shelf) => map.wards.flatMap(w => w.lamps).find(l => l.shelf === shelf);

  // 今の石段の行（地図でツムギの頭上に出す）。
  function hereLine(map) {
    if (!map.here) return null;
    const letter = letterAt(map.here.shelf);
    const lamp = lampOf(map, map.here.shelf);
    const ids = lamp?.steps[map.here.step - 1]?.ids;
    const index = letter && ids ? letter.lines.findIndex(line => line.ids.includes(ids[0])) : -1;
    return index < 0 ? null : {html: lineBody(letter.lines[index], {})};
  }

  // 語を押したとき：切手の拡大に、その語を含む行を添える。
  function zoomWord(host, letter, id, prog, onClose) {
    const word = byId.get(id);
    if (!word) return () => {};
    return showStampZoom(host, {
      word, spec: specFor(word), state: stampState(prog.words[id]), box: prog.words[id]?.box ?? 0, next: reviewDay(prog.words[id], todayNumber()),
      base: '', met: true, say: speak, lineHtml: wordLineHtml(letter, id, {face: faceOf}), onClose,
    });
  }

  // 地図で街灯の節を押したとき：その通を開く。
  function openLetterPop(map, shelf) {
    const letter = letterAt(shelf);
    if (!letter) { openAlbumAt(shelf); return; }
    popEl?.remove();
    const lamp = lampOf(map, shelf);
    const nightWords = rares.filter(word => word.shelf === shelf);
    const nightStamps = nightWords.map(word => stampHtml(word, specOf(word), {
      state: stampState(progress.rares?.[word.id]), ward: word.ch})).join('');
    const ps = nightWords.length === 5 && nightWords.every(word => isRestored(progress.rares?.[word.id]))
      ? postscript.find(row => row.shelf === shelf) : null;
    const pop = document.createElement('div');
    pop.className = 'gq-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-modal', 'true');
    pop.innerHTML = `<div class="gq-pop-card"><div class="gq-pop-letter">${letterHtml(letter, {face: faceOf, shadowLines: shadowLinesOf(letter), lit: lamp?.lit === lamp?.total, signed: true, movie: Boolean(lamp?.done && letterCards(kami, shelf))})}${ps ? postscriptHtml(ps) : ''}</div>
      <div class="gq-pop-footer">${lamp?.done ? '<p class="gq-pop-note">この家の25語から12語を復習できます<br>夜の客に会えることもあります</p>' : ''}${lamp?.done ? `<div class="gq-night-shadows" aria-label="まれびとの切手">${nightStamps}</div>` : ''}
      <div class="gq-pop-acts">${lamp?.done ? waxButton({label: '再配達', id: 'gq-return', cls: 'return'}) : ''}${fab({icon: 'close', label: 'とじる', caption: false, attrs: 'data-act="close"'})}</div></div></div>`;
    const close = () => { pop.remove(); if (popEl === pop) popEl = null; };
    pop.onclick = event => {
      if (view.querySelector('.gq-zoom')) return;
      if (event.target.closest('#gq-return')) { close(); startQuest({mode: 'return', shelf}); return; }
      if (handlePostscriptClick(event, speak)) return;
      const rareId = event.target.closest('.gq-night-shadows [data-id]')?.dataset.id;
      if (rareId && isRestored(progress.rares?.[rareId])) { speak(byId.get(rareId).w); return; }
      const act = event.target.closest('[data-act]')?.dataset.act;
      if (act === 'close' || event.target === pop) { close(); return; }
      if (act === 'album') { close(); openAlbumAt(shelf); return; }
      if (act === 'kami') { void playCards(view, kami, letterCards(kami, shelf)); return; }
      handleLetterClick(event, {onWord: id => {
        const closeZoom = zoomWord(view, letter, id, progress, () => { if (zoomClose === closeZoom) zoomClose = null; });
        zoomClose = closeZoom;
      }});
    };
    view.append(pop);
    popEl = pop;
    pop.querySelector('.gq-pop-acts [data-act="close"]').focus({preventScroll: true});
  }

  // ---------- 地図 ----------

  function mapNotice(today) {
    if (updateReady) return {text: '新しいバージョンがあります　', label: '更新', act: 'update'};
    return null;
  }

  // 切手帳・設定が受け取る材料。戻るボタンは地図へ。
  function libDeps(extra = {}) {
    return {
      words, tags, rares, postscript, progress, storage, dev, music, today: todayNumber(), story: story.letters.length ? story : null, scenes, kami, transfer,
      back: showMap, speak,
      onProgress: next => { persist(next); },
      updateSettings,
      ...extra,
    };
  }

  // 切手帳と設定は別の担当のファイル。まだ無い・読めないときは何もしない。
  async function openOptional(load, name, extra) {
    const token = sessionToken;
    try {
      const mod = await load();
      if (token !== sessionToken) return; // 読み込み中に別の画面へ移った
      if (typeof mod?.[name] === 'function') { closeLib(); lib = mod[name](view, libDeps(extra)) ?? null; }
    } catch { /* 相手がいなくても、エラーは出さない */ }
  }
  const openAlbumAt = shelf => { onMap = false; openOptional(() => import('./album.mjs'), 'openAlbum', {shelf}); };
  const openSettingsHere = () => { onMap = false; openOptional(() => import('./settings.mjs'), 'openSettings', {}); };

  function showMap() {
    stopSession();
    refreshProgress();
    setScreen('guild');
    onMap = true;
    const today = todayNumber();
    const map = buildMap(words, progress, today);
    const rolled = rollDaily(progress, accessibleWords(words, map), today); // 門の先の語は数えない
    if (rolled !== progress) persist(rolled);
    renderMap(view, {
      map, today, progress, rares, storage, total: words.length,
      face: faceOf, tsumugi: artFile('tsumugi'),
      letterOf: shelf => letterAt(shelf, progress, today), hereLine: hereLine(map),
      notice: mapNotice(today),
      warn: saveFailed ? '保存できません。この起動中はプレイできます' : '',
      on: {
        go: () => startQuest(),
        lighthouse: openLighthouse,
        gate: ch => startQuest({gate: ch}),
        gateAgain: openGateAgain,
        lamp: shelf => openLetterPop(map, shelf),
        album: () => openAlbumAt(map.here?.shelf),
        stamps: () => { onMap = false; openOptional(() => import('./album.mjs'), 'openAlbum', {mode: 'stamps'}); },
        settings: openSettingsHere,
        title: () => { onMap = false; stopSession(); exit(); },
        notice: act => { if (act === 'update') applyUpdate(); else openSettingsHere(); },
      },
    });
    bgm('post');
  }

  // 地図の建物を押したときの小さな窓。ろう印のボタンと、とじるだけ。
  function openActions({label, note = '', actions, opener}) {
    popEl?.remove();
    const pop = document.createElement('div');
    pop.className = 'gq-pop gq-lighthouse-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-modal', 'true');
    pop.setAttribute('aria-label', label);
    pop.innerHTML = `<div class="gq-pop-card">${note ? `<p class="gq-pop-note">${note}</p>` : ''}<div class="gq-pop-acts">
      ${actions.map(({id, label, cls}) => waxButton({id, label, cls})).join('')}
      ${fab({icon: 'close', label: 'とじる', caption: false, attrs: 'data-act="close"'})}
    </div></div>`;
    const close = () => {
      pop.remove();
      popEl = null;
      $(opener)?.focus({preventScroll: true});
    };
    pop.onclick = event => { if (event.target === pop || event.target.closest('[data-act="close"]')) close(); };
    pop.onkeydown = event => { if (event.key === 'Escape') close(); };
    view.append(pop);
    popEl = pop;
    for (const {id, run} of actions) $(`#${id}`).onclick = () => { close(); run(); };
    $(`#${actions[0].id}`).focus({preventScroll: true});
  }

  function openLighthouse() {
    if (!bossUnlocked(progress)) return;
    if (progress.ending == null) { void approachBoss(); return; }
    openActions({label: '灯台', opener: '[data-boss-door]', actions: [
      {id: 'gq-boss-again', label: 'もう一度<br>対決する', run: () => startQuest({mode: 'boss'})},
      {id: 'gq-ending-replay', label: 'エンディング<br>を見る', cls: 'return', run: () => void playEnding()},
    ]});
  }

  // 開けた門：その区の苦手な12語でもう一度。白紙卿がまた立っている。
  function openGateAgain(ch) {
    openActions({label: `${ch}区の門`, note: `${ch}区の苦手な12語で<br>もう一度挑めます`, opener: `[data-gate-again="${ch}"]`,
      actions: [{id: 'gq-gate-again', label: 'もう一度<br>挑む', run: () => startQuest({gate: ch})}]});
  }

  async function approachBoss() {
    if (bossIntroSeen || progress.ending != null) { startQuest({mode: 'boss'}); return; }
    bossIntroSeen = true;
    onMap = false;
    stopSession();
    const token = sessionToken;
    const scene = sceneFor(scenes, 56);
    if (scene) await presentScene(scene);
    if (token === sessionToken) startQuest({mode: 'boss'});
  }

  async function playEnding() {
    onMap = false;
    stopSession();
    const token = sessionToken;
    bgm('post');
    view.className = 'gq gq-ending';
    view.innerHTML = artBox('key', 'gq-ending-art');
    const ending = await loadEnding();
    if (token !== sessionToken) return;
    if (ending) await presentScene({shelf: 57, title: ending.title, lines: ending.lines});
    if (token !== sessionToken) return;
    presentationClose = rollCredits(view, ending?.title, showMap);
  }

  // ---------- 配達 ----------

  // opts: {first: 最初の配達, gate: 区の番号（区の門の配達）}
  let preparingQuest = false;
  let speechWaited = false;
  function startQuest(opts = {}) {
    if (preparingQuest) return;
    let soundOn = true;
    try { soundOn = localStorage.getItem('kiriharePost.sound') !== 'off'; } catch { /* 既定はオン */ }
    // 霧の幕が画面を隠しているあいだに、盤面へ移る
    const enter = () => {
      const token = sessionToken;
      preparingQuest = true;
      fogCurtain(view, () => {
        preparingQuest = false;
        if (token === sessionToken) enterQuest(opts);
      }, {reduced: reducedMotion()});
    };
    if (!soundOn || speechWaited) { sfx('page'); return enter(); } // 声を待つのは最初の配達だけ
    preparingQuest = true;
    const token = sessionToken;
    const badge = document.createElement('span');
    badge.className = 'gq-speech-loading';
    badge.setAttribute('role', 'status');
    badge.textContent = '準備中…';
    view.append(badge);
    // 声の準備が遅い端末でも、配達は待たせない（準備は裏で続く）
    Promise.race([prepareSpeech(), new Promise(resolve => setTimeout(resolve, SPEECH_WAIT_MS))]).catch(() => {}).then(() => {
      preparingQuest = false;
      speechWaited = true;
      badge.remove();
      if (token === sessionToken) { sfx('page'); enter(); }
    });
  }

  function enterQuest(opts = {}) {
    refreshProgress();
    tutorial = opts.first === true;
    onMap = false;
    const today = todayNumber();
    const map = buildMap(words, progress, today);
    const rolled = rollDaily(progress, accessibleWords(words, map), today);
    if (rolled !== progress) persist(rolled);
    const gate = Number.isInteger(opts.gate) ? opts.gate : null;
    const boss = opts.mode === 'boss';
    const returning = opts.mode === 'return';
    if (boss && !bossUnlocked(progress)) return;
    if (boss) void loadEnding().then(ending => ending && warmCards(sceneCards(kami, {shelf: 57, lines: ending.lines})));
    if (returning && !lampOf(map, opts.shelf)?.done) return;
    const fogRun = Boolean(map.fog) && !boss && !returning && !opts.arrival && gate === null; // その日最初の霧の配達
    const guard = gate !== null ? guardRule(gate) : null; // 1〜5区の門は、最後の盤面に白紙卿が立つ
    const groups = boss ? pickBossBoards(words, progress) : opts.arrival ? (fitsGroup(opts.arrival) ? [opts.arrival] : groupWords(opts.arrival)) : returning ? pickReturn(words, progress, today, opts.shelf, Math.random).slice(0, opts.short ? 1 : undefined) : gate !== null
      ? gateGroups(gate, guard, opts.short)
      : pickSession(accessibleWords(words, map), progress, today, SESSION_SIZE, Math.random, fogRun);
    if (boss && !groups.length) {
      void paperPresentation('<h2>灯台</h2><p>各区の言葉を取り戻してから来てください</p>');
      return;
    }
    const ward = opts.arrival ? opts.arrival[0].ch : returning ? words.find(word => word.shelf === opts.shelf)?.ch ?? 1 : gate ?? map.here?.ch ?? 1;
    questWard = ward;
    stopSession();
    dealt = new Map();
    kept = new Set();
    lastClip = null;
    streak = 0;
    blankTold = false;
    if (gate !== null) for (const file of gateFiles(gate)) new Image().src = file; // 現れるときに絵を待たせない
    quest = new Quest(groups, {rand: Math.random, progress, today, save: persist, fog: fogRun, latest: () => {
      // 別のタブが自分の控えを取り込んだだけなら、同じ答えを二度数えないよう、配達の始めの進捗に重ねる
      if (kept.has(readRaw())) return null;
      refreshProgress();
      return progress;
    }, gate, guard, mode: boss ? 'boss' : opts.arrival ? 'arrival' : returning ? 'return' : 'normal', shelf: opts.shelf, rares, map, tutorial});
    currentLetter = boss ? null : deliveryLetter(story, groups, quest.startProgress);
    lineLights = deliveryLineLights(currentLetter, quest.startProgress);
    setScreen('guild-quest');
    renderBoard();
  }

  // 区の門の12語。白紙卿の前には紙魚を3匹そろえる。short は最後の盤面だけ（途中から見るとき）。
  function gateGroups(gate, guard, short) {
    const groups = groupWords(gateWords(words, progress, gate), Math.random);
    return guard ? guardGroups(groups).slice(short ? -1 : 0) : groups;
  }

  function cellMarkup(letter, index) {
    const delay = (index % COLS) * 8 + Math.floor(index / COLS) * 12;
    return `<button type="button" class="gq-cell" data-cell="${index}" style="--delay:${delay}ms" aria-label="行${Math.floor(index / COLS) + 1}列${index % COLS + 1} ${letter}"><span class="letter">${letter}</span></button>`;
  }

  function topLabel() {
    if (quest.isBoss) return `白紙卿 ${quest.index + 1}/${quest.total}`;
    if (quest.isNight) return '✦ 夜の盤面';
    if (quest.isRevenge) return '再戦';
    return `${quest.index + 1}/${quest.total}${quest.isBig ? ' 大物' : ''}`;
  }

  // 1語＝1体。語を見せない（綴りも頭文字も出さない）。額面（文字数）だけ出す。
  function monMarkup(slot) {
    const spec = specFor(slot.word);
    const big = spec.kind === 'big';
    return `<div class="gq-mon${big ? ' big' : ''}${quest.isRevenge ? ' angry' : ''}" data-id="${esc(slot.word.id)}">
      <div class="gq-mon-body"><div class="gq-mon-live">${charaSvg(spec, {state: 'print', ward: slot.word.ch})}</div><span class="gq-mon-val" aria-hidden="true">${spec.kind === 'big' ? '大' : slot.text.length}</span><i class="gq-mon-sweat" aria-hidden="true"></i></div>
      ${quest.isNight ? '<span class="gq-night-lantern" aria-hidden="true">♧</span>' : ''}
      <span class="gq-mon-gone" aria-hidden="true">また来る</span>
    </div>`;
  }

  const monOf = id => [...view.querySelectorAll('.gq-mon')].find(mon => mon.dataset.id === id) ?? null;

  // 盤面ごとに画面を組み直す。盤面の中の更新は paint* で行い、なぞり中の DOM は壊さない。
  function renderBoard() {
    const boss = quest.isBoss, guard = quest.isGuard, atGate = quest.gate !== null;
    const finalBoard = quest.index === quest.total - 1;
    const line = boss ? story.blank?.find(row => row.ch === quest.index + 1) : guard ? story.gate?.find(row => row.ch === quest.gate) : null;
    const bubble = boss && finalBoard ? '<b>ツムギ</b>「読んでください」' : line ? `<span lang="en">${esc(line.en)}</span><span>${esc(line.ja)}</span>` : '';
    const intro = guard || Boolean(bubble);
    bossAnimationUntil = 0;
    trace?.cancel();
    trace = new Trace(quest.letters);
    // 同じ盤面の紙魚は、インクか模様が重ならないようにする（種族と区が同じなら、インクを分ける）。
    const dealtSpecs = separateSpecs(quest.slots.map(slot => specOf(slot.word)), quest.slots.map(slot => slot.word.ch));
    quest.slots.forEach((slot, i) => dealt.set(slot.word.id, dealtSpecs[i]));
    strikes = [];
    chargeHeld = false;
    picking = null;
    const announceBig = !boss && !guard && quest.isBig && !quest.isRevenge && !quest.isNight;
    message = announceBig ? '大物！' : '';
    const coach = tutorial && quest.index === 0
      ? `<div class="gq-coach">${artBox('hatori', 'gq-coach-face')}<b>ハトリ局長</b>${COACH}</div>` : '';
    view.className = `gq gq-quest gq-ch${questWard}${coach ? ' gq-tutor' : ''}${quest.isNight ? ' gq-night' : ''}${boss ? ' gq-boss' : ''}${atGate ? ' gq-at-gate' : ''}${guard ? ` gq-guard gq-guard-${quest.gate} gq-guard-in` : ''}`;
    view.innerHTML = `
      <div class="gq-top"><span class="gq-hearts" id="gq-hearts"></span><b id="gq-label"></b><span class="gq-delivery-ring" id="gq-delivery-ring" role="img" hidden></span><span class="gq-timer" aria-hidden="true"><i id="gq-timer"></i></span><span class="gq-tally" id="gq-tally" role="img"></span><button type="button" class="gq-quit" id="gq-quit" aria-label="やめる"><span aria-hidden="true">✕</span></button></div>
      ${quest.isNight ? `<span id="gq-night-home" class="gq-night-home" aria-label="街灯${quest.shelf}の家">⌂<i>✦</i></span>` : ''}
      <div class="gq-story" id="gq-story" hidden aria-hidden="true"></div>
      <div class="gq-arena" id="gq-arena">
        <div class="gq-arena-clip"${boss ? ` style="--hand:${finalBoard ? '32% 52%' : '78% 20%'}"` : ''}>
          ${artBox(boss ? 'bossArena' : `ward${questWard}`, 'gq-arena-bg')}
          ${boss ? artBox(finalBoard ? 'bossBlank2' : 'bossBlank', 'gq-boss-portrait') : '<i class="gq-tint" aria-hidden="true"></i>'}
          ${atGate ? gateHtml(quest.gate) : ''}${guard ? guardHtml() : ''}
        </div>
        ${boss ? '<span class="gq-boss-seals" id="gq-boss-seals" role="img"></span>' : `<div class="gq-mons arriving${quest.isBig ? ' solo-big' : ''}${announceBig ? ' dropping' : ''}" id="gq-mons">${quest.slots.map(monMarkup).join('')}</div>`}
        ${bubble ? `<div class="gq-boss-line" id="gq-boss-line">${bubble}</div>` : ''}
        ${announceBig ? '<div class="gq-big-band" aria-hidden="true"><b>大物</b></div>' : ''}
        <ul class="gq-clues" id="gq-clues"></ul>
      </div>
      ${coach}
      <div class="gq-input" id="gq-text" aria-live="polite"></div>
      <div class="gq-boardrow">
        <div class="gq-board entering" id="gq-board" aria-label="7列6行の盤面">${quest.letters.map(cellMarkup).join('')}<svg class="gq-seals" id="gq-seals" aria-hidden="true"></svg><svg class="gq-seals gq-trail" id="gq-trail" aria-hidden="true"><polyline fill="none"/></svg></div>
      </div>
      <div class="gq-help-actions" aria-label="配達のお手伝い">
        ${helpButton('hint')}
        ${helpButton('teach')}
      </div>`;
    fx.attach(view);
    $('#gq-label').textContent = topLabel();
    $('#gq-quit').onclick = quitQuest;
    $('#gq-hint').onclick = () => chooseHelp('hint');
    $('#gq-teach').onclick = () => chooseHelp('teach');
    $('#gq-arena').addEventListener('click', event => {
      const target = event.target.closest('.gq-mon[data-id], .gq-clue[data-id]');
      if (target && picking) pickClue(target.dataset.id);
    });
    bindBoard();
    paintAll();
    if (lastClip && !guard) showClip(lastClip, true); // 盤面を取り切った語の行は、次の盤面でも少し残す（白紙卿の登場には重ねない）
    lastClip = null;
    bgm(boss ? 'boss' : announceBig || guard ? 'big' : quest.isNight ? 'rare' : 'delivery'); // まれびとの夜の盤面は専用の曲
    const svg = $('#gq-seals');
    observer?.disconnect();
    observer = new ResizeObserver(drawSeals);
    observer.observe(svg);
    if (announceBig) {
      sfx('big');
      if (!reducedMotion()) later(520, () => { // 地面に降り立つ
        const ground = fx.center($('.gq-mon-body'), .5, .95);
        fx.burst(ground, {puff: 9, paper: 6, power: .9, up: 30});
        pulse($('#gq-arena'), 'quake');
      });
    }
    if (guard) later(reducedMotion() ? 0 : 260, () => { // 霧がひと吹き。紙が舞い、うしろに人影が立つ
      sfx('gust');
      fx.storm(fx.center($('#gq-guard-man'), .5, .2), {count: 18, down: 80, spread: 2.6});
    });
    if (announceBig) later(1300, () => { if (message === '大物！') { message = ''; paintInput(); } });
    later(intro ? 2800 : announceBig ? ENTER_BIG_MS : ENTER_MS, () => {
      if (guard) {
        view.classList.remove('gq-guard-in');
        later(GUARD_LINE_MS, () => $('#gq-boss-line')?.classList.add('out'));
      } else $('#gq-boss-line')?.remove();
      quest.next(); // entering → battle
      if (tutorial && quest.index === 0) quest.slots[0].tutorialHint = true; // 最初の配達：1語目にヒント1
      $('#gq-board')?.classList.remove('entering');
      $('#gq-mons')?.classList.remove('arriving', 'dropping');
      paintAll();
      startClock();
    });
  }

  // やめる：ここまでの回答を保存して結果へ。
  function quitQuest() {
    if (!quest || quest.phase === 'finished') return;
    quest.finish(true);
    leaveBoard();
  }

  // 正解の経路に朱の判を順に押し、最後に封蝋の判を1つ。盤面の実際のマスの位置から描く。
  function drawSeals() {
    const svg = $('#gq-seals');
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const cells = view.querySelectorAll('.gq-cell');
    const now = performance.now();
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.innerHTML = strikes.map(strike => {
      const points = strike.path.map(index => {
        const rect = cells[index].getBoundingClientRect();
        return [rect.x + rect.width / 2 - box.x, rect.y + rect.height / 2 - box.y];
      });
      const fresh = now - strike.started < 700 ? ' fresh' : '';
      // 長い語でも、盤面が崩れる前に終点の封蝋まで押し切る
      const step = Math.min(55, (strike.last ? 170 : 420) / points.length).toFixed(1);
      const radius = Math.max(9, Math.min(box.width / 7, box.height / 6) * 0.3);
      // 経路の各マスに朱の判が順に押される。判は少しずつ傾け、版画の刷りむらを出す。
      const marks = points.map(([x, y], i) =>
        `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(i * 37) % 24 - 12})"><g class="seal-dot${fresh}" style="--i:${i}">`
        + `<circle r="${radius * 0.62}"/><circle class="seal-ring" r="${radius * 0.38}"/></g></g>`).join('');
      // 最後に封蝋の判：波打つ縁、内側の輪、封筒の折り目。
      const [lastX, lastY] = points.at(-1);
      const wave = Array.from({length: 48}, (_, k) => {
        const angle = k / 48 * Math.PI * 2;
        const r = radius * 1.2 * (1 + 0.07 * Math.sin(angle * 9));
        return `${(Math.cos(angle) * r).toFixed(1)},${(Math.sin(angle) * r).toFixed(1)}`;
      }).join(' ');
      const flap = radius * 0.42;
      return `<g class="seal-route" style="--step:${step}ms"><polyline class="seal-line" points="${points.map(point => point.join(',')).join(' ')}" fill="none"/>${marks}
        <g transform="translate(${lastX.toFixed(1)} ${lastY.toFixed(1)})"><g class="seal-wax${fresh}" style="--i:${points.length}"><polygon points="${wave}"/>`
        + `<circle class="seal-ring" r="${radius * 0.82}"/><path class="seal-mark" d="M${-flap} ${-flap * 0.5}L0 ${flap * 0.3}L${flap} ${-flap * 0.5}M${-flap} ${-flap * 0.5}V${flap * 0.6}H${flap}V${-flap * 0.5}" fill="none"/></g></g></g>`;
    }).join('');
  }

  function startClock() {
    if (frameId) return;
    lastFrame = performance.now();
    const tick = now => {
      frameId = requestAnimationFrame(tick);
      const delta = Math.min(now - lastFrame, MAX_FRAME_MS);
      lastFrame = now;
      if (document.hidden || !quest || quest.phase !== 'battle') return;
      const blanking = trace.pointer === null && lastFrame - delta >= bossAnimationUntil;
      handleEvents(quest.advance(delta, {blanking, tracing: trace.pointer !== null}));
      paintTimer();
    };
    frameId = requestAnimationFrame(tick);
  }

  function holdBlanking(ms) {
    bossAnimationUntil = Math.max(bossAnimationUntil, performance.now() + ms);
  }

  function handleEvents(events) {
    for (const event of events) {
      if (event.type === 'blank') {
        if (!blankTold) {
          blankTold = true;
          message = BLANK_NOTE;
          later(3400, () => { if (message === BLANK_NOTE) { message = ''; paintInput(); } });
          paintInput();
        }
        if (quest.isGuard) throwBlank();
        else paintBoard();
      } else if (event.type === 'attack') {
        const target = event.word ? monOf(event.word.id) : null;
        // 攻撃した紙魚の語は、ヒントが1段開く（ヒントを使ったのと同じ扱い）
        const opened = ['', '頭文字が光った', '答えの道が見えた'][quest.slots.find(slot => slot.word.id === event.word?.id)?.hint ?? 0];
        const attackText = event.hearts > 0 ? `こうげき！ ♥ −1　${opened}` : quest.blankRule ? '霧に押し戻された' : 'こうげき！ ♥ −1';
        const land = () => {
          sfx('attack');
          pulse($('#gq-board'), 'shake');
          message = attackText;
          later(2200, () => { if (message === attackText) { message = ''; paintInput(); } });
          paintAll();
          showDamage(target);
        };
        streak = 0;
        if (target) pulse(target, 'lunge');
        // 白紙卿は、集めた紙を1枚の白紙にして盤面へ叩きつける。当たった瞬間にハートが割れる。
        const wait = quest.isBoss ? fx.slam(bossHand(), fx.center($('#gq-board'), 0, 0)) : 0;
        if (!wait) land();
        else {
          holdBlanking(wait + 600);
          sfx('gust');
          pulse($('.gq-boss-portrait'), 'throwing');
          later(wait, land);
        }
      } else if (event.type === 'escape') {
        monOf(event.word.id)?.classList.add('solved', 'fled');
        sfx('flee');
        later(700, () => { quest.next(); if (quest.phase === 'finished') leaveBoard(); else renderBoard(); });
      } else if (event.type === 'retreat') {
        later(700, leaveBoard);
      }
    }
  }

  // 門の前の白紙卿は、手もとから紙を1枚飛ばして字をふさぐ。
  function throwBlank() {
    const cell = view.querySelectorAll('.gq-cell')[quest.blanks.cells.at(-1)];
    pulse($('#gq-guard-man'), 'casting');
    fx.toss(fx.center($('#gq-guard-man img'), ...BOSS_HAND[0]), fx.center(cell), paintBoard);
  }

  // 攻撃を受けた：減ったハートが砕け、敵の足もとからインク（白紙卿なら白い紙）が盤面へ散る。
  function showDamage(target) {
    const heart = $('#gq-hearts')?.children[quest.hearts];
    pulse(heart, 'broken');
    pulse($('#gq-arena'), 'hurt');
    if (reducedMotion()) return;
    fx.burst(fx.center(heart), {seal: 10, power: .55, up: 20});
    if (quest.isBoss) { pulse($('#gq-arena'), 'thump'); return; }
    if (target) fx.burst(fx.center(target.querySelector('.gq-mon-body'), .5, .8), {ink: 18, power: 1.1, up: -40});
  }

  // ---------- 描画（部分更新） ----------

  function paintAll() {
    if (!quest) return;
    paintTop();
    paintMons();
    paintClues();
    paintBoard();
    paintInput();
    paintTimer();
  }

  function stampCount() {
    return quest.restoredIds.size;
  }

  function paintDeliveryRing() {
    const ring = $('#gq-delivery-ring');
    if (!ring || !currentLetter) return;
    const next = deliveryLineLights(currentLetter, quest.startProgress, quest.restoredIds);
    const newlyLit = next.flatMap((on, i) => on && !lineLights[i] ? [i] : []);
    ring.hidden = false;
    ring.setAttribute('aria-label', `今の手紙 5行中${next.filter(Boolean).length}行が戻った`);
    // 再描画で点灯中の演出を途中で消さない。
    if (!ring.firstElementChild || next.some((on, i) => on !== lineLights[i])) {
      ring.innerHTML = lampRing(next, next.every(Boolean), 30);
      if (!reducedMotion()) for (const i of newlyLit) ring.querySelectorAll('path')[i].classList.add('just-lit');
    }
    if (newlyLit.length) sfx('lamp');
    lineLights = next;
  }

  function paintTop() {
    paintDeliveryRing();
    const hearts = $('#gq-hearts');
    hearts.setAttribute('role', 'img');
    hearts.setAttribute('aria-label', `ハート ${HEARTS} 個中 ${quest.hearts} 個`);
    hearts.innerHTML = Array.from({length: HEARTS}, (_, i) =>
      `<i class="${i < quest.hearts ? 'on' : 'off'}">♥</i>`).join('');
    const seals = $('#gq-boss-seals');
    if (seals) {
      const count = quest.index + Number(quest.phase === 'defeated');
      seals.setAttribute('aria-label', `封蝋 ${count} / ${quest.total}`);
      seals.innerHTML = Array.from({length: quest.total}, (_, i) =>
        `<i class="${i < count ? 'pressed' : ''}${quest.phase === 'defeated' && i === count - 1 ? ' fresh' : ''}">${i < count ? '〒' : ''}</i>`).join('');
    }
    const tally = $('#gq-tally');
    tally.setAttribute('aria-label', `切手 ${stampCount()} 枚`);
    tally.innerHTML = `<i class="gq-tally-icon"></i><b>${stampCount()}</b>`;
  }

  // ヒントを使った紙魚は、冷や汗をかく。
  function paintMons() {
    for (const slot of quest.slots) {
      monOf(slot.word.id)?.classList.toggle('hinted', slot.hint > 0 && !slot.solved);
    }
  }

  function clueMarkup(slot) {
    const {word, text} = slot;
    const reveal = slot.solved || slot.hint >= 2;
    const big = specFor(word).kind === 'big';
    const main = reveal
      ? `<b class="gq-spell">${esc(word.w)}</b><small>${esc(word.ja)}</small>`
      : `<b>${esc(word.ja)}${words.some(other => other.id !== word.id && other.ja === word.ja) ? ` · ${esc(text[0].toUpperCase())}…` : ''}</b>`;
    const tail = slot.solved
      ? '<span class="gq-check" aria-label="解決済み">✓</span>'
      : text.length > 12
        ? `<span class="gq-dots gq-count" aria-label="${text.length}文字">${text.length}文字</span>`
        : `<span class="gq-dots" aria-label="${text.length}文字">${'<i></i>'.repeat(text.length)}</span>`;
    const pickable = picking && !slot.solved;
    const classes = ['gq-clue', `pos-${word.pos}`, slot.solved ? 'solved' : '', pickable ? 'pickable' : '']
      .filter(Boolean).join(' ');
    return `<li class="gq-slot${big ? ' big' : ''}"><button type="button" class="${classes}" data-id="${esc(word.id)}" ${pickable ? '' : 'tabindex="-1"'}>
      <span class="gq-clue-top"><span class="gq-pos" aria-hidden="true">${POS_LABEL[word.pos]}</span><span class="gq-clue-main">${main}</span></span>${tail}</button></li>`;
  }

  function paintClues() {
    const list = $('#gq-clues');
    list.innerHTML = quest.slots.map(clueMarkup).join('');
    $('#gq-arena').classList.toggle('picking', Boolean(picking));
    view.querySelectorAll('.gq-mon').forEach(mon => {
      const open = quest.unsolved.some(slot => slot.word.id === mon.dataset.id);
      mon.classList.toggle('pickable', Boolean(picking) && open);
    });
  }

  function paintBoard() {
    const cells = view.querySelectorAll('.gq-cell');
    const first = new Set();
    const route = new Map();
    for (const slot of quest.unsolved) {
      const path = quest.paths[slot.text];
      if (slot.hint === 1 || slot.tutorialHint) first.add(path[0]);
      if (slot.hint >= 2) path.forEach((cell, i) => route.set(cell, i));
    }
    cells.forEach((button, i) => {
      if (quest.blankRule) {
        const blank = quest.blanks.cells.includes(i);
        const wasBlank = button.classList.contains('blank');
        if (blank !== wasBlank) {
          const letter = blank ? '' : quest.letters[i];
          const label = `行${Math.floor(i / COLS) + 1}列${i % COLS + 1}`;
          button.classList.toggle('blank', blank);
          button.querySelector('.letter').textContent = letter;
          button.setAttribute('aria-label', `${label} ${letter || '白紙'}`);
          if (!blank && !reducedMotion()) pulse(button, 'ink-return');
          if (blank && quest.phase === 'battle') { sfx('blank'); pulse(button, 'whiten'); }
        }
      }
      button.classList.toggle('hint-first', first.has(i));
      button.classList.toggle('hint-route', route.has(i));
      button.classList.toggle('active', trace.path.includes(i));
      if (route.has(i)) button.style.setProperty('--n', route.get(i));
    });
  }

  function paintInput() {
    const line = $('#gq-text');
    if (!line) return;
    line.classList.toggle('is-message', !trace.text);
    if (trace.text) line.textContent = trace.text;
    else if (picking) line.textContent = `${picking === 'hint' ? 'ヒント' : 'おしえて'} ▾ ${quest.isBoss ? 'お題' : '紙魚'}をタップ`;
    else line.textContent = message || (quest.isRevenge ? '自力で解けば切手になる' : '↑ ↓ ← →');
    $('#gq-hint').setAttribute('aria-pressed', picking === 'hint');
    $('#gq-teach').setAttribute('aria-pressed', picking === 'teach');
    const canHelp = quest.phase === 'battle' && quest.unsolved.length > 0;
    $('#gq-hint').disabled = !canHelp;
    $('#gq-teach').disabled = !canHelp;
  }

  // 白紙卿の手もと。画面の座標で返す。絵は正方形で、枠の中央の下に収まる。
  function bossHand() {
    const box = fx.center($('.gq-boss-portrait img'), 0, 0);
    if (!box) return null;
    const [x, y] = BOSS_HAND[quest.index === quest.total - 1 ? 1 : 0], size = Math.min(box.w, box.h);
    return {x: box.x + (box.w - size) / 2 + size * x, y: box.y + box.h - size + size * y, s: Math.max(.4, Math.min(1.15, size / 310))};
  }

  // 攻撃が近いほど、手もとに紙が集まる。正解の文字が当たるまでは、集めた紙を持ったまま。
  let chargeStep = 0, chargeHeld = false;
  function paintCharge(k) {
    if (k > 0) {
      fx.gather(bossHand(), k, fx.center($('#gq-arena'), 0, 0));
      const step = Math.ceil(k * 5);
      if (step > chargeStep) sfx('rustle', step);
      chargeStep = step;
    } else {
      chargeStep = 0;
      if (!chargeHeld) fx.release();
    }
  }

  function paintTimer() {
    const bar = $('#gq-timer');
    if (!bar) return;
    const left = Math.max(0, 1 - quest.idle / quest.idleLimit);
    bar.style.transform = `scaleX(${left})`;
    bar.parentElement.classList.toggle('warn', quest.phase === 'battle' && left < 0.34);
    // 時間は切れたが、なぞり終えるのを待っている間（1秒）。盤面の枠とゲージの枠を赤くして知らせる。
    view.classList.toggle('gq-last-second', quest.phase === 'battle' && left === 0);
    // 攻撃が近いと、攻撃してくる1匹だけが震える。白紙卿は震えず、手もとに紙を集める。
    const tense = quest.phase === 'battle' && left < TENSE;
    view.classList.toggle('gq-tense', tense);
    const attacker = tense ? quest.attacker?.word.id : null;
    for (const mon of view.querySelectorAll('.gq-mon')) mon.classList.toggle('tense', mon.dataset.id === attacker);
    if (quest.isBoss) paintCharge(tense ? 1 - left / TENSE : 0);
  }

  // ---------- ヒント・おしえて ----------

  function chooseHelp(kind) {
    if (!quest || quest.phase !== 'battle') return;
    const open = quest.unsolved;
    if (open.length === 1) {
      applyHelp(kind, open[0].word.id);
      return;
    }
    picking = picking === kind ? null : kind;
    paintClues();
    paintInput();
  }

  function pickClue(id) {
    if (picking && quest?.unsolved.some(slot => slot.word.id === id)) applyHelp(picking, id);
  }

  function applyHelp(kind, id) {
    if (kind === 'hint') quest.hint(id);
    else quest.teach(id);
    picking = null;
    paintMons();
    paintClues();
    paintBoard();
    paintInput();
  }

  // ---------- 入力 ----------

  function bindBoard() {
    const board = $('#gq-board');
    const cellAt = (x, y) => {
      const element = document.elementFromPoint(x, y)?.closest('[data-cell]');
      return element && board.contains(element) ? Number(element.dataset.cell) : null;
    };
    let traced = 0;
    const refresh = () => {
      paintBoard();
      paintInput();
      paintTrail();
      const length = trace.path.length;
      if (length && length !== traced) sfx('trace', length - 1);
      traced = length;
    };

    board.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !quest || quest.phase !== 'battle') return;
      const cell = cellAt(event.clientX, event.clientY);
      if (cell === null || !trace.start(event.pointerId, cell)) return;
      event.preventDefault();
      board.setPointerCapture(event.pointerId);
      refresh();
    });
    board.addEventListener('pointermove', event => {
      if (event.pointerId !== trace.pointer) return;
      event.preventDefault();
      const samples = event.getCoalescedEvents?.();
      for (const point of samples?.length ? samples : [event]) {
        const cell = cellAt(point.clientX, point.clientY);
        if (cell !== null) trace.add(event.pointerId, cell);
      }
      refresh();
    });
    board.addEventListener('pointerup', event => {
      if (event.pointerId !== trace.pointer) return;
      event.preventDefault();
      const cell = cellAt(event.clientX, event.clientY);
      if (cell !== null) trace.add(event.pointerId, cell);
      const path = [...trace.path];
      traced = 0;
      submit(trace.finish(event.pointerId), path);
      paintTrail();
    });
    const cancel = event => {
      if (event.pointerId !== trace.pointer) return;
      trace.cancel();
      refresh();
    };
    board.addEventListener('pointercancel', cancel);
    board.addEventListener('lostpointercapture', cancel);
    board.addEventListener('touchmove', event => event.preventDefault(), {passive: false});
  }

  // なぞっている指のうしろに引く、太い線。
  function paintTrail() {
    const svg = $('#gq-trail');
    if (!svg) return;
    const cells = view.querySelectorAll('.gq-cell');
    const box = svg.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.firstElementChild.setAttribute('points', trace.path.length < 2 ? '' : trace.path.map(index => {
      const rect = cells[index].getBoundingClientRect();
      return `${(rect.x + rect.width / 2 - box.x).toFixed(1)},${(rect.y + rect.height / 2 - box.y).toFixed(1)}`;
    }).join(' '));
  }

  // ヒントなしなら切手になる。ヒント使用時は通常も再戦も逃げる。hit は文字が当たるまでの時間。
  function resolveMon(slot, hit) {
    const mon = monOf(slot.word.id);
    if (!mon) return;
    mon.classList.remove('hinted');
    if (slot.hint > 0) {
      mon.classList.add('solved', 'fled');
      return;
    }
    const spec = specFor(slot.word);
    const html = quest.isNight ? '<span class="gq-night-star">✦</span>' : stampHtml(slot.word, spec, {state: 'print', ward: slot.word.ch})
      .replace('<button', '<button tabindex="-1"');
    mon.insertAdjacentHTML('beforeend', `<div class="gq-mon-stamp">${html}</div>`);
    mon.style.setProperty('--hit', `${hit}ms`);
    mon.classList.add('solved', 'stamped');
  }

  // 正解した語の文字が、盤面から飛んで敵に当たる。当たるまでの時間を返す（動きを減らす設定では 0）。
  function strikeWith(path, slot) {
    const target = quest.isBoss ? $('.gq-boss-portrait') : monOf(slot.word.id)?.querySelector('.gq-mon-body');
    const to = fx.center(target, .5, quest.isBoss ? .42 : .5);
    if (reducedMotion() || !to) return 0;
    const cells = view.querySelectorAll('.gq-cell');
    const letters = path.map(index => ({...fx.center(cells[index]), letter: quest.letters[index]}));
    const night = quest.isNight, boss = quest.isBoss, level = Math.min(6, streak), size = Math.min(to.w, to.h);
    sfx('throw');
    fx.throwLetters(letters, to, {gold: night,
      onEach: () => { pulse(target, 'struck'); fx.burst(to, {ink: 2, power: .7}); },
      onHit: () => {
        sfx('hit', level);
        pulse($('#gq-arena'), 'thump');
        fx.burst(to, {ring: boss ? 96 : size * .62, color: night ? '#f9d782' : '#c8462f', puff: 5, ink: night ? 0 : boss ? 16 : 9, seal: night ? 0 : boss ? 16 : 6,
          paper: (night ? 4 : 12) + level * 2 + (boss ? 14 : 0), gold: night ? 26 : level * 2 + (boss ? 10 : 0)});
      }});
    return hitAfter(path.length);
  }

  // 盤面を取り切ったら、切手が上の切手の数へ順に飛ぶ。
  function flyStamps() {
    const target = $('#gq-night-home') ?? $('#gq-tally');
    if (!target || reducedMotion()) return;
    const goal = target.getBoundingClientRect();
    view.querySelectorAll('.gq-mon-stamp').forEach((element, i) => {
      const box = element.getBoundingClientRect();
      const dx = goal.x + goal.width / 2 - (box.x + box.width / 2);
      const dy = goal.y + goal.height / 2 - (box.y + box.height / 2);
      const flight = element.animate([
        {transform: 'translate(0,0) scale(1)', opacity: 1},
        {transform: `translate(${dx * .3}px,${dy * .55 - 18}px) scale(.8) rotate(${i % 2 ? 8 : -8}deg)`, opacity: 1, offset: .45},
        {transform: `translate(${dx}px,${dy}px) scale(.16)`, opacity: .6},
      ], {duration: 360, delay: i * 50, easing: 'ease-in', fill: 'forwards'});
      flight.onfinish = () => {
        if (!target.isConnected) return;
        sfx('count', i * 2);
        pulse(target, 'bump');
        fx.burst(fx.center(target), {gold: 5, power: .5, up: 10});
      };
    });
  }

  // 正解の一瞬：その語を含む行の一部が出て、霧のかすれに語がインクで戻る（0.8秒）。英文が無い語は何も出さない。
  function showClip(id, keep = false) {
    const band = $('#gq-story');
    const clip = story.letters.length ? clipParts(story, id, 17) : null;
    if (!band || !clip) return;
    const seq = ++clipSeq;
    const still = keep || reducedMotion();
    band.innerHTML = `${esc(clip.left)}<span class="w s-${still ? 'ink' : 'gone'}" style="--a:30%;--b:62%"><span class="t">${esc(clip.word)}</span><i class="fog"></i></span>${esc(clip.right)}`;
    band.classList.remove('out');
    band.hidden = false;
    if (!still) {
      void band.offsetWidth;
      band.querySelector('.w').classList.replace('s-gone', 's-ink');
    }
    later(keep ? 900 : 1900, () => { if (seq === clipSeq) band.classList.add('out'); });
  }

  function submit(text, path) {
    if (text === null || !quest) return;
    const result = quest.answer(text);
    if (!result) {
      if (text.length > 1) {
        pulse($('#gq-text'), 'wrong');
        sfx('wrong');
        if (quest.blankRule && !reducedMotion()) holdBlanking(400);
      }
      paintBoard();
      paintInput();
      return;
    }
    strikes.push({path, started: performance.now(), last: result.cleared});
    drawSeals();
    sfx('stamp');
    speak(result.word.w);
    if (quest.isGuard) $('#gq-boss-line')?.remove(); // 同じ所に、手紙の一行が戻る
    message = `${result.word.w} · ${result.word.ja}`;
    pulse($('#gq-board'), 'correct');
    const slot = quest.slots.find(one => one.word.id === result.word.id);
    const clean = slot.hint === 0;
    const hit = clean || quest.isBoss ? strikeWith(path, slot) : 0; // 白紙卿には、ヒントを使った語も当たる
    if (fx.charging) { chargeHeld = true; later(hit, () => { chargeHeld = false; fx.release(); }); } // 当たったら、集めた紙が散る
    streak = clean ? streak + 1 : 0;
    if (!clean && !quest.isBoss) sfx('flee');
    view.style.setProperty('--hit', `${hit}ms`);
    resolveMon(slot, hit);
    if (quest.blankRule && !reducedMotion()) holdBlanking(Math.max(650, path.length * 55 + 220));
    if (clean && !quest.isBoss) later(hit, () => showClip(result.word.id)); // 当たって取り戻した言葉が、手紙へ戻る
    if (clean && !quest.isBoss && result.cleared && clipParts(story, result.word.id, 17)) lastClip = result.word.id;
    paintAll();
    if (result.cleared) defeat(hit);
  }

  function defeat(hit) {
    keepPending();
    const finale = quest.isBoss && quest.index === quest.total - 1;
    later(hit ? hit + 130 : 0, () => {
      $('#gq-board').classList.add('crumbling');
      sfx('crumble');
    });
    if (finale) later(hit + 90, () => sfx('boom')); // 当たる音と頭を重ねない（音割れを防ぐ）
    if (finale && !reducedMotion()) {
      // 最後の一撃：外とうの紙が、三度に分けて吹き飛ぶ
      const portrait = $('.gq-boss-portrait');
      view.classList.add('gq-finale');
      for (const wait of [0, 260, 560]) later(hit + wait, () => {
        fx.storm(fx.center(portrait, .5, .45), {count: 60, down: 120, spread: 2.4});
        pulse($('#gq-arena'), 'quake');
      });
    }
    later(hit ? hit + 400 : 180, flyStamps);
    if (quest.isGuard) later(hit + 260, guardLeaves);
    later(finale && !reducedMotion() ? hit + FINALE_MS : quest.isGuard ? hit + GUARD_LEAVE_MS : hit ? hit + AFTER_HIT_MS : reducedMotion() ? CRUMBLE_MS : 740, () => {
      quest.next();
      if (quest.phase === 'finished') leaveBoard();
      else renderBoard();
    });
  }

  // 紙魚が3匹とも消えると、白紙卿は紙になって散り、白いカードを1枚残す。
  function guardLeaves() {
    const man = $('#gq-guard-man');
    if (!man) return;
    fx.storm(fx.center(man, .5, .45), {count: 46, down: 70, spread: 2.4});
    view.classList.add('gq-guard-gone');
    sfx('gust');
    pulse($('#gq-arena'), 'thump');
    $('#gq-arena').insertAdjacentHTML('beforeend', leftCardHtml($('#gq-arena').clientHeight * .42));
    later(reducedMotion() ? 0 : 1150, () => sfx('page'));
  }

  // 盤面から結果へ。霧の幕のあいだに移る。
  function leaveBoard() {
    const token = sessionToken;
    fogCurtain(view, () => { if (token === sessionToken) showResults(); }, {reduced: reducedMotion()});
  }

  // ---------- 結果 ----------

  function resultRow(entry) {
    const kind = resultKind(entry);
    const long = spelling(entry.word.w).length > 10 ? ' long' : ''; // 長い語は訳を次の行へ
    return `<li class="${kind}${long}"><b>${esc(entry.word.w)}</b><span class="gq-ja">${esc(entry.word.ja)}</span>
      <span class="gq-stars" aria-label="習熟度 ${entry.box}">${starsMarkup(entry.box)}</span>
      <em>${RESULT_LABEL[kind]}</em></li>`;
  }

  // 全石段の通し番号（地図の下から数える）と、街灯の最後の石段かどうか。
  function stepList(map) {
    const list = [];
    for (const ward of map.wards) for (const lamp of ward.lamps) {
      lamp.steps.forEach((step, i) => list.push({ch: ward.ch, shelf: lamp.shelf, step: i + 1, last: i === lamp.steps.length - 1}));
    }
    return list;
  }

  // 道の小さな図：ツムギが石段を上る。
  function miniRoad(before, after) {
    const list = stepList(after);
    const at = here => Math.max(0, list.findIndex(s => here && s.ch === here.ch && s.shelf === here.shelf && s.step === here.step));
    const ib = at(before.here);
    const ia = at(after.here);
    let a = Math.max(0, Math.min(ib, ia) - 1);
    let b = Math.min(list.length - 1, a + 5);
    if (ia + 1 > b) { b = Math.min(list.length - 1, ia + 1); a = Math.max(0, b - 5); }
    const n = b - a + 1;
    const pos = i => [n > 1 ? 7 + (i - a) / (n - 1) * 86 : 50, 74 - (n > 1 ? (i - a) / (n - 1) * 52 : 0)];
    const dots = [];
    for (let i = a; i <= b; i++) {
      const [x, y] = pos(i);
      dots.push(`<i class="${list[i].last ? 'lamp' : ''} ${i <= ia ? 'on' : ''}" style="left:${x}%;top:${y}%"></i>`);
    }
    const [x0, y0] = pos(ib);
    const [x1, y1] = pos(ia);
    const line = Array.from({length: n}, (_, i) => pos(a + i).join(',')).join(' ');
    return `<div class="gq-mini-road"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${line}"/></svg>${dots.join('')}
      <img class="gq-mini-tsumugi" alt="" src="${esc(artFile('tsumugi'))}" style="--x0:${x0}%;--y0:${y0}%;--x1:${x1}%;--y1:${y1}%"></div>`;
  }

  // 場面：色つきの紙芝居があればそれを、無ければ紙の札を見せる。
  async function presentScene(scene) {
    const cards = sceneCards(kami, scene);
    if (!cards) return paperPresentation(sceneCardHtml(scene));
    const playback = playCards(view, kami, cards);
    const dialog = view.querySelector('.kami-player');
    const close = () => { if (dialog?.open) dialog.close(); };
    presentationClose = close;
    try {
      await playback;
    } finally {
      if (presentationClose === close) presentationClose = null;
    }
  }

  async function paperPresentation(html) {
    const card = showPaperCard(view, html);
    presentationClose = card.close;
    await card.finished;
    if (presentationClose === card.close) presentationClose = null;
  }

  async function presentCinema(method, data, fallback) {
    const token = sessionToken;
    const container = document.createElement('div');
    container.className = 'gq-cinema-host';
    view.append(container);
    const close = () => container.remove();
    presentationClose = close;
    try {
      await playOptionalCinema(method, container, data, async () => {
        container.remove();
        await fallback();
      }, undefined, () => token === sessionToken);
    } finally {
      container.remove();
      if (presentationClose === close) presentationClose = null;
    }
  }

  // 結果の1通：今回、読めるようになった通があればそれ。なければいちばん動いた通（新しい語を重く数える）。
  // 英文のある通だけ。なければ null。
  function pickLetterShelf(outcome, after, startProgress, endProgress, today) {
    const weight = letterWeights(outcome.entries);
    let pick = null;
    let best = 0;
    for (const [shelf, n] of weight) {
      const end = letterAt(shelf, endProgress, today);
      if (!end) continue;
      const score = n + (end.readable && !letterAt(shelf, startProgress, today)?.readable ? 100 : 0);
      if (score > best) { best = score; pick = shelf; }
    }
    if (pick === null && after.here && letterAt(after.here.shelf)) pick = after.here.shelf;
    return pick;
  }

  // 英文が無い通のときの、今までの結果（ページの 5×5 と道の図）。
  function pageAndRoad(before, after, outcome, changedByShelf, stampsCount, lamps) {
    let shelf = after.here?.shelf;
    let most = 0;
    for (const [s, n] of changedByShelf) if (n > most) { most = n; shelf = s; }
    const lampNow = lamps(after).get(shelf);
    const pageWords = words.filter(w => w.shelf === shelf);
    const changedIds = new Set(outcome.entries.filter(e => e.stamped).map(e => e.word.id));
    const state = (id, source) => stampState((/^r/.test(id) ? source.rares : source.words)?.[id]);
    const cells = pageWords.map(word => {
      const st = state(word.id, quest.progress);
      const fresh = changedIds.has(word.id) && state(word.id, quest.startProgress) !== st;
      return `<i class="s-${st}${fresh ? ' fresh' : ''}" style="--w:${word.ch}"></i>`;
    }).join('');
    const nextFaces = after.next.map(id => `<span class="gq-face">${faceOf(id, 'shadow')}</span>`).join('');
    return `<section class="gq-res-sec" style="--d:${0.1 + 0.07 * stampsCount + 0.5}s"><h3><span aria-hidden="true">${icon('album', 16)}</span> ${shelf}　<b>${lampNow?.got ?? 0}/${lampNow?.total ?? 25}</b></h3>
          <div class="gq-page" style="--n:${changedIds.size}" role="img" aria-label="街灯${shelf}のページ ${lampNow?.got ?? 0}/${lampNow?.total ?? 25}">${cells}</div>
        </section>
        <section class="gq-res-sec" style="--d:${0.1 + 0.07 * stampsCount + 1.7}s">
          ${miniRoad(before, after)}
          <div class="gq-next-row">${nextFaces ? `<span class="gq-arrow" aria-label="つぎの石段の紙魚">▸</span><span class="gq-faces">${nextFaces}</span>` : '<span class="gq-top-mark" aria-label="いちばん上">★</span>'}</div>
        </section>`;
  }

  function showResults() {
    if (!quest || !quest.outcome) return;
    if (quest.outcome.firstVictory) { void playEnding(); return; }
    const completed = quest;
    if (newlyOpenedGate(quest.startProgress, quest.progress, quest.gate) && !quest.arrivalShown) {
      quest.arrivalShown = true;
      const arrival = gateArrivalWords(words, quest.progress, quest.gate);
      if (arrival.length) {
        stopSession();
        quest = completed;
        const token = sessionToken;
        void (async () => {
          await presentCinema('playGateCard', gateCard(story, completed.progress.gates, completed.gate),
            () => paperPresentation(blankCardHtml(story, completed.progress.gates)));
          if (quest !== completed || token !== sessionToken) return;
          view.replaceChildren(); // 門の幕が引くとき、終わった盤面を見せない
          await presentCinema('playGateOpen', {ward:completed.gate}, () => Promise.resolve());
          if (quest === completed && token === sessionToken) startQuest({arrival});
        })();
        return;
      }
    }
    const {outcome} = quest;
    const returning = quest.mode === 'return';
    const boss = quest.isBoss;
    const today = quest.today;
    const before = buildMap(words, quest.startProgress, today);
    const after = buildMap(words, quest.progress, today);
    timers.forEach(clearTimeout);
    timers = [];
    letterSteps = [];
    cancelAnimationFrame(frameId);
    frameId = 0;
    try { zoomClose?.(); } catch { /* 閉じ損ねても画面は移る */ }
    zoomClose = null;
    const first = tutorial;
    tutorial = false;
    const lamps = map => new Map(map.wards.flatMap(w => w.lamps).map(l => [l.shelf, l]));
    const litNow = [...lamps(after)].filter(([shelf, l]) => l.lit === l.total && lamps(before).get(shelf).lit < l.total).map(([shelf]) => shelf);
    bgm('post');

    // 切手：新しく入った／上がった／逃げた（影のまま）
    const state = (id, source) => stampState((/^r/.test(id) ? source.rares : source.words)?.[id]);
    const changedByShelf = new Map();
    const zoomInfo = [];
    const stamps = outcome.entries.map((entry, i) => {
      const fled = !entry.stamped;
      const was = state(entry.word.id, quest.startProgress);
      const now = fled ? 'shadow' : state(entry.word.id, quest.progress);
      let mark = '';
      if (!fled) {
        if (entry.isNew) mark = '<span class="mk new">新</span>';
        else if (was !== now) mark = now === 'gold' ? '<span class="mk gold">金</span>' : '<span class="mk up">↑</span>';
        if (mark) changedByShelf.set(entry.word.shelf, (changedByShelf.get(entry.word.shelf) ?? 0) + 1);
      }
      zoomInfo[i] = {word: entry.word, state: now, box: (entry.rare ? quest.progress.rares : quest.progress.words)?.[entry.word.id]?.box ?? 0,
        next: reviewDay((entry.rare ? quest.progress.rares : quest.progress.words)?.[entry.word.id], today)};
      const html = stampHtml(entry.word, specFor(entry.word), {state: now, ward: entry.word.ch});
      return `<li class="gq-stamp-cell${fled ? ' fled' : ''}${entry.big ? ' wide' : ''}" style="--i:${i}" data-i="${i}">${html}${mark}${fled ? '<small class="again" aria-hidden="true">↺</small>' : ''}</li>`;
    });

    // 今の1通。逃げた語は、配達の前の状態のまま（新しい語なら霧のまま）で、紙魚の顔が乗る。
    const fledIds = new Set(outcome.entries.filter(e => !e.stamped).map(e => e.word.id));
    const endProgress = quest.progress;
    const shelf = boss ? null : returning ? quest.shelf : pickLetterShelf(outcome, after, quest.startProgress, endProgress, today);
    const lvStart = shelf === null ? null : letterAt(shelf, quest.startProgress, today);
    const lvEnd = shelf === null ? null : letterAt(shelf, endProgress, today);
    const lampNow = shelf === null ? null : lamps(after).get(shelf);
    const litLetter = lampNow ? lampNow.lit === lampNow.total : false;
    const newlyRead = Boolean(lvStart && lvEnd && lvEnd.readable && !lvStart.readable);
    if (litNow.length && !newlyRead) sfx('lamp'); // 一通が届くときは、窓に灯がともる場面で鳴らす
    const nextLetter = newlyRead ? letterAt(shelf + 1, endProgress, today) : null;
    const letterLeft = !returning && lvEnd && !lvEnd.readable
      ? lvEnd.lines.flatMap(line => line.parts).filter(part => part.type === 'word' && part.state === 'gone').length : 0;
    const paperOpts = lv => ({face: faceOf, shadowLines: shadowLinesOf(lv), lit: litLetter, signed: true});

    const gateOpened = newlyOpenedGate(quest.startProgress, quest.progress, quest.gate);
    const openedWard = quest.gate;
    const resultProgress = quest.progress;
    const showGate = async () => {
      if (!gateOpened) return;
      await presentCinema('playGateCard', gateCard(story, resultProgress.gates, openedWard),
        () => paperPresentation(blankCardHtml(story, resultProgress.gates)));
      await presentCinema('playGateOpen', {ward:openedWard}, () => Promise.resolve());
    };
    const nextGate = after.wards.find(w => w.gate === 'open');
    // 手紙を読み終えたその場で、再配達（夜にまれびとが来る）へ誘う。地図の家から入るのと同じ。
    const nightOffer = !returning && newlyRead && Boolean(lampNow?.done ?? (lampNow && lampNow.got === lampNow.total));
    const gateNext = !after.fog && nextGate;
    const lighthouseNext = gateOpened && openedWard === 6;
    const primary = returning || boss ? '地図へ' : lighthouseNext ? '灯台へ' : after.fog ? '霧を<br>払う' : nextGate ? `${nextGate.ch}区の<br>門へ` : 'つぎの<br>石段へ';
    const daily = quest.progress.daily;
    const brief = dailyBrief(daily);
    const tomorrow = after.tomorrow;
    const tomorrowFaces = tomorrow.slice(0, 3).map(id => `<span class="gq-face s">${faceOf(id)}</span>`).join('');
    const stampDelay = lvEnd ? 0.35 : 0.1;

    view.className = `gq gq-result${outcome.retreated ? ' quiet' : ''}`;
    view.innerHTML = `
      <div class="gq-result-head">${artBox(outcome.retreated ? 'tsumugi' : 'tsumugiJoy')}<h2 class="gq-title">${boss ? (outcome.retreated ? '押し戻された' : '対決に勝った！') : outcome.retreated ? 'おつかれさま' : '配達完了！'}</h2>${outcome.sealed ? '<span class="gq-return-seal" aria-label="無傷の消印">〒</span>' : ''}${artBox(outcome.retreated ? 'fuurou' : 'fuurouStamp', 'art-owl')}</div>
      ${letterLeft ? `<p class="gq-letter-left">自力であと<b>${letterLeft}</b>語解くと手紙が届く</p>` : ''}
      <div class="gq-res-scroll" id="gq-res">
        ${lvStart ? `<section class="gq-res-sec gq-letter-sec" style="--d:.05s">
          <div id="gq-paper">${letterHtml(lvStart, paperOpts(lvStart))}</div>
          <div id="gq-env-sec" hidden></div>
        </section>` : ''}
        <section class="gq-res-sec" style="--d:${stampDelay}s">
          <ul class="gq-stamps${lvStart ? ' mini' : ''}" aria-label="今回の切手">${stamps.join('') || '<li class="empty" aria-label="答えた語はありません">－</li>'}</ul>
          ${fledIds.size ? '<p class="gq-again-note"><b aria-hidden="true">↺</b> 切手にできなかった言葉　また出ます</p>' : ''}
        </section>
        ${lvStart ? '' : pageAndRoad(before, after, outcome, changedByShelf, stamps.length, lamps)}
        <section class="gq-res-sec gq-res-last" style="--d:${lvStart ? 0.6 : 0.1 + 0.07 * stamps.length + 2.6}s">
          ${litNow.length ? `<p class="gq-lit" aria-label="街灯${litNow.join('・')}がともった">✦ ${litNow.join('・')}</p>` : ''}
          ${gateOpened ? `<p class="gq-lit" aria-label="${quest.gate}区の門が開いた"><span aria-hidden="true">${icon('gate', 16)}</span> ${quest.gate}区</p>` : ''}
          <div class="gq-chips">
            ${brief ? `<span class="gq-daily ${daily.done ? 'done' : ''}" role="button" tabindex="0" aria-label="${esc(brief.name)} ${brief.count}/${brief.goal}"><i aria-hidden="true">${brief.mark}</i>${esc(brief.name)}<b>${brief.count}/${brief.goal}</b></span>` : ''}
            ${outcome.streakUp ? `<span class="gq-daily"><b>${outcome.streak}</b>日連続</span>` : ''}
            ${tomorrow.length ? `<span class="gq-tomorrow" role="button" tabindex="0" aria-label="明日戻ってくる紙魚 ${tomorrow.length} 匹"><small>明日</small><span class="gq-faces">${tomorrowFaces}</span><b>${tomorrow.length}</b></span>` : ''}
          </div>
          ${saveFailed ? '<p class="gq-warn">保存できません。この起動中はプレイできます</p>' : ''}
          <details class="gq-detail"><summary>語の一覧</summary><ul class="gq-results" aria-label="今回の語">${outcome.entries.map(resultRow).join('')}</ul></details>
        </section>
      </div>
      <div class="gq-dock gq-result-dock">
        ${boss ? '' : returning ? fab({icon: 'next', label: 'つぎの石段へ', attrs: 'id="gq-guild"'}) : mapButton({kind: 'road', label: '地図へ', id: 'gq-guild'})}
        ${waxButton({label: primary, id: 'gq-again', cls: !returning && !boss && !lighthouseNext && after.fog ? 'fog' : ''})}
        ${mapButton({kind: 'album', label: '切手帳', id: 'gq-album'})}
        ${nextGate && !gateNext ? fab({icon: 'gate', label: `${nextGate.ch}区の門`, cls: 'glow', attrs: 'id="gq-gate"'}) : ''}
        ${nightOffer ? fab({icon: 'moon', label: '夜の再配達', cls: 'glow', attrs: 'id="gq-night"'}) : ''}
      </div>`;
    bindMapButtonImages(view);
    bindInfo(view, daily);
    celebrate(outcome, zoomInfo, stampDelay * 1000);
    const toMap = () => { sfx('page'); fogCurtain(view, showMap, {reduced: reducedMotion()}); };
    $('#gq-again').onclick = () => returning || boss ? toMap() : lighthouseNext ? void approachBoss() : (after.fog || !nextGate ? startQuest() : startQuest({gate: nextGate.ch}));
    if ($('#gq-guild')) $('#gq-guild').onclick = returning ? () => startQuest() : toMap;
    $('#gq-album').onclick = () => openAlbumAt(lvEnd ? shelf : after.here?.shelf);
    if ($('#gq-gate')) $('#gq-gate').onclick = () => startQuest({gate: nextGate.ch});
    if ($('#gq-night')) $('#gq-night').onclick = () => startQuest({mode: 'return', shelf});

    const res = $('#gq-res');
    const openZoom = info => {
      if (view.querySelector('.gq-zoom')) return;
      // 切手帳と同じ拡大表示。逃げた語（影のまま）も、語と訳は見せる。
      zoomClose = showStampZoom(view, {
        word: info.word, spec: specFor(info.word), state: info.state, box: info.box, next: info.next,
        base: '', met: true, say: speak, lineHtml: info.lineHtml ?? '', onClose: () => { zoomClose = null; },
      });
    };

    if (returning) { if (lvEnd) $('#gq-paper').innerHTML = letterHtml(lvEnd, paperOpts(lvEnd)); }
    else if (lvStart) playLetter({lvStart, lvEnd, endProgress, fledIds, newlyRead, nextLetter, shelf, paperOpts, onComplete: showGate});
    else void showGate();

    res.addEventListener('click', event => {
      if (letterSteps.length) { flushLetter(); return; } // 動きの最中の押しは、飛ばすだけ
      res.classList.add('skip');
      if (event.target.closest('.paper')) {
        handleLetterClick(event, {onWord: id => {
          const word = byId.get(id);
          if (word) openZoom({word, state: state(id, endProgress), box: endProgress.words[id]?.box ?? 0, next: reviewDay(endProgress.words[id], today),
            lineHtml: wordLineHtml(lvEnd, id, {face: faceOf})});
        }});
        return;
      }
      const cell = event.target.closest('.gq-stamp-cell');
      if (!cell) return;
      const info = zoomInfo[Number(cell.dataset.i)];
      if (info) openZoom({...info, lineHtml: lvEnd ? wordLineHtml(lvEnd, info.word.id, {face: faceOf}) : ''});
    });
    $(first ? '#gq-guild' : '#gq-again').focus({preventScroll: true});
  }

  // 配達完了：題字が押され、紙吹雪が降り、切手が1枚ずつ音を立てて並ぶ。押し戻されたときは静かに見せる。
  function celebrate(outcome, stamps, delay) {
    fx.attach(view);
    if (outcome.retreated) return;
    sfx('clear');
    if (reducedMotion()) return;
    later(260, () => {
      fx.burst(fx.center($('.gq-title')), {ring: 78, gold: 10, paper: 8});
      fx.shower();
    });
    const res = $('#gq-res');
    stamps.forEach((info, i) => later(delay + 330 + i * 70, () => {
      if (res.classList.contains('skip')) return;
      sfx('count', i);
      if (info.state === 'gold') fx.burst(visibleCenter(res.querySelector(`.gq-stamp-cell[data-i="${i}"]`)), {gold: 7, power: .6, up: 10});
    }));
  }

  // 結果の紙の中で、見えている所にある要素だけ中心を返す（隠れた所からは粒を出さない）。
  function visibleCenter(element) {
    const box = element?.getBoundingClientRect(), frame = $('#gq-res')?.getBoundingClientRect();
    if (!box || !frame || box.bottom > frame.bottom || box.top < frame.top) return null;
    return fx.center(element);
  }

  // 結果の1通：戻った語が1語ずつ濃くなる。読めた通は封筒になり、次の通の封筒が見える。
  // 押すか、動きを減らす設定のときは、残りをまとめて進める。
  function playLetter({lvStart, lvEnd, endProgress, fledIds, newlyRead, nextLetter, shelf, paperOpts, onComplete}) {
    const paper = $('#gq-paper');
    const changes = [];
    lvEnd.lines.forEach((line, li) => line.parts.forEach((part, wi) => {
      if (part.type !== 'word') return;
      const was = lvStart.lines[li].parts[wi].state;
      if (was !== part.state) changes.push({id: part.id, li, was, now: part.state});
    }));
    const faceFor = id => `<b class="face">${faceOf(id, 'print')}</b>`;
    const settle = () => { // 最後の姿に描き直す（読めた行の訳・読みあげのボタンも出る）。逃げた語は紙魚の顔つき。
      paper.innerHTML = letterHtml(lvEnd, paperOpts(lvEnd));
      for (const id of fledIds) {
        const el = paper.querySelector(`.w[data-id="${id}"]`);
        if (el && el.classList.contains('s-gone')) el.insertAdjacentHTML('beforeend', faceFor(id));
      }
    };
    const steps = changes.map((change, i) => live => {
      const el = paper.querySelector(`.w[data-id="${change.id}"]`);
      if (!el) return;
      if (live) { // 順に見せているときだけ鳴らす（まとめて飛ばしたときは静かに）
        sfx('trace', i);
        fx.burst(visibleCenter(el), {gold: 5, power: .45, up: 14});
      }
      el.querySelectorAll('.sh,.bug').forEach(b => { b.classList.add('pop'); setTimeout(() => b.remove(), 600); });
      el.classList.replace(`s-${change.was}`, `s-${change.now}`);
      const row = el.closest('.ln-wrap');
      const line = lvEnd.lines[change.li];
      const done = [...row.querySelectorAll('.w')].every(w => !w.classList.contains('s-gone'));
      row.classList.toggle('read', done && line.readable);
      const read = [...paper.querySelectorAll('.ln-wrap')].filter(r => r.querySelectorAll('.w.s-gone').length === 0).length;
      const ring = paper.querySelector('.ring');
      if (ring) ring.innerHTML = lampRing(read, false);
    });
    steps.push(settle);
    const env = $('#gq-env-sec');
    if (newlyRead) {
      steps.push(() => {
        const token = sessionToken;
        // 56通目の場面は、6区の門を開けて灯台へ進むときに流す。
        const scene = shelf === 56 ? null : sceneFor(scenes, shelf);
        // 色つきの紙芝居がある場面は、封筒の演出では文字の札を出さず、演出のあとに紙芝居を流す
        const cards = scene && sceneCards(kami, scene), kamiScene = Boolean(cards);
        warmCards(cards); // 封筒の演出のあいだに絵を読んでおく
        let fellBack = false;
        void presentCinema('playLetterComplete', {
          letter: lvEnd, scene: kamiScene ? null : scene, ward: byId.get(lvEnd.lines[0]?.ids[0])?.ch ?? 1, base: '', cue: sfx,
        }, async () => {
          fellBack = true;
          const furo = artFile('fuurouStamp');
          env.hidden = false;
          env.innerHTML = `${envelopeScene(furo)}${nextLetter ? `<div class="gq-next-env"><svg viewBox="0 0 54 36" aria-hidden="true"><rect x="2" y="3" width="50" height="30" rx="3" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="2"/><path d="M3 5l24 17L51 5" fill="none" stroke="var(--ink)" stroke-width="2"/></svg><span>${esc(nextLetter.from ?? '')} → ${esc(nextLetter.to ?? '')}</span></div>` : ''}`;
          const envelope = env.querySelector('.gq-env');
          const stages = [[100, 's1'], [1000, 's2'], [1500, 's3'], [2200, 'f-on'], [2550, 's4'], [2900, 'f-off'], [3500, 's5']];
          if (reducedMotion()) envelope.classList.add('s1', 's2', 's3', 's4', 's5');
          else stages.forEach(([ms, cls]) => later(ms, () => envelope.classList.add(cls)));
          sfx('lamp');
          env.scrollIntoView({block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth'});
          await new Promise(resolve => setTimeout(resolve, reducedMotion() ? 0 : 4400));
          if (token === sessionToken && scene) await presentScene(scene);
        }).then(async () => {
          if (token === sessionToken && kamiScene && !fellBack) await presentScene(scene);
        }).then(() => { if (token === sessionToken) return onComplete?.(); });
      });
    } else steps.push(() => { void onComplete?.(); });

    letterSteps = steps.map(run => ({run, done: false}));
    const exec = (step, live) => { if (!step.done) { step.done = true; step.run(live === true); } };
    flushLetter = () => {
      const pending = letterSteps;
      letterSteps = [];
      pending.forEach(step => exec(step));
    };
    const finish = () => { letterSteps = letterSteps.filter(step => !step.done); };
    if (reducedMotion() || changes.length === 0) {
      // 動かす語がない（または動きを減らす）ときは、すぐ最後の姿にする。封筒は動かさず見せる。
      flushLetter();
      return;
    }
    letterSteps.forEach((step, i) => {
      const at = 700 + (i < changes.length ? i * 230 : changes.length * 230 + 500 + (i - changes.length - 1) * 600);
      later(at, () => { exec(step, true); finish(); });
    });
  }

  // ---------- 入口 ----------

  // first: 最初の配達（保存なしの最初だけ）。地図を通らず配達から始め、終わると地図へ。
  // start: 途中から見るとき（review.mjs）の始め方。
  const STARTS = {
    gate: () => startQuest({gate: 1, short: true}),
    night: () => startQuest({mode: 'return', short: true,
      shelf: visitors(buildMap(words, progress, todayNumber()), rares, progress, todayNumber())[0]}),
    boss: () => { bossIntroSeen = false; void approachBoss(); },
    ending: () => void playEnding(),
    album: () => { onMap = false; openOptional(() => import('./album.mjs'), 'openAlbum', {mode: 'stamps'}); },
  };

  async function open({first = false, boss = false, start = null} = {}) {
    refreshProgress();
    setSpeechEnabled(progress.settings.speech !== false);
    void prepareSpeech().catch(() => {}); // 声の準備を先に始めて、最初の配達の「準備中…」を短くする
    stopSession();
    setScreen('guild');
    view.className = 'gq gq-home';
    view.innerHTML = `<div class="gq-loading" role="status">
      <p class="eyebrow">霧晴れ郵便局</p>
      <svg viewBox="0 0 120 100" aria-hidden="true" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round">
        <rect x="19" y="43" width="82" height="48" rx="4" fill="#e5cba3"/>
        <path class="gq-load-flap" d="M20 44 60 69 100 44Z" fill="#efd9b5"/>
        <g class="gq-load-sheet">
          <rect x="32" y="43" width="56" height="36" rx="2" fill="#fff9e9"/>
          <path d="M42 52h36m-36 7h29" fill="none" stroke="#99856b"/>
        </g>
        <path d="M20 44 60 70 100 44V87a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4Z" fill="#efd9b5"/>
        <path d="m22 88 25-26m51 26L73 62" fill="none"/>
        <path class="gq-load-flap gq-load-front" d="M20 44 60 69 100 44Z" fill="#efd9b5"/>
        <circle cx="60" cy="72" r="6" fill="var(--seal)"/>
      </svg>
      <p>よみこみ中</p>
    </div>`;
    try {
      words ??= await loadWords();
      const rareResponse = await fetch(new URL('../data/rare.json', import.meta.url));
      if (rareResponse.ok) rares = await rareResponse.json();
      const psResponse = await fetch(new URL('../data/story-ps.json', import.meta.url));
      if (psResponse.ok) postscript = await psResponse.json();
      byId = new Map([...words, ...rares].map(word => [word.id, word]));
      try {
        const response = await fetch(TAGS_URL);
        if (response.ok) tags = await response.json();
      } catch { /* 分類がなくても、紙魚は既存の5種で出る */ }
      if (!storyLoaded) {
        storyLoaded = true;
        [scenes, kami] = await Promise.all([loadScenes(), loadKami()]);
        // 英文が無い・壊れているときは、英文なしで遊ぶ。一部の街灯だけでもよい。
        try {
          const response = await fetch(STORY_URL);
          const data = response.ok ? await response.json() : null;
          if (Array.isArray(data?.letters)) story = {v: 1, letters: data.letters.filter(l => Array.isArray(l?.lines)), blank: data.blank ?? [], gate: data.gate ?? []};
        } catch { /* 英文なしで続ける */ }
      }
      ensureDefs(charaDefs());
      ensureAlbumCss();
      await Promise.all([loadStyle(MAP_CSS), ensureLetterCss()]);
    } catch (error) {
      view.innerHTML = `<p class="eyebrow">霧晴れ郵便局</p><p class="gq-warn">${esc(error.message)}</p><button class="text-button" id="gq-title" type="button">← タイトルへ</button>`;
      $('#gq-title').onclick = exit;
      return;
    }
    if (dev && boss) {
      const today = todayNumber();
      bossIntroSeen = true;
      progress = {...emptyProgress(), gates: [1, 2, 3, 4, 5, 6],
        words: Object.fromEntries(words.map(word => [word.id, {box: 3, due: today + 3, seen: 1, restored: true}]))};
      enterQuest({mode: 'boss'});
    } else if (first) startQuest({first: true});
    else if (STARTS[start]) STARTS[start]();
    else showMap();
  }

  document.addEventListener('visibilitychange', () => {
    trace?.cancel();
    if (document.hidden) keepPending();
    if (quest && quest.phase === 'battle') { lastFrame = performance.now(); paintBoard(); paintInput(); }
  });

  // 画面を閉じるときも、戦闘中で回答済みの語があれば保存する。
  // 撃破・入場の演出中も同じ。全ての盤面を解き終えていれば、届けた配達として保存する。
  window.addEventListener('pagehide', () => {
    if (!quest || quest.phase === 'finished' || quest.results.size === 0) return;
    quest.finish(!quest.allAnswered);
    hiddenFinish = true;
  });

  // 別のタブで進んだら、地図などにいるときは表示も新しい進捗にする。
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    if (refreshProgress() && onMap && words) showMap();
  });

  // 戻る（bfcache）で復元されたとき、pagehide が終わらせた配達は結果へ移す。
  window.addEventListener('pageshow', event => {
    if (!event.persisted || !hiddenFinish) return;
    hiddenFinish = false;
    if (quest && quest.phase === 'finished') showResults();
  });

  return {open, speechEnabled: () => progress.settings.speech !== false, setSpeech(on) { updateSettings({speech: on}); }, hasProgress: () => { refreshProgress(); return progress.quests > 0 || Object.keys(progress.words).length > 0; }};
}

function stampState(state) { return isRestored(state) ? rawStampState(state) : 'shadow'; }
