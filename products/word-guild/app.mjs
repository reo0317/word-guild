// 入口：タイトル → オープニング → 最初の配達 → 局。2回目からは タイトル →「つづきから」→ 局。
// 局・配達・結果は guild/view.mjs、絵の表は guild/art.mjs、音は guild/music.mjs。
import {mountGuild} from './guild/view.mjs';
import {createMusic} from './guild/music.mjs';
import {artBox, artFile} from './guild/art.mjs';
import {CHAPTERS, reviewStorage, seedChapter} from './guild/review.mjs';
import {loadWords} from './guild/words.mjs';
import {todayNumber} from './guild/srs.mjs';
import {announceFog} from './guild/map.mjs';
import {setCaption, watchPhrases} from './guild/phrase.mjs';

const view = document.querySelector('#view');
watchPhrases(); // 日本語の文は、文節の切れ目だけで折り返す
const params = new URLSearchParams(location.search);
const music = createMusic();
const SOUND_KEY = 'kiriharePost.sound';
let soundOn = true;
try { soundOn = localStorage.getItem(SOUND_KEY) !== 'off'; } catch { /* 保存できなくても遊べる */ }
music.setEnabled(soundOn);

// 保存先を差しかえる配り方（非公開で遊ぶ版）では、入口のページが kirihareHost を置く。
const host = globalThis.kirihareHost ?? {};
const guild = mountGuild({view, dev: params.get('dev') === '1', music, exit: title, setScreen() {}, storage: host.storage,
  transfer: Boolean(host.storage) || location.hostname.endsWith('.github.io')});

// 途中から見る（審査・試遊用）。?review=1 のときだけタイトルに入口を出す。ふだんの記録には触れない。
const reviewing = Boolean(host.review) || params.get('review') === '1';
let playing = guild; // いま遊んでいる方（ふだん／途中から見る）
let reviewGuild = null;
let reviewStore = null;
async function startChapter(chapter) {
  unlockSound();
  let storage = null;
  try { storage = localStorage; } catch { /* 保存なしで見られる */ }
  reviewStore ??= reviewStorage(storage);
  reviewGuild ??= mountGuild({view, music, exit: chapters, setScreen() {}, storage: reviewStore});
  try {
    const [words, rares] = await Promise.all([loadWords(), fetch(new URL('./data/rare.json', document.baseURI)).then(r => r.json())]);
    seedChapter(reviewStore, chapter.id, words, rares, todayNumber(), guild.speechEnabled());
  } catch { /* 読めないときは open の側が知らせる */ }
  announceFog(false, reviewStore); // 霧の日は、選ぶたびに知らせから見せる
  playing = reviewGuild;
  if (chapter.id === 'first') opening();
  else reviewGuild.open({start: chapter.start});
}

function chapters() {
  music.play('post');
  view.onclick = null;
  view.className = 'kp kp-chapters';
  view.innerHTML = `
    <header><h1>途中から見る</h1><p>見たい場面の切手を選んでください</p></header>
    <div class="kp-stamps">${CHAPTERS.map(({id, name, note, art}) => `
      <button type="button" class="kp-stamp" data-chapter="${id}"><span class="kp-stamp-art"><img src="${art}" alt=""></span><b>${name}</b><small>${note}</small></button>`).join('')}
    </div>
    <button class="text-button" id="kp-back" type="button">タイトルへ</button>`;
  view.querySelectorAll('[data-chapter]').forEach(button => {
    button.onclick = event => {
      event.stopPropagation();
      view.querySelectorAll('[data-chapter]').forEach(other => { other.disabled = true; });
      void startChapter(CHAPTERS.find(({id}) => id === button.dataset.chapter));
    };
  });
  view.querySelector('#kp-back').onclick = title;
}

// 開始ボタンの処理の中で音を鳴らし始める（Safari の自動再生の制限）。
function unlockSound() {
  music.setEnabled(soundOn);
  music.resume();
}

