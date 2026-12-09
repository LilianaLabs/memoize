// Small synthesized sounds: no audio files, nothing to download.

let ctx = null;
let enabled = true;

export function setSound(on) { enabled = on; }

function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, duration, type = 'sine', volume = 0.12) {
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

export const sound = {
  tap() { if (enabled) tone(880, 0, 0.05, 'sine', 0.04); },
  correct() { if (enabled) { tone(659, 0, 0.12); tone(988, 0.09, 0.22); } },
  wrong() { if (enabled) { tone(220, 0, 0.16, 'triangle', 0.1); tone(185, 0.12, 0.24, 'triangle', 0.08); } },
  complete() { if (enabled) [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.3, 'sine', 0.1)); },
};
