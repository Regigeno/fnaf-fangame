import { mulberry32 } from '../game/sim';

/**
 * Every non-voice sound in the game, rendered to sample arrays by plain
 * functions. No recordings, no Web Audio: this file runs anywhere, so the
 * tests can check levels and loop seams.
 */

export interface Sound {
  data: Float32Array;
  rate: number;
}

const TAU = Math.PI * 2;
const HI = 32000;
const LO = 22050;

type Gen = (t: number, i: number) => number;

function render(seconds: number, rate: number, fn: Gen): Sound {
  const data = new Float32Array(Math.floor(seconds * rate));
  for (let i = 0; i < data.length; i++) data[i] = fn(i / rate, i);
  return { data, rate };
}

/** Scales to a peak level and fades the last few milliseconds so nothing clicks. */
function finish(s: Sound, peak: number, fade = 0.02): Sound {
  let m = 1e-9;
  for (const v of s.data) m = Math.max(m, Math.abs(v));
  const n = s.data.length, f = Math.floor(fade * s.rate);
  for (let i = 0; i < n; i++) {
    let g = peak / m;
    if (f && i > n - f) g *= (n - i) / f;
    if (f && i < 48) g *= i / 48;
    s.data[i] = s.data[i]! * g;
  }
  return s;
}

/** Folds the tail over the head so a texture loops without a seam. */
function loopable(s: Sound, seconds: number, peak: number): Sound {
  const x = Math.floor(seconds * s.rate);
  const n = s.data.length - x;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = i / x;
    out[i] = i < x ? s.data[i]! * Math.sqrt(k) + s.data[n + i]! * Math.sqrt(1 - k) : s.data[i]!;
  }
  return finish({ data: out, rate: s.rate }, peak, 0);
}

function noise(seed = 1): () => number {
  const r = mulberry32(seed);
  return () => r() * 2 - 1;
}

/** One-pole low-pass; cutoff may change per sample. */
function lp(rate: number): (x: number, hz: number) => number {
  let y = 0;
  return (x, hz) => (y += (x - y) * (1 - Math.exp((-TAU * hz) / rate)));
}

/** Two-pole resonator. */
function reso(rate: number): (x: number, hz: number, q: number) => number {
  let a = 0, b = 0;
  return (x, hz, q) => {
    const f = 2 * Math.sin((Math.PI * Math.min(hz, rate * 0.22)) / rate);
    b += f * a;
    const h = x - b - a / q;
    a += f * h;
    return a;
  };
}

const env = (t: number, attack: number, decay: number) => (t < 0 ? 0 : t < attack ? t / attack : Math.exp(-(t - attack) / decay));
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const soft = (x: number) => Math.tanh(x);

// ---- the lullaby ------------------------------------------------------------

/** [midi, beats]. Sixteen bars of three. */
const TUNE: [number, number][] = [
  [74, 2], [77, 1], [81, 2], [79, 1], [77, 2], [76, 1], [74, 3],
  [70, 2], [74, 1], [77, 2], [76, 1], [73, 2], [76, 1], [69, 3],
  [74, 2], [77, 1], [81, 2], [82, 1], [81, 2], [79, 1], [77, 3],
  [79, 2], [77, 1], [76, 2], [73, 1], [74, 3], [74, 3],
];
const BASS = [50, 50, 46, 50, 43, 53, 45, 45, 50, 43, 53, 50, 43, 45, 50, 50];
const THIRD = [53, 57, 50, 53, 50, 57, 49, 52, 53, 50, 57, 53, 46, 49, 53, 57];
const BEAT = 0.62;
export const TUNE_SECONDS = 48 * BEAT;