// タイトルの丸いスイッチ：絵（音符・スピーカー）と小さな文字。切ると絵に斜線が入る。
const SWITCH = {
  sound: {name: '曲と効果音', path: 'M9 17.5V5.5l10-2v12M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z'},
  speech: {name: '読みあげ', path: 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12'},
};
function paintSwitch(button, kind, on) {
  const {name, path} = SWITCH[kind];
  button.setAttribute('aria-pressed', on);
  button.setAttribute('aria-label', `${name} ${on ? 'オン' : 'オフ'}`);
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>${on ? '' : '<path d="M3 3l18 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'}</svg><small>${on ? 'オン' : 'オフ'}</small>`;
}

function title() {
  playing = guild;
  try { soundOn = localStorage.getItem(SOUND_KEY) !== 'off'; } catch {}
  const returning = guild.hasProgress();
  music.play('post');
  // オープニングの2・3枚目を先に読んでおく（めくったときに絵が白いままにならないように）
  if (!returning) for (const name of ['open2', 'open3']) { const img = new Image(); img.decoding = 'async'; img.src = artFile(name); }
  view.className = 'kp kp-title';
  view.innerHTML = `
    ${artBox('key', 'kp-key')}
    <div class="kp-head"><h1>霧晴れ郵便局</h1><p>なぞって届ける英単語</p></div>
    <div class="kp-foot">
      <button class="primary" id="kp-start" type="button">${returning ? 'つづきから' : 'はじめる'}</button>
      <button class="text-button" id="kp-sound" type="button" aria-pressed="${soundOn}"></button>
      ${reviewing ? '<button class="text-button" id="kp-chapters" type="button">途中から見る</button>' : ''}
    </div>`;
  if (reviewing) view.querySelector('#kp-chapters').onclick = chapters;

  view.querySelector('#kp-sound').insertAdjacentHTML('afterend', `<button type="button" class="kp-switch" id="kp-speech"></button>`);
  const speech = view.querySelector('#kp-speech');
  const paintSpeech = () => paintSwitch(speech, 'speech', guild.speechEnabled());
  paintSpeech();
  speech.onclick = () => { guild.setSpeech(!guild.speechEnabled()); paintSpeech(); };
  const sound = view.querySelector('#kp-sound');
  const paintSound = () => paintSwitch(sound, 'sound', soundOn);
  paintSound();
  sound.onclick = () => {
    soundOn = !soundOn;
    try { localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); } catch { /* 同上 */ }
    music.setEnabled(soundOn);
    if (soundOn) music.resume();
    if (!soundOn) music.stop();
    paintSound();
  };
  view.querySelector('#kp-start').onclick = event => {
    event.stopPropagation(); // 同じタップでオープニングの1枚目を送らない
    unlockSound();
    if (returning) guild.open();
    else opening();
  };
}

// オープニング。絵は3枚、文は2行ずつ。タップで送り、「とばす」で最初の配達へ。
const OPENING = [
  {art: 'open1', lines: ['海沿いの坂の町、ヨスガ港。', 'ある朝、白い霧が出て、手紙の言葉が消えはじめた。']},
  {art: 'open2', lines: ['看板も、帳簿も、宛名も、霧に消えていく。', '言葉を食べているのは、紙とインクの小さな魔物たち。']},
  {art: 'open3', lines: ['新人のツムギは、局長から鞄を受け取った。', '「消えた言葉を取り戻して、手紙を届けておいで」']},
];

function opening(step = 0, replay = false) {
  const page = OPENING[step];
  const last = step === OPENING.length - 1;
  view.className = 'kp kp-opening';
  view.innerHTML = `
    ${artBox(page.art, 'kp-key')}
    <button class="text-button kp-skip" id="kp-skip" type="button">とばす</button>
    <button class="kp-page" id="kp-next" type="button" aria-label="${last ? '最初の配達へ' : '次へ'}">
      <span class="kp-text">${page.lines.map(() => '<span></span>').join('')}</span>
      <small aria-hidden="true">${step + 1} / ${OPENING.length}　タップで${last ? (replay ? 'もどる' : 'はじめる') : '次へ'}</small>
    </button>`;
  view.querySelectorAll('.kp-text > span').forEach((line, i) => setCaption(line, page.lines[i]));
  const finish = () => {
    view.onclick = null;
    if (replay === 'map') { playing.open(); return; }
    if (replay) { title(); return; }
    music.sfx('stamp'); playing.open({first: true});
  };
  view.querySelector('#kp-skip').onclick = event => { event.stopPropagation(); finish(); };
  // 絵のどこを押しても次へ（「タップで次へ」の表示どおり）
  view.onclick = event => {
    if (!view.classList.contains('kp-opening') || event.target.closest('#kp-skip')) return;
    view.onclick = null;
    if (last) finish(); else opening(step + 1, replay);
  };
}

// 地図の郵便局を押すと、はじまりの物語を見返して地図へ戻る。
window.addEventListener('wg:story', () => opening(0, 'map'));

if (params.get('dev') === '1' && location.hash === '#boss') guild.open({boss: true});
else if (params.get('guild') === '1') guild.open();
else title();
