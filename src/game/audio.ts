/**
 * LULLABY LANES audio engine.
 *
 * Everything is synthesized at runtime with the Web Audio API so the game ships
 * with zero audio assets and works offline. The engine is deliberately built
 * around three buses (ambience / sfx / music) plus a convolution-free "room"
 * send, so individual systems can fade independently.
 */

type Ctx = AudioContext;

const LULLABY_SCALE = [0, 3, 5, 7, 10]; // minor pentatonic
const LULLABY_ROOT = 523.25; // C5

/** A slow, wandering 3/4 lullaby. Steps are semitone offsets from root. */
const LULLABY_MELODY: (number | null)[] = [
  0, null, 7, 5, null, 3, 0, null, -2, 0, null, 3,
  5, null, 3, 0, null, -2, -5, null, -2, 0, null, null,
  7, null, 10, 7, null, 5, 3, null, 5, 7, null, 12,
  10, null, 7, 5, null, 3, 0, null, -2, -5, null, null,
];

function midiToFreq(semitoneOffset: number) {
  return LULLABY_ROOT * Math.pow(2, semitoneOffset / 12);
}

function makeNoiseBuffer(ctx: Ctx, seconds: number, brown = false) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    } else {
      data[i] = white;
    }
  }
  return buf;
}

export class AudioEngine {
  ctx: Ctx | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private ambBus!: GainNode;
  private noiseBuf!: AudioBuffer;
  private brownBuf!: AudioBuffer;

  private ambNodes: AudioNode[] = [];
  private lullabyTimer: number | null = null;
  private lullabyStep = 0;
  private lullabyNextTime = 0;
  private lullabyOn = false;
  private lullabyTempo = 0.30;
  private staticLoop: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private heartTimer: number | null = null;
  private heartRate = 1.1;
  private heartOn = false;
  private muted = false;
  private started = false;

  get ready() {
    return !!this.ctx && this.started;
  }

  async init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    const Ctor: typeof AudioContext =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor();
    this.ctx = ctx;
    if (ctx.state === "suspended") await ctx.resume();

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    comp.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(comp);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.95;
    this.sfxBus.connect(this.master);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.78;
    this.musicBus.connect(this.master);

    this.ambBus = ctx.createGain();
    this.ambBus.gain.value = 0.32;
    this.ambBus.connect(this.master);

