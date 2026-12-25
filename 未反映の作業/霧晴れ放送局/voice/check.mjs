// 声の高さの読み取りを、合成した声（母音・ハミング、低い声〜高い声、ふるえ、雑音）で確かめる。人の声での確認ではない。
// 使い方：node check.mjs
import {readPitch, cents} from './pitch.mjs';
const RATE = 48000, FRAME = 2048, SECONDS = 1.2;
const VOWELS = {'あ': [800, 1200, 2500], 'い': [300, 2300, 3000], 'う': [350, 1300, 2300], 'え': [500, 1900, 2600], 'お': [500, 850, 2500], 'ん（ハミング）': [250, 1000, 2200]};
let seed = 7; const random = () => { seed = seed * 1664525 + 1013904223 >>> 0; return seed / 2 ** 32; };
const gauss = () => Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random());
function voice(f0, formants, snr, hum) {
  const n = Math.floor(RATE * SECONDS), x = new Float32Array(n), truth = new Float32Array(n);
  const top = Math.min(40, Math.floor(8000 / f0)), amp = [];
  for (let h = 1; h <= top; h++) {
    const f = h * f0; let g = 0;
    formants.forEach((c, k) => { const w = 60 + 40 * k; g += [1, .5, .25][k] / (1 + ((f - c) / w) ** 2); });
    amp[h] = (g + .02) / h ** (hum ? 1.6 : .8);
  }
  let phase = 0, drift = 0, power = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE; drift += gauss() * .0008; drift *= .9999;
    const f = f0 * 2 ** ((25 * Math.sin(2 * Math.PI * 5.5 * t) + 100 * drift) / 1200); // 自然なふるえ（±25セント）とゆらぎ
    truth[i] = f; phase += f / RATE;
    for (let h = 1; h <= top; h++) x[i] += amp[h] * Math.sin(2 * Math.PI * h * phase);
    power += x[i] ** 2;
  }
  const level = Math.sqrt(power / n), noise = level / 10 ** (snr / 20); let low = 0;
  for (let i = 0; i < n; i++) { low = .97 * low + .03 * gauss(); x[i] = (x[i] + noise * (.6 * gauss() + 5.3 * low * .8)) / level * .1; } // 部屋の低い音まじりの雑音
  return {x, truth};
}
const start = performance.now(); let frames = 0; const rows = [];
for (const snr of [30, 20, 10]) {
  const errors = []; let missed = 0, total = 0;
  for (const [name, formants] of Object.entries(VOWELS)) for (const f0 of [98, 131, 175, 220, 294, 392, 523, 698]) {
    const {x, truth} = voice(f0, formants, snr, name.startsWith('ん'));
    for (let i = 4800; i + FRAME < x.length; i += 1024) {
      total++; frames++;
      const {hz} = readPitch(x.subarray(i, i + FRAME), RATE);
      if (!hz) { missed++; continue; }
      errors.push(Math.abs(cents(hz, truth[i + FRAME / 2 | 0])));
    }
  }
  errors.sort((a, b) => a - b); const at = q => errors[Math.floor(errors.length * q)];
  rows.push({'声と雑音の差(dB)': snr, '切れ端の数': total, 'ずれの真ん中(セント)': +at(.5).toFixed(1), '95%がこの中(セント)': +at(.95).toFixed(1), '半音の半分より外れた(%)': +(100 * errors.filter(e => e > 50).length / errors.length).toFixed(2), '読めなかった(%)': +(100 * missed / total).toFixed(2)});
}
console.table(rows); console.log(`1回の計算：${((performance.now() - start) / frames).toFixed(2)} ミリ秒（声の合成も含む）。音は ${(FRAME / RATE * 1000).toFixed(0)} ミリ秒ぶんずつ読む。声なし：${readPitch(new Float32Array(FRAME), RATE).hz}`);
