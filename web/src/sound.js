// Звук мини-аппа целиком синтезирован WebAudio — без файлов и чужих записей.
// Музыка: своя спокойная колыбельная — музыкальная шкатулка поверх тёплых аккордов, мягкий бас,
// во второй половине петли бубенцы. Всё через общее «комнатное» эхо.
// Звуки интерфейса сделаны из тех же инструментов, поэтому звучат в тон музыке.
// Браузеры не дают играть звук до первого касания: контекст создаётся на первом жесте.

const KEY = 'santa:sound';
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

let ctx = null, master, musicBus, sfxBus, reverb, enabled = true, started = false, timer = null;
try { enabled = localStorage.getItem(KEY) !== 'off'; } catch {}

// Импульс комнаты: затухающий шум, слегка тёплый
function roomImpulse(seconds = 2.6) {
  const rate = ctx.sampleRate, len = rate * seconds, buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
  }
  return buf;
}

function init() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = enabled ? 1 : 0;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 3;
  master.connect(comp).connect(ctx.destination);
  reverb = ctx.createConvolver();
  reverb.buffer = roomImpulse();
  const wet = ctx.createGain();
  wet.gain.value = 0.32;
  reverb.connect(wet).connect(master);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0.34;
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.55;
  for (const bus of [musicBus, sfxBus]) { bus.connect(master); bus.connect(reverb); }
  return true;
}

// ───── Инструменты ─────

// Шкатулка: основной тон и пара обертонов, мгновенная атака, долгий звонкий спад
function box(note, at, { vol = 0.18, decay = 1.6, bus = musicBus } = {}) {
  const f = midi(note), out = ctx.createGain();
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(vol, at + 0.004);
  out.gain.exponentialRampToValueAtTime(0.0008, at + decay);
  out.connect(bus);
  [[1, 1], [2.0, 0.28], [3.01, 0.12], [4.2, 0.05]].forEach(([mul, g]) => {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f * mul;
    og.gain.value = g;
    o.connect(og).connect(out);
    o.start(at);
    o.stop(at + decay + 0.05);
  });
}

// Тёплый пэд: мягкие треугольные волны, слегка расстроенные, через фильтр
function pad(notes, at, dur, vol = 0.05) {
  const out = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1100;
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(vol, at + 1.1);
  out.gain.setValueAtTime(vol, at + dur - 0.4);
  out.gain.linearRampToValueAtTime(0, at + dur + 1.2);
  lp.connect(out).connect(musicBus);
  for (const n of notes) for (const det of [-6, 6]) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midi(n);
    o.detune.value = det;
    o.connect(lp);
    o.start(at);
    o.stop(at + dur + 1.3);
  }
}

function bass(note, at, dur, vol = 0.12) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine';
  o.frequency.value = midi(note);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.04);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  o.connect(g).connect(musicBus);
  o.start(at);
  o.stop(at + dur + 0.05);
}

