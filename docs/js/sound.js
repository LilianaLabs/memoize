// Real interface sounds ("Interface Sounds" by Kenney, CC0), played through Web Audio for no delay.
// If a file is missing or audio is blocked, a tiny synthesized tone plays instead.

const NAMES = ['tap', 'select', 'correct', 'wrong', 'hint', 'complete', 'levelup'];
let ctx = null;
let enabled = true;
const buffers = {};
let loading = null;

export function setSound(on) { enabled = on; }

function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function loadAll() {
  if (loading) return loading;
  const a = audio();
  loading = Promise.all(NAMES.map(name => fetch(`sounds/${name}.mp3`)
    .then(r => r.arrayBuffer())
    .then(data => new Promise((ok, fail) => a.decodeAudioData(data, ok, fail)))
    .then(buf => { buffers[name] = buf; })
    .catch(() => { /* fall back to a synthesized tone */ })));
  return loading;
}

function tone(freq, start, duration, type = 'sine', volume = 0.1) {
  const a = audio();
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = a.currentTime + start;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

const FALLBACK = {
  tap: () => tone(880, 0, 0.05, 'sine', 0.04),
  select: () => tone(740, 0, 0.06, 'sine', 0.05),
  correct: () => { tone(659, 0, 0.12); tone(988, 0.09, 0.22); },
  wrong: () => tone(196, 0, 0.22, 'triangle', 0.09),
  hint: () => tone(1175, 0, 0.12, 'sine', 0.05),
  complete: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.3)),
  levelup: () => [659, 880, 1175].forEach((f, i) => tone(f, i * 0.08, 0.3)),
};

function play(name, volume = 1) {
  if (!enabled) return;
  try {
    const a = audio();
    loadAll();
    const buf = buffers[name];
    if (!buf) { FALLBACK[name](); return; }
    const src = a.createBufferSource();
    const gain = a.createGain();
    gain.gain.value = volume;
    src.buffer = buf;
    src.connect(gain).connect(a.destination);
    src.start();
  } catch (e) { /* audio not available */ }
}

// Browsers only allow sound after the first tap, so we start loading then.
window.addEventListener('pointerdown', () => { try { loadAll(); } catch (e) { /* ignore */ } }, { once: true });

export const sound = {
  tap: () => play('tap', 0.7),
  select: () => play('select'),
  correct: () => play('correct'),
  wrong: () => play('wrong'),
  hint: () => play('hint'),
  complete: () => play('complete'),
  levelup: () => play('levelup'),
};