function addTine(out: Float32Array, rate: number, at: number, midi: number, gain: number, decay: number): void {
  const f = hz(midi), start = Math.floor(at * rate), len = Math.floor(decay * 4 * rate);
  for (let i = 0; i < len; i++) {
    const t = i / rate;
    const v = Math.exp(-t / decay) * Math.sin(TAU * f * t) + 0.32 * Math.exp(-t / (decay * 0.3)) * Math.sin(TAU * f * 3.01 * t) + 0.18 * Math.exp(-t / (decay * 0.12)) * Math.sin(TAU * f * 6.27 * t);
    const k = (start + i) % out.length;
    out[k] = out[k]! + v * gain * Math.min(1, t * 700);
  }
}

function musicBox(): Sound {
  const data = new Float32Array(Math.floor(TUNE_SECONDS * LO));
  const r = mulberry32(3);
  let beat = 0;
  for (const [m, b] of TUNE) {
    addTine(data, LO, beat * BEAT + r() * 0.03, m + 12, 0.5, 0.75);
    beat += b;
  }
  BASS.forEach((m, bar) => {
    addTine(data, LO, bar * 3 * BEAT, m + 12, 0.24, 0.9);
    addTine(data, LO, (bar * 3 + 1) * BEAT + r() * 0.03, THIRD[bar]! + 12, 0.15, 0.6);
    addTine(data, LO, (bar * 3 + 2) * BEAT + r() * 0.03, THIRD[bar]! + 16 - (THIRD[bar]! % 2), 0.11, 0.6);
  });
  return finish({ data, rate: LO }, 0.8, 0);
}

/** A woman humming with her mouth closed, a little flat and very patient. */
function tallowHum(): Sound {
  const n = noise(9), breath = reso(LO);
  const notes: { at: number; end: number; f: number }[] = [];
  let beat = 0;
  for (const [m, b] of TUNE) {
    notes.push({ at: beat * BEAT, end: (beat + b) * BEAT, f: hz(m - 12) * 0.985 });
    beat += b;
  }
  let k = 0, f = notes[0]!.f, phase = 0, amp = 0;
  const partials = [1, 0.62, 0.2, 0.11, 0.13, 0.07, 0.035, 0.04, 0.03, 0.012];
  return finish(render(TUNE_SECONDS, LO, (t) => {
    while (k < notes.length - 1 && t >= notes[k]!.end) k++;
    const note = notes[k]!;
    f += (note.f - f) * 0.0009;
    const vib = 1 + 0.011 * Math.sin(TAU * 4.7 * t) * Math.min(1, (t - note.at) * 1.6) + 0.004 * Math.sin(TAU * 0.31 * t);
    phase += (TAU * f * vib) / LO;
    const gate = note.end - t < 0.1 ? 0.25 : 1;
    amp += (gate * (0.75 + 0.25 * Math.sin((Math.PI * (t - note.at)) / (note.end - note.at))) - amp) * 0.0014;
    let v = 0;
    for (let h = 0; h < partials.length; h++) v += partials[h]! * Math.sin(phase * (h + 1));
    return (v + breath(n(), 900, 2) * 0.05) * amp;
  }), 0.7, 0);
}

// ---- ambience ---------------------------------------------------------------

function ambience(): Sound {
  const n = noise(21), a = lp(LO), b = reso(LO), c = lp(LO);
  return loopable(render(26, LO, (t) => {
    const wind = b(n(), 210 + 90 * Math.sin(t * 0.37) + 50 * Math.sin(t * 0.91), 5) * (0.35 + 0.3 * Math.sin(t * 0.23));
    const drone = Math.sin(TAU * 41.2 * t) * 0.5 + Math.sin(TAU * 41.7 * t) * 0.45 + Math.sin(TAU * 61.9 * t + Math.sin(t * 0.7)) * 0.2 + Math.sin(TAU * 87.1 * t) * 0.07 * Math.sin(t * 0.4);
    return drone * (0.7 + 0.3 * Math.sin(t * 0.19)) + a(wind, 700) * 0.5 + c(n(), 90) * 1.5;
  }), 3, 0.6);
}

