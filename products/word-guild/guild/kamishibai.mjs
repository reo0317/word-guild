// Scene cards compose a background, parts and SVG props. Positions and
// heights are percentages of the card. Characters use sizes and alpha trim
// to align their visible feet with y, with optional depth for perspective.
// Letter cards carry a finished picture (pic) and marked-up English text.

import {setCaption} from './phrase.mjs';

const art = new URL('../art/', import.meta.url);
const ink = '#1f2a44';
const cardAspect = 3 / 2;
const propPalette = {
  paper: '#fff8e6',
  seal: '#c8462f',
  lamp: '#e7b04a',
  white: '#fff'
};

const props = {
  memo: ['0 0 72 88', `
    <path fill="var(--paper)" d="M8 5h40l16 16v62H8z"/>
    <path d="M48 5v17h16M20 37h32M20 50h32M20 63h22"/>`],
  letter: ['0 0 96 64', `
    <rect fill="var(--paper)" x="5" y="8" width="86" height="48" rx="5"/>
    <path d="m7 52 27-24m55 24L62 28"/>
    <path fill="var(--paper)" d="m6 12 34 24q8 6 16 0l34-24"/>
    <circle fill="var(--seal)" cx="48" cy="36" r="8"/>`],
  letters: ['0 0 104 80', `
    <rect fill="var(--lamp)" x="20" y="16" width="77" height="48" rx="4" transform="rotate(12 58 40)"/>
    <rect fill="var(--paper)" x="10" y="12" width="78" height="48" rx="4" transform="rotate(-13 49 36)"/>
    <rect fill="var(--paper)" x="6" y="29" width="83" height="44" rx="4"/>
    <path d="m8 32 34 22q6 4 12 0l33-22"/>
    <circle fill="var(--seal)" cx="48" cy="54" r="7"/>`],
  bag: ['0 0 98 90', `
    <path d="M20 40 28 17Q33 5 46 5t21 12l10 23" stroke-width="8"/>
    <path fill="var(--lamp)" d="M15 29h69l9 46q1 9-9 9H14q-10 0-9-9z"/>
    <path fill="var(--paper)" d="M15 29h69l-6 22-29 9-29-9z"/>
    <rect fill="var(--seal)" x="42" y="49" width="14" height="15" rx="3"/>`],
  drawer: ['0 0 110 80', `
    <path fill="var(--lamp)" d="M22 18 37 6h65v51L88 70H22z"/>
    <path d="M88 18 102 6M22 18h66v38"/>
    <path fill="var(--ink)" d="M29 28h50v24H29z"/>
    <path fill="var(--paper)" d="M6 49 29 36h50l-12 13v24H6z"/>
    <path fill="var(--lamp)" d="M6 49h61v24H6z"/>
    <path d="M27 56v5h20v-5"/>`],
  question: ['0 0 62 84', `
    <path fill="var(--lamp)" d="M7 25C7 12 17 5 31 5c14 0 24 8 24 20 0 10-5 15-13 21-4 3-5 5-5 10H24c0-10 2-14 10-20 5-4 8-7 8-11 0-6-4-9-11-9-7 0-11 4-11 9z"/>
    <circle fill="var(--lamp)" cx="30" cy="71" r="7"/>`],
  fog: ['0 0 120 60', `
    <g stroke="none" fill="#fffaf0" opacity=".78">
      <path d="M4 22q10-10 24-4 10-12 26-4 14-10 30-1 16-6 30 6-8 6-22 4-12 6-26 2-14 6-28 1-14 6-28 0-6 1-6-4z"/>
      <path d="M18 44q10-8 22-3 12-10 26-3 14-8 28 0 12-4 22 5-8 5-20 3-12 5-26 1-14 5-26 0-12 4-24 0-4 0-2-3z" opacity=".8"/>
    </g>`],
  clock: ['0 0 82 82', `
    <circle fill="var(--lamp)" cx="41" cy="41" r="35"/>
    <circle fill="var(--paper)" cx="41" cy="41" r="28"/>
    <path d="M41 21v20l13 9"/>`],
  door: ['0 0 78 100', `
    <path d="M8 94V7h56v87M5 94h14m34 0h19"/>
    <path fill="var(--lamp)" d="M8 7 48 17v68L8 96z"/>
    <circle fill="var(--seal)" cx="37" cy="53" r="3"/>`],
  bread: ['0 0 98 64', `
    <path fill="var(--lamp)" d="M5 42C5 22 26 8 50 8c23 0 43 11 43 32 0 12-12 16-44 16S5 52 5 42z"/>
    <path d="m24 23 8 11m10-18 9 13m10-12 9 13"/>`],
  card: ['0 0 94 66', `
    <rect fill="var(--white)" x="5" y="6" width="84" height="54" rx="4"/>`]
};

export const propNames = Object.freeze(Object.keys(props));

