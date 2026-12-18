// Tidebound Lanterns — tiny synthesized soundscape (WebAudio, no assets).
// A soft tide pad under plucked lantern chimes; every effect is an oscillator.

let ctx = null;
let master = null;
let muted = false;
let padNodes = null;

export function isMuted() { return muted; }

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.25, gain = 0.18, slideTo = null, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.18, gain = 0.12, freq = 900, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const length = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const env = ac.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

// Pentatonic lantern scale.
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export const sfx = {
  select() { tone(SCALE[2], { dur: 0.12, gain: 0.08 }); },
  play() {
    tone(SCALE[0], { type: 'triangle', dur: 0.3, gain: 0.16 });
    tone(SCALE[3], { dur: 0.4, gain: 0.1, delay: 0.06 });
    noiseBurst({ dur: 0.12, gain: 0.05, freq: 2400 });
  },
  spell() {
    SCALE.forEach((f, i) => tone(f, { dur: 0.35, gain: 0.07, delay: i * 0.05 }));
  },
  attack() {
    noiseBurst({ dur: 0.16, gain: 0.16, freq: 500 });
    tone(196, { type: 'triangle', dur: 0.22, gain: 0.18, slideTo: 98 });
  },
  hurt() { tone(330, { type: 'sawtooth', dur: 0.2, gain: 0.06, slideTo: 220 }); },
  heal() {
    tone(SCALE[1], { dur: 0.4, gain: 0.1 });
    tone(SCALE[4], { dur: 0.5, gain: 0.1, delay: 0.1 });
  },
  freeze() { tone(1568, { dur: 0.5, gain: 0.07, slideTo: 2093 }); },
  death() {
    tone(392, { type: 'triangle', dur: 0.5, gain: 0.12, slideTo: 147 });
    noiseBurst({ dur: 0.3, gain: 0.06, freq: 300 });
  },
  turn() { tone(SCALE[1], { dur: 0.18, gain: 0.09 }); },
  win() {
    [0, 2, 3, 4, 5].forEach((n, i) => tone(SCALE[n], { type: 'triangle', dur: 0.7, gain: 0.14, delay: i * 0.13 }));
  },
  lose() {
    [4, 3, 2, 0].forEach((n, i) => tone(SCALE[n] / 2, { type: 'triangle', dur: 0.8, gain: 0.13, delay: i * 0.18 }));
  },
};

// Slow tide pad: two detuned sines through a breathing low-pass filter.
export function startPad() {
  const ac = ensureContext();
  if (!ac || padNodes) return;
  const gain = ac.createGain();
  gain.gain.value = 0.035;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 180;
  lfo.connect(lfoGain).connect(filter.frequency);
  const oscA = ac.createOscillator();
  oscA.type = 'sine';
  oscA.frequency.value = 130.81;
  const oscB = ac.createOscillator();
  oscB.type = 'sine';
  oscB.frequency.value = 196.0;
  oscB.detune.value = 4;
  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(gain).connect(master);
  oscA.start();
  oscB.start();
  lfo.start();
  padNodes = { oscA, oscB, lfo, gain };
}