/** Dissonant string-like swell laid over the ambience as danger rises. */
function dread(): Sound {
  const parts = [146.8, 155.6, 220.4, 233.1, 311.5, 329.0];
  const f = lp(LO);
  return loopable(render(16, LO, (t) => {
    let v = 0;
    parts.forEach((p, i) => {
      const w = p * (1 + 0.004 * Math.sin(t * (0.7 + i * 0.13) + i));
      const ph = (t * w) % 1;
      v += (ph * 2 - 1) * (0.5 + 0.5 * Math.sin(t * (0.5 + i * 0.21) + i * 2));
    });
    return f(v, 620 + 260 * Math.sin(t * 0.6));
  }), 3, 0.5);
}

function pipeGroan(): Sound {
  const n = noise(31), r = reso(LO), r2 = reso(LO);
  return finish(render(3.6, LO, (t) => {
    const e = Math.sin((Math.PI * t) / 3.6) ** 2;
    const f = 95 + 40 * Math.sin(t * 1.9) + 12 * Math.sin(t * 7.7);
    return (r(n(), f, 26) + r2(n(), f * 2.37, 30) * 0.5) * e;
  }), 0.6);
}

function thud(): Sound {
  const n = noise(41), f = lp(LO);
  return finish(render(1.2, LO, (t) => Math.sin(TAU * (70 * Math.exp(-t * 9) + 34) * t) * env(t, 0.004, 0.16) + f(n(), 300) * env(t, 0.002, 0.07) * 2), 0.8);
}

function creak(): Sound {
  const n = noise(51), r = reso(LO), r2 = reso(LO);
  return finish(render(1.5, LO, (t) => {
    const rate = 26 + 30 * Math.sin(t * 2.1) ** 2;
    const pulse = (t * rate) % 1 < 0.16 ? 1 : 0;
    const x = pulse * (0.7 + 0.3 * n());
    return (r(x, 520 + 190 * Math.sin(t * 3), 14) + r2(x, 1240 + 300 * Math.sin(t * 2.3), 16) * 0.6) * Math.sin((Math.PI * t) / 1.5);
  }), 0.6);
}

function heartbeat(): Sound {
  const beat = (t: number, g: number) => Math.sin(TAU * (46 + 26 * Math.exp(-t * 26)) * t) * env(t, 0.006, 0.075) * g;
  return finish(render(1, LO, (t) => beat(t, 1) + (t > 0.24 ? beat(t - 0.24, 0.7) : 0)), 0.9);
}

// ---- machinery --------------------------------------------------------------

function metalHit(t: number, base: number, seed: number, decay: number): number {
  let v = 0;
  const r = [1, 1.47, 2.09, 2.56, 3.39, 4.08, 5.3, 6.7];
  for (let i = 0; i < r.length; i++) v += Math.sin(TAU * base * r[i]! * (1 + ((seed * (i + 3)) % 7) * 0.004) * t + i) * Math.exp(-t / (decay / (1 + i * 0.45))) / (1 + i * 0.4);
  return v;
}

function doorClose(): Sound {
  const n = noise(61), f = lp(HI);
  return finish(render(1.5, HI, (t) => {
    const slide = t < 0.17 ? f(n(), 2400) * 0.7 * (t / 0.17) : 0;
    const h = t - 0.17;
    if (h < 0) return slide;
    return soft((Math.sin(TAU * (105 * Math.exp(-h * 14) + 38) * h) * env(h, 0.001, 0.17) * 2.2 + metalHit(h, 143, 2, 0.34) * 0.5 + f(n(), 3200) * Math.exp(-h * 26) * 1.4) * 1.3);
  }), 0.95);
}

function doorOpen(): Sound {
  const n = noise(62), f = lp(HI), r = reso(HI);
  return finish(render(0.85, HI, (t) => {
    const ratchet = (t * 27) % 1 < 0.09 ? n() : 0;
    const motor = ((t * 74) % 1) * 2 - 1;
    return (r(ratchet, 1500, 4) * 1.6 + f(motor, 500) * 0.4) * Math.min(1, t * 20) * (t > 0.7 ? (0.85 - t) / 0.15 : 1);
  }), 0.55);
}