// Бубенцы: короткий яркий шум через высокочастотный фильтр, несколько бубенчиков вразнобой
let noiseBuf;
function noise() {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  return s;
}
function bells(at, vol = 0.05, bus = musicBus) {
  for (let i = 0; i < 4; i++) {
    const t = at + i * 0.018 + Math.random() * 0.01;
    const s = noise(), hp = ctx.createBiquadFilter(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    bp.type = 'bandpass';
    bp.frequency.value = 9000 + Math.random() * 3000;
    bp.Q.value = 6;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
    s.connect(hp).connect(bp).connect(g).connect(bus);
    s.start(t);
    s.stop(t + 0.14);
  }
}

// ───── Музыка ─────
// 8 тактов, 76 ударов в минуту. Аккорды: Cmaj9 – Am9 – Fmaj9 – Gsus – Em7 – Am9 – Dm9 – G7
const BPM = 76, BEAT = 60 / BPM, BAR = BEAT * 4, STEP = BEAT / 2;
const CHORDS = [
  [48, [52, 55, 59, 62]], [45, [48, 52, 55, 59]], [41, [57, 60, 64, 67]], [43, [55, 60, 62, 65]],
  [40, [55, 59, 62, 64]], [45, [55, 59, 60, 64]], [38, [53, 57, 60, 64]], [43, [53, 55, 59, 62]],
];
// Мелодия шкатулки: [восьмая доля в такте, нота]
const MELODY = [
  [[0, 76], [2, 79], [3, 81], [4, 79], [6, 76]],
  [[0, 72], [2, 76], [4, 79], [5, 76], [6, 74]],
  [[0, 72], [2, 69], [4, 72], [6, 76]],
  [[0, 74], [3, 79], [4, 77], [6, 74]],
  [[0, 71], [2, 74], [4, 79], [6, 76]],
  [[0, 72], [2, 76], [3, 79], [4, 84], [6, 83]],
  [[0, 81], [2, 77], [4, 74], [6, 77]],
  [[0, 79], [4, 74], [6, 71]],
];

let barIndex = 0, nextBarAt = 0;
function scheduleBar(i, at) {
  const bar = i % 8, round = Math.floor(i / 8) % 2;
  const [root, chord] = CHORDS[bar];
  pad(chord, at, BAR);
  bass(root, at, BEAT * 1.8);
  bass(root + 7, at + BEAT * 2, BEAT * 1.6, 0.08);
  for (const [step, n] of MELODY[bar]) box(n, at + step * STEP, { vol: 0.16 });
  // Во втором круге — мерцание аккорда октавой выше и бубенцы на слабые доли
  if (round === 1) {
    chord.forEach((n, k) => box(n + 24, at + (1 + k * 2) * STEP, { vol: 0.045, decay: 1.1 }));
    for (let b = 1; b < 4; b += 2) bells(at + b * BEAT, 0.035);
  }
}

function tick() {
  if (!ctx) return;
  while (nextBarAt < ctx.currentTime + 1.2) {
    scheduleBar(barIndex++, nextBarAt);
    nextBarAt += BAR;
  }
}

function startMusic() {
  if (started || !ctx) return;
  started = true;
  nextBarAt = ctx.currentTime + 0.3;
  tick();
  timer = setInterval(tick, 250);
}

// ───── Звуки интерфейса ─────
const PENTA = [84, 86, 88, 91, 93];
let lastTap = 0;
const SFX = {
  tap() {
    const now = ctx.currentTime;
    if (now - lastTap < 0.05) return;
    lastTap = now;
    box(PENTA[Math.floor(Math.random() * PENTA.length)], now, { vol: 0.09, decay: 0.7, bus: sfxBus });
  },
  open() { [79, 84, 88].forEach((n, i) => box(n, ctx.currentTime + i * 0.06, { vol: 0.09, decay: 0.9, bus: sfxBus })); },
  back() { [86, 79].forEach((n, i) => box(n, ctx.currentTime + i * 0.07, { vol: 0.08, decay: 0.7, bus: sfxBus })); },
  pick() {
    const t = ctx.currentTime;
    [84, 88, 91].forEach((n) => box(n, t, { vol: 0.08, decay: 1.2, bus: sfxBus }));
    bells(t + 0.02, 0.06, sfxBus);
  },
  success() {
    const t = ctx.currentTime;
    [72, 76, 79, 84, 88].forEach((n, i) => box(n, t + i * 0.07, { vol: 0.1, decay: 1.3, bus: sfxBus }));
    bells(t + 0.3, 0.05, sfxBus);
  },
  error() {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'triangle';
    o.frequency.setValueAtTime(midi(50), t);
    o.frequency.exponentialRampToValueAtTime(midi(45), t + 0.25);
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(lp).connect(g).connect(sfxBus);
    o.start(t);
    o.stop(t + 0.4);
  },
  send() {
    // Шорох конверта и звоночек
    const t = ctx.currentTime, s = noise(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(800, t);
    bp.frequency.exponentialRampToValueAtTime(4000, t + 0.35);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    s.connect(bp).connect(g).connect(sfxBus);
    s.start(t);
    s.stop(t + 0.45);
    box(91, t + 0.32, { vol: 0.1, decay: 1.4, bus: sfxBus });
  },
  unwrap() {
    // Коробку трясут (шорох учащается), потом крышка слетает с волшебным переливом
    const t = ctx.currentTime;
    for (let i = 0; i < 9; i++) bells(t + 0.8 * (1 - (1 - i / 9) ** 1.5), 0.04 + i * 0.004, sfxBus);
    [72, 76, 79, 83, 86, 88, 91, 95, 96].forEach((n, i) => box(n, t + 0.85 + i * 0.045, { vol: 0.08, decay: 1.6, bus: sfxBus }));
  },
};

export function sfx(name) {
  if (!enabled || !ctx || ctx.state !== 'running') return;
  try { SFX[name]?.(); } catch {}
}

// Первый жест пользователя будит звук и запускает музыку
function wake() {
  if (!init()) return;
  if (ctx.state === 'suspended') ctx.resume();
  if (enabled) startMusic();
}
addEventListener('pointerdown', wake, { capture: true, passive: true });

// Мини-апп свёрнут — тишина, вернулся — продолжаем
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend();
  else if (enabled) ctx.resume();
});

export const sound = {
  get on() { return enabled; },
  toggle() {
    enabled = !enabled;
    try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch {}
    if (!init()) return enabled;
    master.gain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, 0.15);
    if (enabled) { ctx.resume(); startMusic(); }
    return enabled;
  },
};
