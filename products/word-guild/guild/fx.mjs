// 戦いの演出。紙吹雪・インク・光の粒・飛ぶ文字を、画面に重ねた1枚の Canvas に描く。
// 遊びの規則や時間には関わらない。動きを減らす設定では何も描かず、合図（onHit）だけをすぐ返す。

const INK = '#1f2a44', SEAL = '#c8462f', PAPER = '#f7efdc', LAMP = '#f2b84b';
const MAX = 220;            // 同時に描く粒の上限
export const SLAM_MS = 260; // 白紙が盤面に当たるまで
const LEAVES = 32;          // 白紙卿が手もとに集める紙の数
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
  let charge = null;        // 白紙卿が手もとに集めている紙
  let sheet = null;         // 盤面へ叩きつける、大きな白紙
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

  // 白紙卿のため：area（左上と大きさ）のあちこちから紙がはがれ、point で輪になって回り、まん中で1枚の白紙に育つ。
  // k は集まりぐあい（0→1）、point.s は絵の大きさに合わせた縮尺。毎コマ呼ぶ。
  function gather(point, k, area) {
    if (!point || !area || !ctx || reduced()) return;
    if (!charge) charge = {turn: 0, leaves: Array.from({length: LEAVES}, (_, i) => ({
      born: i / LEAVES * .7, base: rand() * TAU, x: area.x + rand() * area.w, y: area.y + (.12 + rand() * .62) * area.h,
      orbit: 30 + rand() * 30, size: 11 + rand() * 9, tilt: rand() * TAU, color: pick(PALETTE.paper)}))};
    charge.x = point.x; charge.y = point.y; charge.s = point.s ?? 1; charge.k = Math.max(0, Math.min(1, k));
    wake();
  }

  function leafAt(leaf) {
    const t = Math.min(1, (charge.k - leaf.born) / .3);
    if (t <= 0) return null;
    const e = t * t * (3 - 2 * t), angle = leaf.base + charge.turn, r = leaf.orbit * charge.s * (1.15 - .3 * charge.k);
    const ox = Math.cos(angle) * r, oy = Math.sin(angle) * r * .46, lift = Math.sin(Math.PI * e) * 34 * charge.s, size = leaf.size * (.4 + .6 * charge.s);
    return {x: lerp(leaf.x, charge.x + ox, e), y: lerp(leaf.y, charge.y + oy + ox * .18, e) + lift,
      size, rot: angle * 1.3, front: Math.sin(angle) > 0, alpha: Math.min(1, t * 4)};
  }

  // ためを破られた：集めた紙が、その場に散る。
  function release() {
    if (!charge) return;
    for (const leaf of charge.leaves) {
      const at = leafAt(leaf);
      if (at) add('paper', at.x, at.y, (rand() - .5) * 460, -30 - rand() * 210, .7 + rand() * .5, at.size, leaf.color, 560, 1.5);
    }
    charge = null;
    wake();
  }

  // 白紙を board（左上と大きさ）へ叩きつける。盤面いっぱいに広がって当たり、砕ける。当たるまでの時間を返す。
  function slam(point, board) {
    if (!point || !board || !ctx || reduced()) { charge = null; return 0; }
    for (const leaf of charge?.leaves ?? []) {  // 集めた紙も、白紙のあとを追って飛ぶ
      const at = leafAt(leaf), time = .3 + rand() * .3;
      if (at) add('paper', at.x, at.y, (board.x + rand() * board.w - at.x) / time, (board.y + rand() * board.h - at.y) / time, time + .15, leaf.size * 1.5, leaf.color, 40, .3);
    }
    sheet = {from: point, turn: charge?.turn ?? 0, board, start: now(), broken: false};
    rings.push({x: point.x, y: point.y, r: 84 * (point.s ?? 1), life: .34, max: .34, color: '#fffaf0'});
    charge = null;
    wake();
    return SLAM_MS;
  }

  function drawSheet(time) {
    const {from, board} = sheet, t = time - sheet.start, k = Math.min(1, t / SLAM_MS), e = k * k * k;
    const fade = Math.max(0, 1 - Math.max(0, t - SLAM_MS - 60) / 200);
    if (k === 1 && !sheet.broken) {
      sheet.broken = true;
      for (let i = 0; i < 44; i++) {
        const u = rand(), v = rand();
        add('paper', board.x + u * board.w, board.y + v * board.h, (u - .5) * 760, (v - .62) * 620, .5 + rand() * .55, 14 + rand() * 16, pick(PALETTE.paper), 520, 1.6);
      }
      rings.push({x: board.x + board.w / 2, y: board.y + board.h / 2, r: board.w * .62, life: .3, max: .3, color: '#fffaf0'});
    }
    if (!fade) { sheet = null; return; }
    const s = from.s ?? 1, w = lerp(34 * s, board.w, e), h = lerp(44 * s, board.h, e);
    ctx.setTransform(dpr, 0, 0, dpr, lerp(from.x, board.x + board.w / 2, k * k) * dpr, lerp(from.y, board.y + board.h / 2, k * k) * dpr);
    ctx.rotate((1 - k) * -2.6);
    ctx.globalAlpha = fade * .96;
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = '#1f2a4422';          // 何も書かれていない便せんの罫線
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 1; i < 7; i++) { ctx.moveTo(-w * .42, -h / 2 + h * i / 7); ctx.lineTo(w * .42, -h / 2 + h * i / 7); }
    ctx.stroke();
  }

  function drawPaper(x, y, size, rot, flip, color, alpha) {
    const h = size * .72 * Math.max(.12, Math.abs(Math.cos(flip)));
    ctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(-size / 2, -h / 2, size, h);
    ctx.strokeStyle = '#1f2a4455';
    ctx.lineWidth = .8;
    ctx.strokeRect(-size / 2, -h / 2, size, h);
  }

  function drawCharge(dt) {
    charge.turn += dt * (2 + 7 * charge.k * charge.k);
    const leaves = charge.leaves.map(leaf => [leaf, leafAt(leaf)]).filter(([, at]) => at);
    const paint = front => { for (const [leaf, at] of leaves) if (at.front === front) drawPaper(at.x, at.y, at.size, at.rot, leaf.tilt + charge.turn * 1.6, leaf.color, at.alpha); };
    paint(false);
    ctx.setTransform(dpr, 0, 0, dpr, charge.x * dpr, charge.y * dpr);   // まん中の白い光
    const r = (12 + 40 * charge.k) * charge.s * (1 + .06 * Math.sin(charge.turn * 3));
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    glow.addColorStop(0, '#fffdf6');
    glow.addColorStop(.35, '#fff6dccc');
    glow.addColorStop(1, '#fff6dc00');
    ctx.globalAlpha = .25 + .7 * charge.k;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    const grown = Math.max(0, (charge.k - .25) / .75);                    // 育っていく1枚の白紙
    if (grown) drawPaper(charge.x, charge.y, (14 + 40 * grown) * charge.s, Math.sin(charge.turn * .7) * .5, Math.sin(charge.turn * .9) * .7, '#fffdf6', Math.min(1, grown * 3));
    paint(true);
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

  // 紙を1枚、手もとからマスへ飛ばす（門の前の白紙卿）。貼りついたら onHit。
  function toss(from, to, onHit = () => {}) {
    if (!from || !to || !ctx || reduced()) { onHit(); return; }
    flights.push({from, to, sheet: Math.min(to.w ?? 40, to.h ?? 40), side: from.x < to.x ? -1 : 1, start: now(), hit: onHit});
    wake();
  }

  function draw(time, dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    if (charge) drawCharge(dt);
    parts = parts.filter(p => stepParticle(p, dt));
    for (const p of parts) {
      const k = p.life / p.max;
      ctx.globalAlpha = Math.min(1, k * 2.2) * (p.kind === 'puff' ? .4 : 1);
      ctx.fillStyle = p.color;
      ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
      if (p.kind === 'paper') {       // ひらひら裏返る紙
        drawPaper(p.x, p.y, p.size, p.rot, p.tilt + p.life * 9, p.color, ctx.globalAlpha);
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
    if (sheet) drawSheet(time);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    const landed = [];
    flights = flights.filter(f => {
      const k = (time - f.start) / FLIGHT_MS;
      if (k >= 1) { landed.push(f); return false; }
      if (k < 0) return true;
      if (f.sheet) {
        const at = flightPoint(f.from, f.to, k, f.side);
        drawPaper(at.x, at.y, lerp(f.sheet * .5, f.sheet * 1.1, k), f.side * (1 - k) * 5, (1 - k) * 8, '#fffdf6', 1);
        return true;
      }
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
      if (parts.length || rings.length || flights.length || charge || sheet) raf = frame(tick);
      else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    };
    raf = frame(tick);
  }

  function clear() {
    if (raf) cancel(raf);
    raf = 0;
    parts = []; flights = []; rings = []; charge = null; sheet = null;
    if (ctx) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }

  return {attach, measure, center, burst, storm, shower, gather, release, slam, throwLetters, toss, clear, get charging() { return Boolean(charge); }, get busy() { return Boolean(raf); }, get count() { return parts.length; }};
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