function renderProp(name) {
  const [viewBox, artwork] = props[name];
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'kami-part');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', ink);
  svg.setAttribute('stroke-width', '4.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.style.setProperty('--ink', ink);
  for (const [color, value] of Object.entries(propPalette)) {
    svg.style.setProperty(`--${color}`, value);
  }
  svg.innerHTML = artwork;
  return svg;
}

const SLOW_MS = 700;
function preload(url) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = async () => {
      try {
        await image.decode();
        resolve(image);
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

const styles = `
  .kami-player, .kami-player * { box-sizing: border-box; }
  .kami-player {
    width: min(calc(100% - 32px), 608px); max-width: none;
    max-height: calc(100% - 32px); padding: 0; border: 0;
    color: #362319; background: #fbefda; border-radius: 12px;
    box-shadow: 0 12px 50px #180d0ba0; text-align: center;
  }
  @media (max-width: 640px) {
    .kami-player[open] {
      position: fixed; inset: 0; display: flex; flex-direction: column;
      height: 100%; max-height: none; background: transparent; box-shadow: none;
      border-radius: 0;
    }
    .kami-player::before, .kami-player::after { content: ''; flex: 1 0 16px; }
    .kami-player::before { max-height: 120px; }
    .kami-panel {
      flex: none; border-radius: 12px; overflow: hidden; background: #fbefda;
    }
  }
  .kami-player.waiting > .kami-panel { opacity: 0; }
  .kami-player::backdrop { background: #291a18d9; }
  .kami-toolbar { display: flex; justify-content: flex-end; padding: 5px 8px; background: linear-gradient(#754631, #542d20); border-bottom: 3px ridge #986747; }
  .kami-close {
    width: 44px; height: 44px; display: grid; place-items: center; padding: 0;
    border: 1px solid #e6c492; border-radius: 50%; background: #fbefda;
    color: #362319; font: 25px/1 system-ui; cursor: pointer;
  }
  .kami-frame {
    position: relative; display: block; width: 100%; aspect-ratio: ${cardAspect};
    overflow: hidden; padding: 0; margin: 0; border: 0; background: #e9c388;
    cursor: pointer; touch-action: manipulation; user-select: none;
    -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
  }
  .kami-frame::after {
    content: ''; position: absolute; z-index: 2; inset: 0; pointer-events: none;
    box-shadow: inset 0 0 12px #3e1d1470;
  }
  .kami-frame:has(.kami-picture)::after { box-shadow: none; }
  .kami-frame:focus-visible { outline: 3px solid #1f2a44; outline-offset: -8px; }
  .kami-player figure { margin: 0; }
  .kami-card {
    position: absolute; z-index: 0; inset: 0; display: block; pointer-events: none;
    background: #e9c388;
  }
  .kami-tap {
    position: absolute; z-index: 3; right: 12px; bottom: 12px;
    width: 34px; height: 34px; display: grid; place-items: center;
    border-radius: 50%; background: #362319; color: #fff8e6;
    font: 20px/1 system-ui, sans-serif; pointer-events: none;
  }
  .kami-player figure { cursor: pointer; touch-action: manipulation; }
  .kami-picture { background: #fbefda; }
  .kami-bg, .kami-part { position: absolute; display: block; object-fit: contain; }
  .kami-bg { inset: 0; width: 100%; height: 100%; }
  .kami-part { object-position: center bottom; }
  .kami-caption {
    margin: 0; padding: 12px 16px 5px; min-height: calc(4.65em + 17px);
    font: 17px/1.55 system-ui, sans-serif; text-align: start;
  }
  .kami-caption:lang(en) { font: 18px/1.55 Georgia, serif; }
  .kami-word { font-weight: 600; border-bottom: 2px dotted currentColor; }
  .kami-progress { padding: 4px 12px 10px; font: 12px/1.4 system-ui, sans-serif; }
`;

function makeElement(tag, className) {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

function renderCard(card) {
  const surface = makeElement('span', card.pic ? 'kami-card kami-picture' : 'kami-card');
  surface.setAttribute('aria-hidden', 'true');
  if (card.background) {
    const image = card.background.cloneNode();
    image.className = 'kami-bg';
    image.alt = '';
    surface.append(image);
  }
  for (const { image, prop, x, y, h, trim, flip, rot = 0 } of card.layers) {
    const part = prop ? renderProp(prop) : image.cloneNode();
    if (!prop) {
      part.className = 'kami-part';
      part.alt = '';
    }
    part.style.left = `${x}%`;
    if (trim) {
      const canvasHeight = h / trim.height;
      part.style.bottom = `${100 - y - canvasHeight * trim.bottom}%`;
      part.style.height = `${canvasHeight}%`;
      part.style.width = `${canvasHeight * (image.naturalWidth / image.naturalHeight) / cardAspect}%`;
    } else {
      part.style.bottom = `${100 - y}%`;
      part.style.width = `${Math.min(x, 100 - x) * 2}%`;
      part.style.height = `${Math.min(h, y)}%`;
    }
    part.style.transform = `translateX(-50%) rotate(${rot}deg) scaleX(${flip ? -1 : 1})`;
    surface.append(part);
  }
  return surface;
}

function renderLetterCaption(caption, text) {
  caption.replaceChildren();
  for (const [index, fragment] of text.split(/\{([^}]+)\}/g).entries()) {
    if (index % 2 === 0) {
      caption.append(fragment);
    } else {
      const word = makeElement('span', 'kami-word');
      word.textContent = fragment;
      caption.append(word);
    }
  }
}

export async function playKamishibai(container, { cards, sizes = {}, trim = {} }) {
  if (!cards.length) return;
  const dialog = makeElement('dialog', 'kami-player');
  dialog.setAttribute('aria-label', '紙芝居');
  const style = document.createElement('style');
  style.textContent = styles;
  const toolbar = makeElement('div', 'kami-toolbar');
  const close = makeElement('button', 'kami-close');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', '閉じる');
  close.autofocus = true;
  toolbar.append(close);

  const figure = document.createElement('figure');
  const frame = makeElement('button', 'kami-frame');
  frame.type = 'button';
  frame.disabled = true;
  const caption = makeElement('figcaption', 'kami-caption');
  caption.lang = 'ja';
  caption.setAttribute('aria-live', 'polite');
  const progress = makeElement('div', 'kami-progress');
  figure.append(frame, caption, progress);
  const panel = makeElement('div', 'kami-panel');
  panel.append(toolbar, figure);
  dialog.append(style, panel);
  container.append(dialog);

  const closed = new Promise(resolve => {
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve();
    }, { once: true });
  });
  close.addEventListener('click', () => dialog.close());
  // 絵がそろうまで箱を見せない。長くかかるときだけ、待っていることを知らせる。
  dialog.classList.add('waiting');
  const slow = setTimeout(() => {
    caption.textContent = '読み込み中…';
    dialog.classList.remove('waiting');
  }, SLOW_MS);
  const reveal = () => {
    clearTimeout(slow);
    dialog.classList.remove('waiting');
  };
  dialog.showModal();

  async function prepare() {
    const images = new Map();
    function load(url) {
      if (!images.has(url)) images.set(url, preload(url));
      return images.get(url);
    }
    const artUrl = name => new URL(`${name}.webp`, art).href;
    const prepared = await Promise.all(cards.map(async card => {
      const [background, layers] = await Promise.all([
        card.pic || card.bg ? load(artUrl(card.pic ?? card.bg)) : null,
        Promise.all((card.parts ?? []).map(async part => {
          const image = await load(artUrl(part.art));
          if (!image) return null;
          if (!Object.hasOwn(sizes, part.art)) return { ...part, image };
          const bounds = trim[part.art];
          if (!bounds) throw new Error(`No alpha bounds for ${part.art}`);
          return { ...part, image, h: sizes[part.art] * (part.depth ?? 1), trim: bounds };
        }))
      ]);
      return {
        ...card,
        background,
        layers: [
          ...layers.filter(Boolean),
          ...(card.props ?? []).filter(({ prop }) => Object.hasOwn(props, prop))
        ]
      };
    }));
    if (!dialog.open) { clearTimeout(slow); return; }

    let index = 0;
    const tapHint = makeElement('span', 'kami-tap');
    tapHint.setAttribute('aria-hidden', 'true');
    tapHint.textContent = '☝';
    frame.disabled = false;

    function showCard() {
      const card = prepared[index];
      frame.replaceChildren(renderCard(card));
      if (index === 0) frame.append(tapHint);
      caption.lang = card.text ? 'en' : 'ja';
      if (card.text) renderLetterCaption(caption, card.text);
      else setCaption(caption, card.caption);
      progress.textContent = `${index + 1} / ${cards.length}`;
      frame.setAttribute('aria-label', index === cards.length - 1 ? '紙芝居を閉じる' : '次のカード');
    }

    function advance() {
      if (index === cards.length - 1) dialog.close();
      else {
        index++;
        showCard();
      }
    }

    function goBack() {
      if (index === 0) return;
      index--;
      showCard();
    }

    showCard();
    reveal();
    figure.addEventListener('click', event => {
      if (index < cards.length - 1) frame.focus({ preventScroll: true });
      if (index > 0 && index < cards.length - 1 && event.detail > 0 && frame.contains(event.target)) {
        const picture = frame.getBoundingClientRect();
        if (event.clientX < picture.left + picture.width / 4) {
          goBack();
          return;
        }
      }
      advance();
    });
    dialog.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      switch (event.key) {
        case 'ArrowLeft':
          goBack();
          break;
        case 'Enter':
          if (event.target === close) return;
          advance();
          break;
        case 'ArrowRight':
          advance();
          break;
        default:
          return;
      }
      event.preventDefault();
    });
  }

  void prepare().catch(() => {
    reveal();
    if (dialog.open) caption.textContent = '紙芝居を読み込めませんでした。';
  });
  return closed;
}
