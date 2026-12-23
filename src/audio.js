// All sound is synthesised here; there are no samples and no borrowed tunes.
let ac,
  out,
  music,
  on = localStorage.wlSound !== '0';
const now = () => ac.currentTime;
export const soundOn = () => on;
export function unlock() {
  if (ac) {
    ac.resume();
    return;
  }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  out = ac.createGain();
  out.gain.value = on ? 0.7 : 0;
  const c = ac.createDynamicsCompressor();
  out.connect(c).connect(ac.destination);
  const d = ac.createDelay(1),
    f = ac.createGain(),
    l = ac.createBiquadFilter();
  d.delayTime.value = 0.31;
  f.gain.value = 0.32;
  l.type = 'lowpass';
  l.frequency.value = 1800;
  music = ac.createGain();
  music.gain.value = 0.3;
  music.connect(out);
  music.connect(d);
  d.connect(l).connect(f).connect(d);
  f.connect(out);
  loop();
}
export function toggle() {
  on = !on;
  localStorage.wlSound = on ? 1 : 0;
  if (out) out.gain.linearRampToValueAtTime(on ? 0.7 : 0, now() + 0.15);
  return on;
}
function tone(f, { t = 0, d = 0.3, v = 0.2, type = 'sine', to, dest = out, a = 0.004 } = {}) {
  if (!ac) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    s = now() + t;
  o.type = type;
  o.frequency.setValueAtTime(f, s);
  if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  g.gain.setValueAtTime(0, s);
  g.gain.linearRampToValueAtTime(v, s + a);
  g.gain.exponentialRampToValueAtTime(0.0008, s + d);
  o.connect(g).connect(dest);
  o.start(s);
  o.stop(s + d + 0.02);
}
function noise({ t = 0, d = 0.12, v = 0.2, f = 1500, q = 1, type = 'bandpass' } = {}) {
  if (!ac) return;
  const n = (ac.sampleRate * d) | 0,
    b = ac.createBuffer(1, n, ac.sampleRate),
    x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(),
    g = ac.createGain(),
    l = ac.createBiquadFilter();
  l.type = type;
  l.frequency.value = f;
  l.Q.value = q;
  g.gain.value = v;
  s.buffer = b;
  s.connect(l).connect(g).connect(out);
  s.start(now() + t);
}
const mal = (f, t, v, dest) => {
  tone(f, { t, d: 0.7, v, dest });
  tone(f * 4, { t, d: 0.12, v: v * 0.3, dest });
};
const SC = [0, 2, 5, 7, 9],
  hz = n => 196 * 2 ** ((SC[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
function loop() {
  let bar = 0,
    n = 5;
  const step = () => {
    if (document.hidden || !on) return;
    const root = [0, 3, 1, 4][(bar >> 1) % 4];
    tone(hz(root) / 2, { d: 3.2, v: 0.22, dest: music, type: 'triangle', a: 0.3 });
    tone(hz(root + 2) / 2, { d: 3.2, v: 0.1, dest: music, a: 0.5 });
    for (let i = 0; i < 8; i++)
      if (Math.random() < (i % 2 ? 0.38 : 0.72)) {
        n = Math.max(3, Math.min(13, n + Math.floor(Math.random() * 5) - 2));
        mal(hz(n), i * 0.34 + (i % 2 ? 0.04 : 0), 0.16, music);
      }
    bar++;
  };
  step();
  setInterval(step, 2720);
}
// A die on a wooden table: a sharp contact, a few short resonances of the die, and the table answering underneath
const wood = (v, t = 0) => {
  const k = 0.92 + Math.random() * 0.18;
  noise({ t, d: 0.012, v: v * 0.9, f: 4200 * k, q: 0.8 });
  [
    [1720, 0.034, 0.34],
    [2890, 0.022, 0.2],
    [4350, 0.014, 0.1],
  ].forEach(([f, d, g]) => tone(f * k, { t, d, v: v * g, a: 0.0008 }));
  tone(205 * k, { t, d: 0.085, v: v * 0.42, to: 128, a: 0.001 });
  noise({ t, d: 0.05, v: v * 0.55, f: 420, type: 'lowpass' });
};
export const sfx = {
  click: () => {
    tone(620, { d: 0.07, v: 0.1, type: 'triangle' });
  },
  hop: k => {
    tone(hz(6 + (k % 8)), { d: 0.16, v: 0.13, type: 'triangle' });
    noise({ d: 0.04, v: 0.06, f: 900 });
  },
  dice: v => wood(v),
  shake: () => {
    for (let i = 0; i < 6; i++) wood(0.14 + Math.random() * 0.14, i * 0.042 + Math.random() * 0.015);
  },
  clank: () => {
    [310, 742, 1187, 1893, 2710].forEach((f, i) =>
      tone(f, { d: 1.1 - i * 0.17, v: 0.13 - i * 0.018, type: i ? 'sine' : 'triangle' }),
    );
    noise({ d: 0.09, v: 0.7, f: 2600, q: 0.7 });
    noise({ d: 0.22, v: 0.8, f: 130, type: 'lowpass' });
    tone(330, { t: 0.13, d: 0.5, v: 0.06 });
  },
  siren: () => {
    [0, 0.36].forEach(t => {
      tone(620, { t, d: 0.19, v: 0.08, type: 'triangle', to: 860 });
      tone(860, { t: t + 0.18, d: 0.19, v: 0.08, type: 'triangle', to: 620 });
    });
  },
  unlock: () => {
    noise({ d: 0.05, v: 0.4, f: 3200, q: 2 });
    tone(1450, { d: 0.12, v: 0.08 });
    [5, 8, 10].forEach((n, i) => mal(hz(n + 3), 0.12 + i * 0.09, 0.15, out));
  },
  coin: i => {
    tone(1250 + (i % 5) * 130, { d: 0.22, v: 0.06 });
    tone(1880 + (i % 5) * 130, { d: 0.3, v: 0.045, t: 0.03 });
  },
  buy: () => {
    noise({ d: 0.1, v: 0.5, f: 180, type: 'lowpass' });
    [0, 2, 4].forEach((n, i) => mal(hz(8 + n), 0.06 + i * 0.07, 0.2, out));
  },
  build: l => {
    noise({ t: 0.36, d: 0.28, v: 0.75, f: 150, type: 'lowpass' });
    tone(95, { t: 0.36, d: 0.3, v: 0.5, to: 42 });
    [0, 2, 4, 5, 7].slice(0, l + 1).forEach((n, i) => mal(hz(8 + n), 0.5 + i * 0.08, 0.16, out));
  },
  whisper: () => {
    noise({ d: 0.7, v: 0.13, f: 2600, q: 0.6 });
    [9, 11, 8, 12].forEach((n, i) => mal(hz(n), i * 0.09, 0.11, out));
  },
  bad: () => {
    tone(230, { d: 0.5, v: 0.2, to: 120, type: 'triangle' });
  },
  fog: () => {
    tone(110, { d: 1.7, v: 0.35, to: 88, type: 'sawtooth', a: 0.15 });
  },
  bid: () => {
    tone(500, { d: 0.09, v: 0.15, type: 'triangle' });
    tone(750, { t: 0.07, d: 0.12, v: 0.15, type: 'triangle' });
  },
  turn: () => {
    mal(hz(8), 0, 0.14, out);
    mal(hz(10), 0.1, 0.14, out);
  },
  win: () => {
    [5, 7, 8, 10, 12, 13, 15].forEach((n, i) => mal(hz(n), i * 0.13, 0.24, out));
  },
};