const click = (seed: number, tone: number, decay: number, peak: number) => {
  const n = noise(seed);
  return finish(render(0.12, HI, (t) => n() * Math.exp(-t * 420) + Math.sin(TAU * tone * t) * Math.exp(-t / decay)), peak);
};

function hallBuzz(): Sound {
  const n = noise(71), f = lp(LO);
  // 60 Hz divides the length exactly, so this loops by construction.
  return finish(render(2, LO, (t) => {
    const s = Math.sin(TAU * 60 * t);
    const buzz = soft(s * 5) * 0.4 + Math.sin(TAU * 120 * t) * 0.6 + Math.sin(TAU * 1860 * t) * 0.045;
    return buzz + f(n(), 5000) * (Math.abs(s) > 0.96 ? 0.6 : 0.05);
  }), 0.5, 0);
}

function deadSwitch(): Sound {
  const n = noise(72), r = reso(HI);
  return finish(render(0.7, HI, (t) => n() * Math.exp(-t * 300) + (t > 0.05 && t < 0.35 ? r(n() * +(Math.sin(t * 160) > 0.55), 2600, 5) * (0.35 - t) * 3 : 0) + Math.sin(TAU * 52 * t) * env(t, 0.03, 0.2) * 0.7), 0.6);
}

function monitorUp(): Sound {
  const n = noise(81), f = lp(HI);
  return finish(render(0.55, HI, (t) => n() * Math.exp(-t * 200) * 0.8 + Math.sin(TAU * (900 + 9000 * Math.min(1, t * 3.5)) * t) * 0.06 + f(n(), 3500) * env(t - 0.12, 0.05, 0.13) * 0.8 + Math.sin(TAU * 58 * t) * env(t, 0.01, 0.12)), 0.5);
}

function monitorDown(): Sound {
  const n = noise(82), f = lp(HI);
  let ph = 0;
  return finish(render(0.4, HI, (t) => {
    ph += (TAU * 2600 * Math.exp(-t * 13)) / HI;
    return Math.sin(ph) * 0.3 * Math.exp(-t * 11) + n() * Math.exp(-t * 260) * 0.9 + f(n(), 700) * Math.exp(-t * 16);
  }), 0.45);
}

function camSwitch(): Sound {
  const n = noise(83), f = lp(HI);
  return finish(render(0.22, HI, (t) => (t < 0.03 ? Math.sin(TAU * 1480 * t) * 0.35 : 0) + f(n(), 5200) * Math.exp(-t * 19)), 0.4);
}

function staticLoop(): Sound {
  const n = noise(84), f = lp(LO), g = lp(LO);
  return loopable(render(4.5, LO, (t) => {
    const x = n();
    return (f(x, 4200) - g(x, 500)) * (0.7 + 0.3 * Math.sin(t * 5.1) * Math.sin(t * 1.7)) + Math.sin(TAU * 100 * t) * 0.06;
  }), 0.5, 0.4);
}

function powerDown(): Sound {
  const f = lp(HI);
  let ph = 0;
  return finish(render(3.2, HI, (t) => {
    ph += (190 * Math.exp(-t * 1.25) + 12) / HI;
    return f((ph % 1) * 2 - 1, 1800 * Math.exp(-t) + 90) * Math.exp(-t * 0.8) + Math.sin(TAU * 40 * t) * env(t, 0.002, 0.3) * 1.3;
  }), 0.85);
}

function phoneClick(): Sound {
  const n = noise(91);
  return finish(render(0.7, HI, (t) => n() * Math.exp(-t * 150) + (t > 0.2 && t < 0.55 ? Math.sin(TAU * 980 * t) * 0.35 : 0)), 0.4);
}

