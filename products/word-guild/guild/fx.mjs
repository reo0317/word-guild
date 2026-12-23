// 戦いの演出。紙吹雪・インク・光の粒・飛ぶ文字を、画面に重ねた1枚の Canvas に描く。
// 遊びの規則や時間には関わらない。動きを減らす設定では何も描かず、合図（onHit）だけをすぐ返す。

const INK = '#1f2a44', SEAL = '#c8462f', PAPER = '#f7efdc', LAMP = '#f2b84b';
const MAX = 220;            // 同時に描く粒の上限
const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;

export const PALETTE = {
  paper: ['#fffaf0', PAPER, '#e9dcc0', '#d9e2e6'],
  ink: [INK, '#2c3a5e', '#46557a'],
  seal: [SEAL, '#e0684f', '#9f3322'],
  gold: ['#fff2bd', LAMP, '#f9d782'],
};

// 粒の動き。k は残りの割合（1→0）。消えたら false。
export function stepParticle(p, dt) {
  p.life -= dt;
  if (p.life <= 0) return false;
  p.vx *= 1 - Math.min(1, p.drag * dt);
  p.vy = p.vy * (1 - Math.min(1, p.drag * dt)) + p.grav * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.rot += p.spin * dt;
  return true;
}

// 盤面から魔物へ飛ぶ文字の、時刻ごとの位置。弓なりに飛び、終わりほど速い。
export function flightPoint(from, to, k, side = 1) {
  const e = k * k * (1.6 - .6 * k);
  const mx = (from.x + to.x) / 2 + side * Math.abs(from.y - to.y) * .22, my = Math.min(from.y, to.y) + Math.abs(from.y - to.y) * .35;
  return {x: lerp(lerp(from.x, mx, e), lerp(mx, to.x, e), e), y: lerp(lerp(from.y, my, e), lerp(my, to.y, e), e)};
}

export const FLIGHT_MS = 300;
// 文字が順に出る間かく。長い語でも、待たせすぎない。
export const letterGap = count => count > 1 ? Math.min(28, 170 / (count - 1)) : 0;
export const hitAfter = count => FLIGHT_MS + letterGap(count) * (count - 1);

