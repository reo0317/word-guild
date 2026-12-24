// 曲ごとの、くり返しの頭と終わり（秒）。頭より前にはイントロがあり、最初の1回だけ鳴る。値は tools/music/out/loops.json。
// 配達（ふだんの戦い）は編曲前の版（tools/music/v1/out/quest.m4a。イントロなし）。依頼者の判断。
const LOOPS = {
  post: [7.16102, 111.41322],
  delivery: [0, 80],
  big: [7.86, 73.14],
  rare: [10.173832, 59.404603],
  boss: [10.02, 76.02],
};
// 効果音の音階（その曲の調の、ぶつからない5音。Hz の並び）。なぞる・当てる・数える音が、曲に合って上がっていく。
const PENTA = {post: [349.23, 392, 440, 523.25, 587.33], delivery: [293.66, 329.63, 369.99, 440, 493.88],
  big: [293.66, 349.23, 392, 440, 523.25], rare: [311.13, 349.23, 392, 466.16, 523.25], boss: [261.63, 311.13, 349.23, 392, 466.16]};
export const SFX = ['stamp', 'attack', 'crumble', 'lamp', 'wrong', 'trace', 'throw', 'hit', 'clear', 'count', 'flee', 'big', 'blank', 'page', 'boom', 'rustle', 'gust'];
export function scaleNote(scene, step) {
  const scale = PENTA[scene] ?? PENTA.post, n = Math.max(0, Math.min(14, Math.floor(step) || 0));
  return scale[n % 5] * 2 ** Math.floor(n / 5);
}
const FADE = 0.6;        // 消えるときの長さ
const FADE_IN = 0.03;    // 入るときは、イントロの最初の一音を欠かさない
const KEEP = 3;          // 音に戻した曲（1曲30〜45MB）を手元に置く数