function lineNoise(): Sound {
  const n = noise(92), r = mulberry32(93), f = lp(LO);
  return loopable(render(3.4, LO, () => f(n(), 2600) * 0.3 + (r() < 0.0009 ? n() * 4 : 0)), 0.4, 0.35);
}

// ---- the cast ---------------------------------------------------------------

function step(): Sound {
  const n = noise(101), f = lp(LO), r = reso(LO);
  return finish(render(0.6, LO, (t) => Math.sin(TAU * (62 * Math.exp(-t * 12) + 40) * t) * env(t, 0.006, 0.09) + f(n(), 420) * env(t, 0.01, 0.05) * 1.6 + r(n(), 2300, 3) * env(t - 0.1, 0.08, 0.1) * 0.05), 0.7);
}

function matchStrike(): Sound {
  const n = noise(111), r = reso(HI), f = lp(HI);
  return finish(render(1.7, HI, (t) => {
    const scrape = t < 0.2 ? r(n() * (0.5 + 0.5 * Math.sin(t * 900)), 3300 + t * 5000, 1.6) * Math.min(1, t * 26) * 1.3 : 0;
    const h = t - 0.18;
    const flare = h > 0 ? f(n(), 900 + 5200 * Math.exp(-h * 7)) * env(h, 0.05, 0.36) * 2.2 : 0;
    return scrape + flare + (h > 0 ? n() * +(Math.sin(h * 311) * Math.sin(h * 97) > 0.93) * Math.exp(-h * 2) * 0.7 : 0);
  }), 0.95);
}

/** Wooden feet at a sprint. */
function wickRun(): Sound {
  const seconds = 4.4, rate = HI, data = new Float32Array(seconds * rate), r = mulberry32(121), n = noise(122);
  for (let t = 0.05, k = 0; t < seconds - 0.1; k++, t += 0.125 + r() * 0.012) {
    const f = 310 + (k % 2) * 60 + r() * 30, g = 0.35 + 0.65 * (t / seconds);
    for (let i = 0; i < 0.09 * rate; i++) {
      const u = i / rate, at = Math.floor(t * rate) + i;
      if (at < data.length) data[at] = data[at]! + (Math.sin(TAU * f * u) * Math.exp(-u * 75) + Math.sin(TAU * f * 2.71 * u) * Math.exp(-u * 110) * 0.6 + Math.sin(TAU * 68 * u) * Math.exp(-u * 40) * 0.8 + n() * Math.exp(-u * 380) * 0.6) * g;
    }
  }
  return finish({ data, rate }, 0.9);
}

function wickBang(): Sound {
  const n = noise(131), f = lp(HI);
  const at = [0, 0.21, 0.4, 0.83];
  return finish(render(2, HI, (t) => {
    let v = 0;
    for (const a of at) {
      const h = t - a;
      if (h >= 0) v += Math.sin(TAU * (120 * Math.exp(-h * 18) + 44) * h) * Math.exp(-h * 9) * 1.6 + metalHit(h, 171, 5, 0.26) * 0.4 + n() * Math.exp(-h * 60) * 0.5;
    }
    return soft(f(v, 4200) * 1.5);
  }), 0.95);
}

function flutter(): Sound {
  const n = noise(141), f = lp(LO), g = lp(LO);
  return loopable(render(5, LO, (t) => {
    const burst = Math.max(0, Math.sin(t * 2.2) + 0.55 * Math.sin(t * 5.3) + 0.35);
    const beat = Math.max(0, Math.sin(TAU * (25 + 3 * Math.sin(t * 1.3)) * t)) ** 2;
    return (f(n(), 1500) - g(n(), 130) * 0.4) * beat * burst + Math.sin(TAU * 51 * t) * beat * burst * 0.35;
  }), 0.6, 0.7);
}

