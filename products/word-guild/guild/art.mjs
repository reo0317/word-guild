// 絵の「名前 → ファイル」の表。kind は絵の収め方：
//   bg     背景・オープニング。枠いっぱいに敷く（cover）。
//   sprite キャラと敵。透過のまま、枠に収める（contain）。背景色も枠も付けない。
import {esc} from './dom.mjs';

export const ART = {
  key:        {file: 'art/key-visual.webp',     kind: 'bg', label: '霧の坂と郵便局', ready: true},
  open1:      {file: 'art/key-visual.webp',     kind: 'bg', label: '霧の坂と郵便局', ready: true},
  open2:      {file: 'art/open-2.webp',         kind: 'bg', label: '霧が手紙の文字を消す', ready: true},
  open3:      {file: 'art/open-3.webp',         kind: 'bg', label: 'ハトリ局長が鞄を渡す', ready: true},
  post:       {file: 'art/post-office.webp',    kind: 'bg', label: '局の中', ready: true},
  ward1:      {file: 'art/ward-1.webp',         kind: 'bg', label: '坂の上の朝市', ready: true},
  ward2:      {file: 'art/ward-2.webp',         kind: 'bg', label: '石だたみ商店街', ready: true},
  ward3:      {file: 'art/ward-3.webp',         kind: 'bg', label: '波止場の倉庫街', ready: true},
  ward4:      {file: 'art/ward-4.webp',         kind: 'bg', label: '時計塔の役場', ready: true},
  ward5:      {file: 'art/ward-5.webp',         kind: 'bg', label: '駅前ホテル通り', ready: true},
  bossArena:  {file: 'art/boss-arena.webp',    kind: 'bg', label: '灯台の回廊', ready: true},
  bossBlank:  {file: 'art/boss-blank.webp',    kind: 'sprite', label: '白紙卿', ready: true},
  bossBlank2: {file: 'art/boss-blank-2.webp',  kind: 'sprite', label: '膝をついた白紙卿', ready: true},
  ward6:      {file: 'art/ward-6.webp',         kind: 'bg', label: '灯台岬', ready: true},
  tsumugi:    {file: 'art/tsumugi-normal.webp', kind: 'sprite', label: 'ツムギ', ready: true},
  tsumugiJoy: {file: 'art/tsumugi-joy.webp',    kind: 'sprite', label: 'ツムギ（喜び）', ready: true},
  fuurou:     {file: 'art/fuurou-normal.webp',  kind: 'sprite', label: 'フウロウ', ready: true},
  fuurouStamp:{file: 'art/fuurou-stamp.webp',   kind: 'sprite', label: 'フウロウ（判を押す）', ready: true},
  hatori:     {file: 'art/hatori-normal.webp',  kind: 'sprite', label: 'ハトリ局長', ready: true},
  hatoriSmile:{file: 'art/hatori-smile.webp',   kind: 'sprite', label: 'ハトリ局長（笑顔）', ready: true},
  shimi:      {file: 'art/shimi.webp',          kind: 'sprite', label: 'シミ', ready: true},
  keshikasu:  {file: 'art/keshikasu.webp',      kind: 'sprite', label: 'ケシカス', ready: true},
  nijimi:     {file: 'art/nijimi.webp',         kind: 'sprite', label: 'ニジミ', ready: true},
  hokoridama: {file: 'art/hokoridama.webp',     kind: 'sprite', label: 'ホコリダマ', ready: true},
  atenashi:   {file: 'art/atenashi.webp',       kind: 'sprite', label: 'アテナシ', ready: true},
  oshimi:     {file: 'art/oshimi.webp',         kind: 'sprite', label: 'オオシミ', ready: true},
};

// 手紙の宛先ごとの家（街灯番号1〜56）。
export const HOUSE_ART = Object.fromEntries(
  Array.from({length: 56}, (_, i) => [i + 1, `art/house-${i + 1}.webp`])
);

// 分類名から、後日届く紙魚の体の絵を引く。
export const BODY_ART = Object.fromEntries(
  ['money', 'work', 'person', 'time', 'place', 'move', 'food', 'doc',
    'goods', 'tool', 'nature', 'body', 'mind', 'number', 'action', 'state']
    .map(category => [category, `art/body-${category}.webp`])
);

// quest.mjs の敵の名前（変えない）→ 新しい敵の絵。大物の盤面は oshimi（view.mjs）。
export const ENEMY_ART = {cat: 'shimi', dog: 'keshikasu', sun: 'nijimi', ant: 'hokoridama', animal: 'atenashi'};
export const BIG_ENEMY_ART = 'oshimi';

// 灯台は、最後の夜まで灯らない。白紙卿を帰したあとは、灯った絵（-lit）に替える。
const LIT = new Set(['key', 'post', 'ward1', 'ward2', 'ward3', 'ward4', 'ward5', 'ward6']);
let lighthouse = false;
export const setLighthouse = on => { lighthouse = Boolean(on); };
export const townFile = file => (lighthouse ? file.replace(/\.webp$/, '-lit.webp') : file);

export const artFile = name => (LIT.has(name) ? townFile(ART[name].file) : ART[name]?.file ?? null);

export function artBox(name, extra = '') {
  const art = ART[name];
  if (!art) throw new Error(`未定義の絵: ${name}`);
  const attrs = `data-art="${esc(name)}" role="img" aria-label="${esc(art.label)}"`;
  // 届いていない絵は、仮の色の箱のまま（今は全部 ready）。
  if (!art.ready) return `<div class="art art-box ${esc(extra)}" ${attrs}></div>`;
  return `<div class="art art-ready art-${art.kind} ${esc(extra)}" ${attrs}><img src="${esc(artFile(name))}" alt="" decoding="async"></div>`;
}

// 表情の差し替え（フウロウが判を押す、ツムギが喜ぶ、など）。
export function swapArt(box, name) {
  const art = ART[name];
  const img = box?.querySelector('img');
  if (!art || !img) return;
  img.src = artFile(name);
  box.dataset.art = name;
}
