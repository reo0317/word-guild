// 曲ごとの、くり返しの頭と終わり（秒）。頭より前にはイントロがあり、最初の1回だけ鳴る。値は tools/music/out/loops.json。
// 配達（ふだんの戦い）は編曲前の版（tools/music/v1/out/quest.m4a。イントロなし）。依頼者の判断。
const LOOPS = {
  post: [7.16102, 111.41322],
  delivery: [0, 80],
  big: [7.86, 73.14],
  rare: [10.173832, 59.404603],
  boss: [10.02, 76.02],
};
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

  function sfx(name) {
    if (!enabled || !ctx || !['stamp', 'attack', 'crumble', 'lamp', 'wrong'].includes(name)) return;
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
    } catch { /* Unsupported audio features are optional. */ }
  }
  return {play, stop, setEnabled, resume, sfx};
}