/** Thin legs on sheet iron. */
function scuttle(): Sound {
  const seconds = 2.2, data = new Float32Array(seconds * HI), r = mulberry32(151);
  for (let t = 0.02; t < seconds - 0.1; t += 0.028 + r() * (Math.sin(t * 6) > 0 ? 0.05 : 0.19)) {
    const f = 1500 + r() * 2300, g = 0.4 + r() * 0.6;
    for (let i = 0; i < 0.05 * HI; i++) {
      const u = i / HI, k = Math.floor(t * HI) + i;
      if (k < data.length) data[k] = data[k]! + (Math.sin(TAU * f * u) * Math.exp(-u * 160) + Math.sin(TAU * f * 0.37 * u) * Math.exp(-u * 70) * 0.5) * g;
    }
  }
  return finish({ data, rate: HI }, 0.55);
}

function hatchSqueal(): Sound {
  const n = noise(161), r = reso(HI), r2 = reso(HI);
  return finish(render(2.4, HI, (t) => {
    const f = 760 + 240 * Math.sin(t * 2.6) + 60 * Math.sin(t * 17);
    const x = ((t * f) % 1) * 2 - 1 + n() * 0.6;
    return (r(x, f * 1.01, 18) * 0.5 + r2(x, f * 2.76, 22) * 0.35) * Math.sin((Math.PI * t) / 2.4) ** 1.5 + metalHit(Math.max(0, t - 2.05), 210, 3, 0.2) * +(t > 2.05) * 0.4;
  }), 0.6);
}

/** The Snuffer's bell. Low, cracked, in no hurry. */
function toll(): Sound {
  const parts: [number, number, number][] = [[0.5, 1, 3.2], [1, 0.8, 2.6], [1.19, 0.55, 2.1], [1.5, 0.35, 1.6], [2.02, 0.42, 1.3], [2.74, 0.25, 0.8], [3.01, 0.2, 0.6], [4.12, 0.13, 0.4]];
  const f = 146;
  return finish(render(6, LO, (t) => {
    let v = 0;
    for (const [r, g, d] of parts) v += g * Math.exp(-t / d) * Math.sin(TAU * f * r * t + 0.4 * Math.sin(TAU * 1.7 * t) * r * 0.2);
    return v * Math.min(1, t * 300);
  }), 0.85);
}

function snuffOut(): Sound {
  const n = noise(171), f = lp(LO), r = reso(LO);
  return finish(render(1.6, LO, (t) => f(n(), 1500 * Math.exp(-t * 3) + 100) * env(t, 0.16, 0.24) * 1.5 + r(n(), 330, 7) * env(t, 0.1, 0.3) * 0.35 + Math.sin(TAU * 38 * t) * env(t - 0.12, 0.05, 0.4) * 0.9), 0.75);
}

function chainDrag(): Sound {
  const seconds = 2.8, data = new Float32Array(seconds * HI), r = mulberry32(181);
  for (let t = 0.05; t < seconds - 0.2; t += 0.02 + r() * 0.13) {
    const f = 900 + r() * 2600, g = (0.2 + r() * 0.8) * Math.sin((Math.PI * t) / seconds);
    for (let i = 0; i < 0.11 * HI; i++) {
      const u = i / HI, k = Math.floor(t * HI) + i;
      if (k < data.length) data[k] = data[k]! + (Math.sin(TAU * f * u) + Math.sin(TAU * f * 1.53 * u) * 0.6) * Math.exp(-u * 48) * g;
    }
  }
  return finish({ data, rate: HI }, 0.45);
}

function blow(): Sound {
  const n = noise(191), r = reso(HI), f = lp(HI);
  return finish(render(1.5, HI, (t) => (r(n(), 900 + 700 * Math.sin(t * 2), 1.4) * 0.5 + f(n(), 2600) * 0.8) * (t < 0.35 ? (t / 0.35) ** 2 : Math.exp(-(t - 0.35) * 3.4))), 0.8);
}

function squeak(): Sound {
  let ph = 0;
  return finish(render(0.3, HI, (t) => {
    ph += (TAU * (880 + 620 * Math.sin(Math.min(1, t * 6) * 2.6))) / HI;
    return (Math.sin(ph) + 0.4 * Math.sin(ph * 2) + 0.25 * Math.sin(ph * 3)) * Math.sin((Math.PI * t) / 0.3);
  }), 0.4);
}

