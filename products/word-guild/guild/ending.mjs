import {artBox} from './art.mjs';
import {CREDITS} from './credits.mjs';
import {esc, reducedMotion} from './dom.mjs';

const ENDING_URL = new URL('../data/ending.json', import.meta.url);

export async function loadEnding() {
  try {
    const response = await fetch(ENDING_URL);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

const CAST = [
  ['新人配達員', 'ツムギ'], ['封蝋のフクロウ', 'フウロウ'], ['郵便局長', 'ハトリ'],
  ['パン屋', 'ミナ'], ['ミナの息子', 'リク'], ['本屋・商店会長', 'アオイ'], ['倉庫の主任', 'ゴロー'],
  ['ヨスガ丸の元船長', 'ナギ'], ['役場の職員', 'キリ'], ['町長', 'トベ'], ['ホテルの支配人', 'ソラ'],
  ['元灯台守', 'シラセ（白紙卿）'],
];
const SONGS = ['坂の上の郵便局', '配達', '大物', 'まれびと', '白紙卿'];

export function rollCredits(view, title, done) {
  const still = reducedMotion();
  view.className = `gq gq-ending${still ? ' still' : ''}`;
  view.innerHTML = `
    ${artBox('key', 'gq-ending-art')}
    <div class="gq-ending-window">
      <div class="gq-ending-roll">
        <h1>霧晴れ郵便局</h1>
        ${title ? `<p>${esc(title)}</p>` : ''}
        <h2>登場人物</h2>
        ${CAST.map(([role, name]) => `<p><small>${esc(role)}</small><br>${esc(name)}</p>`).join('')}
        <h2>曲</h2>
        ${SONGS.map(name => `<p>${esc(name)}</p>`).join('')}
        <h2>クレジット</h2>
        ${CREDITS.lists.map(({name}) => `<p>${esc(name)}</p>`).join('')}
        <p>${esc(CREDITS.author)}</p>
        <p>${esc(CREDITS.license.name)}</p>
        ${[...CREDITS.assets].map(line => `<p>${esc(line)}</p>`).join('')}
        <h2>制作</h2>
        <p>Reo</p>
        <p class="gq-ending-thanks">遊んでくれて、ありがとう。</p>
        <h2>おわり</h2>
      </div>
    </div>
    <button type="button" class="text-button gq-ending-next">${still ? '地図へ' : 'タップで早送り'}</button>`;
  const button = view.querySelector('.gq-ending-next');
  if (still) {
    button.onclick = done;
    return () => { button.onclick = null; };
  }
  const roll = view.querySelector('.gq-ending-roll');
  const distance = roll.parentElement.clientHeight;
  const animation = roll.animate(
    [{transform: `translateY(${distance}px)`}, {transform: `translateY(calc(-100% + ${distance / 2}px))`}],
    {duration: 33000, fill: 'both'},
  );
  const finish = () => { view.removeEventListener('click', speedUp); done(); };
  function speedUp() {
    if (animation.playbackRate >= 6) animation.finish();
    else {
      animation.updatePlaybackRate(6);
      button.textContent = '地図へ';
    }
  }
  view.addEventListener('click', speedUp);
  animation.onfinish = finish;
  return () => {
    view.removeEventListener('click', speedUp);
    animation.onfinish = null;
    animation.cancel();
  };
}