    this.noiseBuf = makeNoiseBuffer(ctx, 2.4);
    this.brownBuf = makeNoiseBuffer(ctx, 4.0, true);
    this.started = true;
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(m ? 0 : 0.9, t, 0.05);
  }

  isMuted() {
    return this.muted;
  }

  /**
   * Attach an analyser to the master bus. Used by the volume meter on the
   * pause screen and by the audio self-test.
   */
  createOutputAnalyser(): AnalyserNode | null {
    if (!this.ctx) return null;
    const a = this.ctx.createAnalyser();
    a.fftSize = 2048;
    this.master.connect(a);
    return a;
  }

  /** Peak amplitude of the master bus over a short window, 0..1. */
  async measurePeak(ms = 260): Promise<number> {
    const a = this.createOutputAnalyser();
    if (!a) return 0;
    const buf = new Float32Array(a.fftSize);
    let peak = 0;
    const end = performance.now() + ms;
    while (performance.now() < end) {
      a.getFloatTimeDomainData(buf);
      for (let i = 0; i < buf.length; i++) {
        const v = Math.abs(buf[i]);
        if (v > peak) peak = v;
      }
      await new Promise((r) => setTimeout(r, 24));
    }
    try {
      this.master.disconnect(a);
    } catch {
      /* already detached */
    }
    return peak;
  }

  // ---------------------------------------------------------------- ambience

  startAmbience() {
    if (!this.ctx || this.ambNodes.length) return;
    const ctx = this.ctx;

    // Deep room tone: filtered brown noise + a slow LFO on the filter.
    const room = ctx.createBufferSource();
    room.buffer = this.brownBuf;
    room.loop = true;
    const roomFilter = ctx.createBiquadFilter();
    roomFilter.type = "lowpass";
    roomFilter.frequency.value = 220;
    roomFilter.Q.value = 0.8;
    const roomGain = ctx.createGain();
    roomGain.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.055;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain).connect(roomFilter.frequency);
    room.connect(roomFilter).connect(roomGain).connect(this.ambBus);
    room.start();
    lfo.start();

    // Fluorescent ballast buzz — the office light is cheap and it hums.
    const buzz = ctx.createOscillator();
    buzz.type = "sawtooth";
    buzz.frequency.value = 118;
    const buzzFilter = ctx.createBiquadFilter();
    buzzFilter.type = "bandpass";
    buzzFilter.frequency.value = 340;
    buzzFilter.Q.value = 5;
    const buzzGain = ctx.createGain();
    buzzGain.gain.value = 0.022;
    buzz.connect(buzzFilter).connect(buzzGain).connect(this.ambBus);
    buzz.start();

    // Distant bowling alley rumble: two detuned sub tones.
    const sub1 = ctx.createOscillator();
    sub1.type = "sine";
    sub1.frequency.value = 43;
    const sub2 = ctx.createOscillator();
    sub2.type = "sine";
    sub2.frequency.value = 46.5;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.07;
    sub1.connect(subGain);
    sub2.connect(subGain);
    subGain.connect(this.ambBus);
    sub1.start();
    sub2.start();

    // Air conditioning hiss.
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuf;
    hiss.loop = true;
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = "highpass";
    hissFilter.frequency.value = 4200;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.035;
    hiss.connect(hissFilter).connect(hissGain).connect(this.ambBus);
    hiss.start();

    this.ambNodes = [room, lfo, buzz, sub1, sub2, hiss];
  }

  setAmbienceLevel(v: number) {
    if (!this.ctx) return;
    this.ambBus.gain.setTargetAtTime(Math.max(0, v) * 0.32, this.ctx.currentTime, 0.4);
  }

  /** One-shot distant bowling rumble, used as an ambient scare. */
  distantRumble(pan = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.brownBuf;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 140;
    const g = ctx.createGain();
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    src.connect(f).connect(g).connect(p).connect(this.sfxBus);
    src.start(t, Math.random() * 1.5);
    src.stop(t + 3.6);
  }

  // ------------------------------------------------------------------ sfx

  private burst(opts: {
    dur: number;
    type: BiquadFilterType;
    freq: number;
    q?: number;
    gain?: number;
    pan?: number;
    sweepTo?: number;
    bus?: GainNode;
    delay?: number;
  }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = opts.type;
    f.frequency.value = opts.freq;
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    const p = ctx.createStereoPanner();
    p.pan.value = opts.pan ?? 0;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const peak = opts.gain ?? 0.4;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.02, opts.dur * 0.2));
    if (opts.sweepTo) f.frequency.exponentialRampToValueAtTime(opts.sweepTo, t + opts.dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    src.connect(f).connect(g).connect(p).connect(opts.bus ?? this.sfxBus);
    src.start(t);
    src.stop(t + opts.dur + 0.05);
  }

  private tone(opts: {
    freq: number;
    dur: number;
    type?: OscillatorType;
    gain?: number;
    pan?: number;
    delay?: number;
    glideTo?: number;
    bus?: GainNode;
    attack?: number;
    detune?: number;
  }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = opts.type ?? "sine";
    o.frequency.value = opts.freq;
    o.detune.value = opts.detune ?? 0;
    const g = ctx.createGain();
    const p = ctx.createStereoPanner();
    p.pan.value = opts.pan ?? 0;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const atk = opts.attack ?? 0.008;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.2, t + atk);
    if (opts.glideTo) o.frequency.exponentialRampToValueAtTime(opts.glideTo, t + opts.dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    o.connect(g).connect(p).connect(opts.bus ?? this.sfxBus);
    o.start(t);
    o.stop(t + opts.dur + 0.05);
  }

  click(pan = 0) {
    this.burst({ dur: 0.045, type: "highpass", freq: 2400, gain: 0.16, pan });
    this.tone({ freq: 900, dur: 0.04, type: "square", gain: 0.05, pan });
  }

  metalSlam(pan = 0) {
    this.burst({ dur: 0.22, type: "bandpass", freq: 900, q: 1.4, gain: 0.5, pan, sweepTo: 220 });
    this.tone({ freq: 96, dur: 0.5, type: "triangle", gain: 0.42, pan, glideTo: 44 });
    this.tone({ freq: 380, dur: 0.18, type: "sawtooth", gain: 0.14, pan, detune: 30 });
    this.burst({ dur: 0.5, type: "lowpass", freq: 300, gain: 0.22, pan, delay: 0.02 });
  }

  doorOpen(pan = 0) {
    this.burst({ dur: 0.5, type: "bandpass", freq: 400, q: 1.1, gain: 0.28, pan, sweepTo: 1400 });
    this.tone({ freq: 120, dur: 0.45, type: "triangle", gain: 0.12, pan, glideTo: 200 });
  }

  camSwitch() {
    this.burst({ dur: 0.3, type: "highpass", freq: 1600, gain: 0.18 });
    this.tone({ freq: 1400, dur: 0.06, type: "square", gain: 0.06, glideTo: 500 });
  }

  startStatic() {
    if (!this.ctx || this.staticLoop) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 2800;
    f.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(0.085, ctx.currentTime, 0.15);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start();
    this.staticLoop = { src, gain: g };
  }

  stopStatic() {
    if (!this.ctx || !this.staticLoop) return;
    const { src, gain } = this.staticLoop;
    gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1);
    const t = this.ctx.currentTime + 0.4;
    try {
      src.stop(t);
    } catch {
      /* already stopped */
    }
    this.staticLoop = null;
  }

  footstep(pan = 0, weight = 1) {
    this.burst({ dur: 0.16, type: "lowpass", freq: 420, gain: 0.3 * weight, pan });
    this.tone({ freq: 74, dur: 0.2, type: "sine", gain: 0.22 * weight, pan, glideTo: 48 });
    this.burst({ dur: 0.09, type: "bandpass", freq: 1800, q: 2, gain: 0.08 * weight, pan, delay: 0.03 });
  }

  pinCrash(pan = 0) {
    for (let i = 0; i < 9; i++) {
      const d = Math.random() * 0.35;
      this.tone({
        freq: 900 + Math.random() * 1700,
        dur: 0.12 + Math.random() * 0.2,
        type: "triangle",
        gain: 0.1 + Math.random() * 0.12,
        pan: pan + (Math.random() - 0.5) * 0.5,
        delay: d,
      });
    }
    this.burst({ dur: 0.6, type: "bandpass", freq: 1600, q: 0.8, gain: 0.26, pan });
  }

  thud(pan = 0, gain = 0.5) {
    this.tone({ freq: 82, dur: 0.7, type: "sine", gain, pan, glideTo: 38 });
    this.burst({ dur: 0.35, type: "lowpass", freq: 240, gain: gain * 0.6, pan });
  }

  hatchRattle() {
    this.burst({ dur: 0.5, type: "bandpass", freq: 1200, q: 3, gain: 0.2 });
    for (let i = 0; i < 4; i++) {
      this.tone({
        freq: 240 + Math.random() * 300,
        dur: 0.08,
        type: "square",
        gain: 0.06,
        delay: i * 0.07,
        pan: (Math.random() - 0.5) * 0.6,
      });
    }
  }

  crank() {
    this.burst({ dur: 0.1, type: "bandpass", freq: 2200, q: 6, gain: 0.12 });
    this.tone({ freq: 320, dur: 0.09, type: "sawtooth", gain: 0.05, glideTo: 460 });
  }

  heartbeatTick(strong = false) {
    this.tone({
      freq: strong ? 62 : 54,
      dur: 0.16,
      type: "sine",
      gain: strong ? 0.4 : 0.26,
      glideTo: 34,
    });
  }

  startHeartbeat(rate: number) {
    this.heartRate = Math.max(0.3, rate);
    if (this.heartOn) return;
    this.heartOn = true;
    const beat = () => {
      if (!this.heartOn) return;
      this.heartbeatTick(true);
      window.setTimeout(() => this.heartbeatTick(false), 170);
      this.heartTimer = window.setTimeout(beat, this.heartRate * 1000);
    };
    beat();
  }

  stopHeartbeat() {
    this.heartOn = false;
    if (this.heartTimer) window.clearTimeout(this.heartTimer);
    this.heartTimer = null;
  }

  powerDown() {
    if (!this.ctx) return;
    this.tone({ freq: 220, dur: 2.6, type: "sawtooth", gain: 0.16, glideTo: 28 });
    this.burst({ dur: 1.6, type: "lowpass", freq: 1400, gain: 0.3, sweepTo: 80 });
    this.tone({ freq: 60, dur: 3.4, type: "sine", gain: 0.3, glideTo: 22 });
  }

  breathe(pan = 0) {
    this.burst({ dur: 1.5, type: "bandpass", freq: 700, q: 0.9, gain: 0.09, pan, sweepTo: 320 });
    this.burst({ dur: 1.1, type: "bandpass", freq: 460, q: 0.8, gain: 0.07, pan, sweepTo: 900, delay: 1.6 });
  }

  whisper(pan = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1600;
    f.Q.value = 6;
    const g = ctx.createGain();
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    // Rough syllable envelope.
    for (let i = 0; i < 7; i++) {
      const st = t + i * 0.16;
      g.gain.exponentialRampToValueAtTime(0.12, st + 0.05);
      g.gain.exponentialRampToValueAtTime(0.008, st + 0.13);
      f.frequency.setValueAtTime(900 + Math.random() * 1800, st);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    src.connect(f).connect(g).connect(p).connect(this.sfxBus);
    src.start(t);
    src.stop(t + 1.4);
  }

  jumpscare(who: "spare" | "dolly" | "gutter" | "powerout") {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Full-band screech: stacked detuned saws sweeping down into noise.
    for (let i = 0; i < 5; i++) {
      const o = ctx.createOscillator();
      o.type = i % 2 ? "sawtooth" : "square";
      o.frequency.setValueAtTime(1600 + i * 220 + Math.random() * 400, t);
      o.frequency.exponentialRampToValueAtTime(70 + i * 12, t + 1.5);
      o.detune.value = (Math.random() - 0.5) * 90;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(9000, t);
      f.frequency.exponentialRampToValueAtTime(500, t + 1.4);
      o.connect(f).connect(g).connect(this.sfxBus);
      o.start(t);
      o.stop(t + 1.7);
    }
    this.burst({ dur: 1.3, type: "highpass", freq: 500, gain: 0.5, sweepTo: 6000 });
    this.tone({ freq: 58, dur: 1.8, type: "sine", gain: 0.5, glideTo: 26 });

    if (who === "dolly") {
      // Her lullaby plays over the top of everything, wrong and fast.
      this.tone({ freq: 1046, dur: 0.5, type: "triangle", gain: 0.12, delay: 0.1, glideTo: 780 });
      this.tone({ freq: 784, dur: 0.6, type: "triangle", gain: 0.1, delay: 0.42, glideTo: 520 });
    }
    if (who === "gutter") {
      this.burst({ dur: 1.1, type: "bandpass", freq: 300, q: 4, gain: 0.3, sweepTo: 90 });
    }
  }

  // -------------------------------------------------------------- lullaby

  startLullaby() {
    if (!this.ctx || this.lullabyOn) return;
    this.lullabyOn = true;
    this.lullabyStep = 0;
    this.lullabyNextTime = this.ctx.currentTime + 0.1;
    const tick = () => {
      if (!this.lullabyOn || !this.ctx) return;
      const ctx = this.ctx;
      while (this.lullabyNextTime < ctx.currentTime + 0.4) {
        this.scheduleLullabyNote(this.lullabyStep, this.lullabyNextTime);
        this.lullabyNextTime += this.lullabyTempo;
        this.lullabyStep = (this.lullabyStep + 1) % LULLABY_MELODY.length;
      }
      this.lullabyTimer = window.setTimeout(tick, 90);
    };
    tick();
  }

  private scheduleLullabyNote(step: number, time: number) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const note = LULLABY_MELODY[step];
    if (note === null) return;
    // Slight, unstable pitch drift: the mechanism is old.
    const drift = (Math.random() - 0.5) * 14;
    const freq = midiToFreq(note) * (1 + (Math.random() - 0.5) * 0.004);

    // Music-box tine: sine + fast-decaying harmonic.
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = freq;
    o.detune.value = drift;
    const o2 = ctx.createOscillator();
    o2.type = "sine";
    o2.frequency.value = freq * 2.01;
    const g = ctx.createGain();
    const g2 = ctx.createGain();
    const dur = this.lullabyTempo * 2.6;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.17, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    g2.gain.setValueAtTime(0.0001, time);
    g2.gain.exponentialRampToValueAtTime(0.05, time + 0.004);
    g2.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.45);
    const p = ctx.createStereoPanner();
    p.pan.value = Math.sin(step * 0.3) * 0.35;
    o.connect(g).connect(p).connect(this.musicBus);
    o2.connect(g2).connect(p);
    o.start(time);
    o.stop(time + dur + 0.05);
    o2.start(time);
    o2.stop(time + dur + 0.05);

    // Comb-teeth click that the mechanism makes between notes.
    if (step % 4 === 0) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const nf = ctx.createBiquadFilter();
      nf.type = "bandpass";
      nf.frequency.value = 3200;
      nf.Q.value = 4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.03, time);
      ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
      n.connect(nf).connect(ng).connect(this.musicBus);
      n.start(time);
      n.stop(time + 0.08);
    }
  }

  setLullabyTempo(t: number) {
    this.lullabyTempo = t;
  }

  stopLullaby() {
    this.lullabyOn = false;
    if (this.lullabyTimer) window.clearTimeout(this.lullabyTimer);
    this.lullabyTimer = null;
  }

  /** Tape hiss used on the title card. */
  titleDrone() {
    if (!this.ctx) return;
    this.tone({ freq: 55, dur: 8, type: "sine", gain: 0.1, attack: 2.5, glideTo: 52 });
    this.burst({ dur: 6, type: "lowpass", freq: 260, gain: 0.1 });
  }

  stopAll() {
    this.stopLullaby();
    this.stopStatic();
    this.stopHeartbeat();
    this.setAmbienceLevel(0.55);
  }

  /** Tear everything down (used when returning to the title screen). */
  hardReset() {
    this.stopAll();
    if (this.ambNodes.length && this.ctx) {
      for (const n of this.ambNodes) {
        try {
          (n as OscillatorNode).stop?.();
        } catch {
          /* noop */
        }
      }
      this.ambNodes = [];
    }
  }
}

export const audio = new AudioEngine();
export { LULLABY_SCALE };