function candleChime(): Sound {
  const data = new Float32Array(3.4 * LO);
  [74, 77, 81, 86, 89].forEach((m, i) => addTine(data.subarray(0), LO, 0.05 + i * 0.13, m + 12, 0.4, 0.55));
  return finish({ data, rate: LO }, 0.6, 0.3);
}

function clockChime(): Sound {
  const data = new Float32Array(5 * LO);
  [[62, 0], [57, 0.75], [50, 1.6]].forEach(([m, at]) => {
    for (const [r, g, d] of [[1, 1, 1.4], [2.76, 0.4, 0.7], [5.4, 0.2, 0.3], [0.5, 0.4, 1.8]] as const)
      for (let i = 0; i < (5 - at!) * LO; i++) {
        const u = i / LO, k = Math.floor(at! * LO) + i;
        if (k < data.length) data[k] = data[k]! + Math.sin(TAU * hz(m!) * r * u) * Math.exp(-u / d) * g * Math.min(1, u * 400);
      }
  });
  return finish({ data, rate: LO }, 0.6, 0.2);
}

function sixBells(): Sound {
  const data = new Float32Array(11 * LO), r = mulberry32(201);
  const peal = [74, 73, 71, 69, 67, 66, 64, 62];
  for (let k = 0; k < 30; k++) {
    const at = 0.1 + k * 0.29 + r() * 0.03, m = peal[k % 8]!, g = 0.5 + r() * 0.2;
    for (const [q, a, d] of [[0.5, 0.5, 1.7], [1, 1, 1.4], [1.2, 0.5, 1], [2, 0.5, 0.7], [2.52, 0.25, 0.4], [3.03, 0.2, 0.3]] as const) {
      const f = hz(m) * q;
      for (let i = 0; i < d * 4 * LO; i++) {
        const j = Math.floor(at * LO) + i;
        if (j >= data.length) break;
        const u = i / LO;
        data[j] = data[j]! + Math.sin(TAU * f * u) * Math.exp(-u / d) * a * g * Math.min(1, u * 500);
      }
    }
  }
  return finish({ data, rate: LO }, 0.8, 1.2);
}

// ---- screams ----------------------------------------------------------------

/** A crowd of throats: detuned pulse waves through moving formants, overdriven. */
function throat(seconds: number, seed: number, voices: number[], pitch: (t: number, v: number) => number, formants: [number, number, number][], drive: number, extra: Gen): Sound {
  const n = noise(seed);
  const banks = formants.map(() => reso(HI));
  const ph = voices.map(() => 0);
  const jit = voices.map(() => 0);
  return finish(render(seconds, HI, (t, i) => {
    let x = 0;
    voices.forEach((v, k) => {
      jit[k] = jit[k]! * 0.995 + n() * 0.004;
      ph[k] = (ph[k]! + (v * pitch(t, k) * (1 + jit[k]! * 0.6)) / HI) % 1;
      x += ph[k]! < 0.3 ? 1 : -0.43;
    });
    x = x / voices.length + n() * 0.35;
    let y = 0;
    formants.forEach(([f0, f1, g], k) => (y += banks[k]!(x, f0 + (f1 - f0) * Math.min(1, t * 2.4) + 60 * Math.sin(t * 61 + k), 5) * g));
    const e = Math.min(1, t * 90) * (t > seconds - 0.25 ? (seconds - t) / 0.25 : 1);
    return soft((y * 1.5 + x * 0.2) * drive) * e + extra(t, i) * e;
  }), 1);
}

function screamTallow(): Sound {
  return throat(1.75, 211, [220, 233, 311, 329, 466], (t, k) => (1 + 0.9 * Math.min(1, t * 3)) * (1 + 0.05 * Math.sin(t * 43 + k)), [[500, 1150, 1], [1100, 1900, 0.8], [2600, 3100, 0.5]], 3.4, (t) => Math.sin(TAU * 44 * t) * 0.4);
}

