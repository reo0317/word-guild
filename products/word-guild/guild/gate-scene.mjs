// 区の門の配達の場面：奥に閉じた門、最後の盤面では霧の中の白紙卿と、去りぎわに落とす白いカード。
// 配達の画面（view.mjs）が、いつもの背景と紙魚のあいだに重ねる。見た目は style.css の「門の前」。
import {GATE_RECTS} from '../art/map-art.mjs';
import {artFile} from './art.mjs';

const doorFile = (ch, side) => `art/gate-${ch}-door-${side}.webp`;
const frameFile = ch => `art/gate-${ch}.webp`;

// 登場の前に読んでおく絵
export const gateFiles = ch => [frameFile(ch), doorFile(ch, 'l'), doorFile(ch, 'r'), artFile('bossBlank')];

export function gateHtml(ch) {
  const [x, y, w, h] = GATE_RECTS[ch].map(n => n * 100);
  const door = (side, i) => `<img alt="" src="${doorFile(ch, side)}" style="left:${(x + i * w / 2).toFixed(2)}%;top:${y.toFixed(2)}%;width:${(w / 2).toFixed(2)}%;height:${h.toFixed(2)}%">`;
  return `<div class="gq-gate-behind" aria-hidden="true">${door('l', 0)}${door('r', 1)}<img class="frame" alt="" src="${frameFile(ch)}"></div>`;
}

export const guardHtml = () => `<div class="gq-guard-man" id="gq-guard-man" aria-hidden="true"><img alt="" src="${artFile('bossBlank')}"></div>
  <i class="gq-guard-mist" aria-hidden="true"></i><i class="gq-guard-mist b" aria-hidden="true"></i><i class="gq-guard-fog" aria-hidden="true"></i>`;

// 落としていく白いカード。drop は舞い落ちる高さ（px）。
export const leftCardHtml = drop => `<i class="gq-guard-card" style="--drop:${Math.round(drop)}px" aria-hidden="true"></i>`;