export function createMusic(options = {}) {
  const AudioContextClass = options.AudioContextClass === undefined
    ? globalThis.AudioContext || globalThis.webkitAudioContext : options.AudioContextClass;
  const fetchAudio = options.fetch === undefined ? globalThis.fetch : options.fetch;
  let ctx, master, musicGain, effectsGain;
  let enabled = true, requested = null, revision = 0, current = null;
  const doc = options.document ?? globalThis.document;
  const win = options.window ?? globalThis.window;
  let unlocked = false;
  const cache = new Map();
  const voices = new Set();

  function initialize() {
    if (ctx) return true;
    if (!AudioContextClass || !fetchAudio) return false;
    try {
      ctx = new AudioContextClass();
      master = ctx.createGain();
      musicGain = ctx.createGain();
      effectsGain = ctx.createGain();
      master.gain.value = enabled ? 1 : 0;
      musicGain.gain.value = 0.55;
      effectsGain.gain.value = 0.8;
      musicGain.connect(master);
      effectsGain.connect(master);
      master.connect(ctx.destination);
      ctx.onstatechange = () => {
        if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
          ++revision;
          halt();
          resume();
        } else if (ctx.state === 'running' && enabled && requested) void play(requested);
      };
      return true;
    } catch { ctx = null; return false; }
  }

  function load(scene) {
    if (cache.has(scene)) {       // 使った順に並べなおす
      const kept = cache.get(scene);
      cache.delete(scene);
      cache.set(scene, kept);
    } else {
      for (const old of cache.keys()) {
        if (cache.size < KEEP) break;
        if (old !== current?.scene) cache.delete(old);
      }
      cache.set(scene, (async () => {
        try {
          const response = await fetchAudio(new URL(`../audio/${scene}.m4a`, import.meta.url));
          if (!response.ok) throw new Error('Audio unavailable');
          const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
          return {buffer, scene};
        } catch {
          if (scene === 'boss') return load('big');
          return scene === 'big' || scene === 'rare' ? load('delivery') : null;
        }
      })());
    }
    return cache.get(scene);
  }

  function halt() {
    for (const voice of voices) {
      try { voice.source.stop(); } catch { /* Already ended. */ }
      voice.source.disconnect();
      voice.gain.disconnect();
    }
    voices.clear();
    current = null;
  }

  function retire(voice, now) {
    if (!voice || voice.retiring) return;
    voice.retiring = true;
    const parameter = voice.gain.gain;
    // Preserve the instantaneous level if a new scene arrives during a fade.
    const level = Math.min(1, Math.max(0, (now - voice.started) / voice.fadeIn));
    parameter.cancelScheduledValues(now);
    parameter.setValueAtTime(level, now);
    parameter.linearRampToValueAtTime(0, now + FADE);
    voice.source.stop(now + FADE);
  }

  async function play(scene) {
    if (!Object.hasOwn(LOOPS, scene)) return;
    const same = requested === scene;
    requested = scene;
    if (!enabled || !ctx) return;
    const ticket = ++revision;
    if (same && current?.requested === scene) return;
    try {
      const loaded = await load(scene);
      if (!loaded || ticket !== revision || !enabled || (ctx.state && ctx.state !== 'running')) return;
      if (current?.scene === loaded.scene && !current.retiring) {
        current.requested = scene;
        return;
      }
      const now = ctx.currentTime;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = loaded.buffer;
      source.loop = true;
      [source.loopStart, source.loopEnd] = LOOPS[loaded.scene];
      const fadeIn = source.loopStart > 0 ? FADE_IN : FADE;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + fadeIn);
      source.connect(gain);
      gain.connect(musicGain);
      const voice = {source, gain, scene: loaded.scene, requested: scene, started: now, fadeIn};
      source.onended = () => {
        voices.delete(voice);
        if (current === voice) current = null;
        source.disconnect();
        gain.disconnect();
      };
      source.start(now);
      retire(current, now);
      voices.add(voice);
      current = voice;
    } catch { /* Audio must never interrupt play. */ }
  }

  function stop() { ++revision; halt(); }
  function setEnabled(on) {
    enabled = Boolean(on);
    if (master) master.gain.value = enabled ? 1 : 0;
    if (!enabled) stop();
    else { if (ctx) resume(); if (requested) void play(requested); }
  }
  function resume() {
    if (!enabled || !initialize()) return;
    // Call resume and start the silent buffer in the gesture's synchronous stack.
    try {
      const resumed = ctx.resume();
      if (!unlocked) {
        const source = ctx.createBufferSource();
        source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        source.connect(master);
        source.onended = () => source.disconnect();
        source.start(0);
        unlocked = true;
      }
      const ticket = revision;
      Promise.resolve(resumed).then(() => {
        if (ticket === revision && enabled && requested && (!ctx.state || ctx.state === 'running')) void play(requested);
      }).catch(() => {});
    } catch { /* Retry on the next gesture if Safari refuses. */ }
  }

  for (const event of ['pointerdown', 'touchend']) doc?.addEventListener(event, resume, {capture: true});
  const recover = () => {
    if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) resume();
  };
  doc?.addEventListener('visibilitychange', () => { if (!doc.hidden) recover(); });
  for (const event of ['pageshow', 'focus']) win?.addEventListener(event, recover);

  // step は音の高さの段（何文字目・何体目など）。
  function sfx(name, step = 0) {
    if (!enabled || !ctx || !SFX.includes(name)) return;
    try {
      const now = ctx.currentTime;
      function envelope(node, start, duration, volume) {
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        node.connect(gain);
        gain.connect(effectsGain);
        node.onended = () => { node.disconnect(); gain.disconnect(); };
        node.start(start);
        node.stop(start + duration);
      }
      function tone(frequency, end, start, duration, volume, type = 'sine') {
        const oscillator = ctx.createOscillator();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, start);
        oscillator.frequency.exponentialRampToValueAtTime(end, start + duration);
        envelope(oscillator, start, duration, volume);
      }
      const note = n => scaleNote(requested, n);
      // 弾いた音：基音と、細い倍音。
      function pluck(frequency, start, duration, volume) {
        tone(frequency, frequency, start, duration, volume, 'triangle');
        tone(frequency * 3, frequency * 3, start, duration * 0.4, volume * 0.22);
      }
      // 紙や風の音：ざらつきの高さを from から to へ動かす。
      function swish(duration, volume, from, to, start = now) {
        const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / data.length);
        const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
        source.buffer = buffer;
        filter.type = 'bandpass';
        filter.Q.value = 0.9;
        filter.frequency.setValueAtTime(from, start);
        filter.frequency.exponentialRampToValueAtTime(to, start + duration);
        gain.gain.value = volume;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(effectsGain);
        source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
        source.start(start);
      }
      function noise(duration, volume) {
        const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        envelope(source, now, duration, volume);
      }
      if (name === 'stamp') { tone(160, 65, now, 0.13, 0.6); noise(0.065, 0.12); }
      if (name === 'attack') tone(180, 45, now, 0.24, 0.4, 'triangle');
      if (name === 'crumble') noise(0.28, 0.3);
      if (name === 'lamp') [523.25, 659.25, 783.99].forEach((hz, i) => tone(hz, hz, now + i * 0.075, 0.24, 0.18));
      if (name === 'wrong') tone(110, 85, now, 0.12, 0.16);
      if (name === 'trace') pluck(note(step + 5), now, 0.14, 0.2);
      if (name === 'throw') swish(0.3, 0.5, 700, 2600);
      if (name === 'hit') {
        tone(190, 48, now, 0.17, 0.6);
        noise(0.08, 0.16);
        [0, 2, 4].forEach((up, i) => pluck(note(step + 5 + up), now + 0.03 + i * 0.055, 0.32, 0.17));
      }
      if (name === 'clear') [0, 2, 3, 5, 7].forEach((up, i) => pluck(note(5 + up), now + i * 0.07, 0.5, 0.17));
      if (name === 'count') pluck(note(step + 5), now, 0.16, 0.2);
      if (name === 'flee') { tone(520, 190, now, 0.3, 0.12, 'triangle'); swish(0.3, 0.3, 1800, 500); }
      if (name === 'big') { tone(98, 36, now + 0.3, 0.6, 0.6); swish(0.34, 0.7, 260, 1500); }
      if (name === 'blank') swish(0.22, 0.32, 3200, 900);
      if (name === 'page') swish(0.42, 0.4, 500, 1600);
      if (name === 'rustle') swish(0.3, 0.12 + 0.07 * step, 700 + 260 * step, 1500 + 520 * step); // 紙が集まる
      if (name === 'gust') { swish(0.6, 0.8, 2600, 420); tone(130, 40, now + 0.1, 0.3, 0.3); }        // 紙を叩きつける
      if (name === 'boom') { tone(120, 32, now, 0.9, 0.5); swish(1.1, 0.8, 1400, 240); }
    } catch { /* Unsupported audio features are optional. */ }
  }
  return {play, stop, setEnabled, resume, sfx};
}