function screamWick(): Sound {
  const n = noise(222), f = lp(HI);
  return throat(1.6, 221, [523, 554, 659, 784], (t, k) => (1.25 + 0.5 * Math.sin(t * 6)) * (1 + 0.09 * Math.sin(t * 71 + k * 2)), [[900, 1500, 1], [2100, 3000, 0.9], [3600, 4100, 0.5]], 3, (t) => f(n(), 1600) * 0.6 + Math.sin(TAU * 60 * t) * 0.3);
}

function screamMoth(): Sound {
  const n = noise(232);
  return throat(1.7, 231, [830, 880, 1244, 1396], (t, k) => (1.5 - 0.5 * Math.min(1, t)) * (1 + 0.22 * Math.sign(Math.sin(t * (170 + k * 13)))), [[1600, 2600, 1], [3400, 4600, 0.9], [700, 900, 0.5]], 2.6, (t) => n() * Math.max(0, Math.sin(TAU * 27 * t)) ** 2 * 0.6 + Math.sin(TAU * 52 * t) * 0.35);
}

/** Two breaths of nothing, then being inside a bell when it is struck. */
function screamSnuff(): Sound {
  const n = noise(241), f = lp(HI), r = reso(HI);
  return finish(render(2.6, HI, (t) => {
    const a = f(n(), 260 + 900 * Math.min(1, t)) * Math.min(1, t / 0.75) ** 2 * 1.4 + Math.sin(TAU * (30 + 22 * t) * t) * Math.min(1, t) * 0.4;
    const h = t - 0.86;
    if (h < 0) return a * 0.6;
    let v = 0;
    for (const [q, g, d] of [[0.5, 1, 1], [1, 1, 0.9], [1.19, 0.8, 0.8], [1.41, 0.7, 0.7], [2.02, 0.7, 0.5], [2.9, 0.6, 0.4], [4.1, 0.5, 0.3], [6.3, 0.4, 0.2]] as const) v += Math.sin(TAU * 118 * q * h) * Math.exp(-h / d) * g;
    const roar = r(n() + Math.sin(TAU * 71 * h) * 0.8, 520 + 200 * Math.sin(h * 37), 3) * 1.6;
    return soft((v * 0.8 + roar + n() * Math.exp(-h * 30) * 2) * 1.8) * (t > 2.3 ? (2.6 - t) / 0.3 : 1);
  }), 1);
}

function sting(): Sound {
  const f = lp(HI);
  return finish(render(2.4, HI, (t) => {
    let v = 0;
    for (const p of [1174, 1244, 1318, 1661, 1760]) v += ((t * p * (1 + 0.003 * Math.sin(t * 31 + p))) % 1) * 2 - 1;
    return f(v, 5200 * Math.exp(-t * 2.4) + 400) * env(t, 0.004, 0.5) + Math.sin(TAU * 49 * t) * env(t, 0.002, 0.5) * 2;
  }), 0.8);
}

export const SOUNDS = {
  musicBox, tallowHum, ambience, dread, pipeGroan, thud, creak, heartbeat,
  doorClose, doorOpen, button: () => click(63, 260, 0.02, 0.5), lamp: () => click(64, 1700, 0.012, 0.45), uiTick: () => click(65, 900, 0.018, 0.35),
  hallBuzz, deadSwitch, monitorUp, monitorDown, camSwitch, staticLoop, powerDown, phoneClick, lineNoise,
  step, matchStrike, wickRun, wickBang, flutter, scuttle, hatchSqueal, toll, snuffOut, chainDrag, blow, squeak,
  candleChime, clockChime, sixBells, screamTallow, screamWick, screamMoth, screamSnuff, sting,
} satisfies Record<string, () => Sound>;

export type SoundName = keyof typeof SOUNDS;