export function createFx({reduced = () => false, rand = Math.random, document: doc = globalThis.document,
  now = () => performance.now(), frame = cb => requestAnimationFrame(cb), cancel = id => cancelAnimationFrame(id)} = {}) {
  let canvas = null, ctx = null, W = 0, H = 0, dpr = 1;
  let parts = [], flights = [], rings = [];
  let raf = 0, last = 0, host = null;
  const pick = list => list[Math.floor(rand() * list.length)];

  // 画面を組み直すたびに呼ぶ。粒は次の画面へ持ちこす。
  function attach(element) {
    host = element;
    if (!canvas) {
      canvas = doc.createElement('canvas');
      canvas.className = 'gq-fx';
      canvas.setAttribute('aria-hidden', 'true');
      ctx = canvas.getContext?.('2d') ?? null;
    }
    element.append(canvas);
    measure();
  }

  function measure() {
    if (!host || !canvas) return;
    const box = {width: host.clientWidth, height: host.clientHeight};
    const scale = Math.min(2, globalThis.devicePixelRatio || 1);
    if (box.width === W && box.height === H && scale === dpr) return;
    W = box.width; H = box.height; dpr = scale;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }

  // 画面の要素の中心。Canvas の座標で返す。
  function center(element, dx = .5, dy = .5) {
    if (!element || !host) return null;
    const a = element.getBoundingClientRect(), b = host.getBoundingClientRect();
    return a.width ? {x: a.left - b.left - host.clientLeft + a.width * dx, y: a.top - b.top - host.clientTop + a.height * dy, w: a.width, h: a.height} : null;
  }

  function add(kind, x, y, vx, vy, life, size, color, grav = 0, drag = 0) {
    if (parts.length >= MAX) return;
    parts.push({kind, x, y, vx, vy, life, max: life, size, color, grav, drag,
      rot: rand() * TAU, spin: (rand() - .5) * 14, tilt: rand() * TAU});
  }

  // 破裂。paper・ink・seal・gold はそれぞれの粒の数。up は上向きの強さ。
  function burst(point, {paper = 0, ink = 0, seal = 0, gold = 0, puff = 0, ring = 0, power = 1, up = 60, color = SEAL} = {}) {
    if (!point || !ctx || reduced()) return;
    const {x, y} = point;
    const spray = (count, kind, colors, speed, life, size, grav, drag) => {
      for (let i = 0; i < count; i++) {
        const a = rand() * TAU, v = speed * power * (.35 + rand() * .65);
        add(kind, x, y, Math.cos(a) * v, Math.sin(a) * v - up * power, life * (.6 + rand() * .5), size * (.6 + rand() * .7), pick(colors), grav, drag);
      }
    };
    spray(puff, 'puff', ['#e9eef0', '#d7e2e7', '#fffaf0'], 150, .34, 15, -20, 5);
    spray(ink, 'ink', PALETTE.ink, 330, .5, 4.8, 640, 1.8);
    spray(seal, 'ink', PALETTE.seal, 320, .5, 4.2, 600, 1.8);
    spray(paper, 'paper', PALETTE.paper, 470, .95, 11, 420, 3.6);
    spray(gold, 'gold', PALETTE.gold, 330, .8, 8, 60, 3.4);
    if (ring) rings.push({x, y, r: ring, life: .38, max: .38, color});
    wake();
  }

  // 端から端へ吹きぬける紙（白紙卿の攻撃と、幕切れ）。
  function storm(point, {count = 40, colors = PALETTE.paper, down = 320, spread = 1} = {}) {
    if (!point || !ctx || reduced()) return;
    for (let i = 0; i < count; i++) {
      const a = (rand() - .5) * spread;
      add('paper', point.x + (rand() - .5) * 90, point.y + (rand() - .5) * 60, a * 620, down * (.35 + rand()), .8 + rand() * .7, 11 + rand() * 13, pick(colors), 160, .8);
    }
    wake();
  }

  // 上から降る紙吹雪（配達完了）。
  function shower({count = 46, colors = [...PALETTE.paper, ...PALETTE.gold, SEAL, '#5b86a8']} = {}) {
    if (!ctx || reduced()) return;
    for (let i = 0; i < count; i++) {
      add('paper', rand() * W, -12 - rand() * 90, (rand() - .5) * 60, 90 + rand() * 120, 1.7 + rand() * 1.1, 8 + rand() * 6, pick(colors), 70, .5);
    }
    wake();
  }

  // なぞった文字が、盤面のマスから的へ順に飛ぶ。最後の1字が当たったら onHit。
  function throwLetters(letters, to, {gold = false, onEach = () => {}, onHit = () => {}} = {}) {
    if (!letters.length || !to || !ctx || reduced()) { onHit(); return; }
    const gap = letterGap(letters.length), start = now();
    letters.forEach(({x, y, letter}, i) => flights.push({from: {x, y}, to: {x: to.x, y: to.y}, letter, gold, side: x < to.x ? -1 : 1,
      start: start + gap * i, hit: () => { onEach(i); if (i === letters.length - 1) onHit(); }}));
    wake();
  }

  function draw(time, dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    parts = parts.filter(p => stepParticle(p, dt));
    for (const p of parts) {
      const k = p.life / p.max;
      ctx.globalAlpha = Math.min(1, k * 2.2) * (p.kind === 'puff' ? .4 : 1);
      ctx.fillStyle = p.color;
      ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
      if (p.kind === 'paper') {       // ひらひら裏返る紙
        ctx.rotate(p.rot);
        const flat = Math.cos(p.tilt + p.life * 9), h = p.size * .72 * Math.max(.12, Math.abs(flat));
        ctx.fillRect(-p.size / 2, -h / 2, p.size, h);
        ctx.strokeStyle = '#1f2a4455';
        ctx.lineWidth = .8;
        ctx.strokeRect(-p.size / 2, -h / 2, p.size, h);
      } else if (p.kind === 'gold') { // 四つに尖った光
        const s = p.size * (.35 + .65 * k);
        ctx.rotate(p.rot * .15);
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * TAU, r = i % 2 ? s * .28 : s;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.kind === 'puff' ? p.size * (1.7 - .7 * k) : p.size * (.3 + .7 * k), 0, TAU);
        ctx.fill();
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rings = rings.filter(r => (r.life -= dt) > 0);
    for (const r of rings) {
      const k = 1 - r.life / r.max, e = 1 - (1 - k) ** 3;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 7 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r * (.35 + .75 * e), 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const landed = [];
    flights = flights.filter(f => {
      const k = (time - f.start) / FLIGHT_MS;
      if (k >= 1) { landed.push(f); return false; }
      if (k < 0) return true;
      for (let tail = 3; tail >= 0; tail--) {     // 後ろに3つ、薄い影を引く
        const kt = k - tail * .055;
        if (kt < 0) continue;
        const at = flightPoint(f.from, f.to, kt, f.side), s = lerp(1.15, .72, kt) * (1 - tail * .13);
        ctx.setTransform(dpr * s, 0, 0, dpr * s, at.x * dpr, at.y * dpr);
        ctx.rotate(f.side * -.5 * kt);
        ctx.globalAlpha = tail ? .22 : 1;
        ctx.fillStyle = f.gold ? '#fff2bd' : LAMP;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-15, -15, 30, 30, 7); else ctx.rect(-15, -15, 30, 30);
        ctx.fill();
        if (tail) continue;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '800 19px Arial,system-ui,sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.letter, 0, 1);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      return true;
    });
    landed.forEach(f => f.hit());
  }

  function wake() {
    if (raf || !ctx) return;
    last = now();
    const tick = () => {
      const time = now(), dt = Math.min(.05, (time - last) / 1000);
      last = time;
      raf = 0;
      draw(time, dt);
      if (parts.length || rings.length || flights.length) raf = frame(tick);
      else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    };
    raf = frame(tick);
  }

  function clear() {
    if (raf) cancel(raf);
    raf = 0;
    parts = []; flights = []; rings = [];
    if (ctx) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }

  return {attach, measure, center, burst, storm, shower, throwLetters, clear, get busy() { return Boolean(raf); }, get count() { return parts.length; }};
}

// 霧の幕。左右から霧が寄って画面を隠し、隠れているあいだに画面をかえ、霧が分かれて晴れる。
const VEIL_IN = 190, VEIL_OUT = 460;
export function fogCurtain(view, change, {reduced = false} = {}) {
  if (reduced || !view.animate) { change(); return; }
  const box = view.getBoundingClientRect();
  const veil = document.createElement('div');
  veil.className = 'gq-veil';
  veil.setAttribute('aria-hidden', 'true');
  veil.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
  veil.innerHTML = '<i class="l"></i><i class="r"></i>';
  document.body.append(veil);
  const [left, right] = veil.children;
  const slide = (el, from, to, ms, easing) => el.animate([{transform: `translateX(${from}%)`}, {transform: `translateX(${to}%)`}], {duration: ms, easing, fill: 'both'});
  slide(left, -100, 0, VEIL_IN, 'ease-out');
  slide(right, 100, 0, VEIL_IN, 'ease-out');
  setTimeout(() => {
    try { change(); } finally {
      // 新しい画面を1度描かせてから、霧を晴らす
      requestAnimationFrame(() => requestAnimationFrame(() => {
        slide(left, 0, -100, VEIL_OUT, 'cubic-bezier(.5,0,.7,.6)');
        slide(right, 0, 100, VEIL_OUT, 'cubic-bezier(.5,0,.7,.6)');
      }));
      setTimeout(() => veil.remove(), VEIL_OUT + 160);
    }
  }, VEIL_IN);
}
