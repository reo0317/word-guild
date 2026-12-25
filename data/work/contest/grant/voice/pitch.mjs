// マイクの音の短い切れ端（Float32Array）から、声の高さ（Hz）を読む。YIN 法。通信もライブラリーも使わない。
// 返り値：{hz, sure}。声がない・はっきりしないときは hz が 0。sure は 0〜1（1 に近いほど確か）。
export function readPitch(x, rate, {min = 70, max = 1000, threshold = 0.15, quiet = 0.004} = {}) {
  let power = 0;
  for (const v of x) power += v * v;
  if (Math.sqrt(power / x.length) < quiet) return {hz: 0, sure: 0};
  const longest = Math.min(Math.floor(rate / min), x.length >> 1), shortest = Math.max(2, Math.floor(rate / max));
  const size = x.length - longest, diff = new Float32Array(longest + 1);
  let sum = 0;
  for (let lag = 1; lag <= longest; lag++) {
    let d = 0;
    for (let i = 0; i < size; i++) { const e = x[i] - x[i + lag]; d += e * e; }
    sum += d;
    diff[lag] = sum ? d * lag / sum : 1; // ならした差：小さいほど、その間隔でくり返している
  }
  diff[0] = 1;
  let lowest = 1, best = 0;
  for (let lag = shortest; lag < longest; lag++) lowest = Math.min(lowest, diff[lag]);
  const limit = Math.min(threshold, lowest + 0.05); // 手前の浅いくぼみ（倍音）を、本当の高さと取り違えない
  for (let lag = shortest; lag < longest; lag++) {
    if (diff[lag] < limit) {
      while (lag + 1 < longest && diff[lag + 1] < diff[lag]) lag++;
      best = lag;
      break;
    }
  }
  if (!best) return {hz: 0, sure: 0};
  const a = diff[best - 1], b = diff[best], c = diff[best + 1], bend = a - 2 * b + c;
  return {hz: rate / (best + (bend ? (a - c) / (2 * bend) : 0)), sure: 1 - b};
}
// 2つの高さの差。100 で半音ひとつぶん。
export const cents = (hz, target) => 1200 * Math.log2(hz / target);
