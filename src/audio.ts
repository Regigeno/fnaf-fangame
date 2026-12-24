/**
 * MIDNIGHT MENAGERIE — procedural audio engine.
 * Every sound in the game is synthesized at runtime with the Web Audio API:
 * no audio files, no loading, no network. The AudioContext is created lazily
 * on the first user gesture (browser autoplay policy).
 */

type LoopHandle = {
  stop: () => void;
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private volume = 0.9;
  private intentionallySuspended = false;

  private whiteBuf: AudioBuffer | null = null;
  private brownBuf: AudioBuffer | null = null;

  private ambience: LoopHandle | null = null;
  private fan: LoopHandle | null = null;
  private staticLoop: LoopHandle | null = null;
  private lightHumL: LoopHandle | null = null;
  private lightHumR: LoopHandle | null = null;

  private musicBoxTimer: number | null = null;
  private musicBoxPan: number = 0;
  private musicBoxNextTime = 0;
  private musicBoxNote = 0;

  /** Must be called from a user-gesture handler before anything will play. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor: typeof AudioContext =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 6;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      this.whiteBuf = this.makeNoise(2, false);
      this.brownBuf = this.makeNoise(4, true);
    }
    if (this.ctx.state === 'suspended' && !this.intentionallySuspended) void this.ctx.resume();
  }

  get ready(): boolean {
    return this.ctx !== null;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  suspendAll(): void {
    if (this.ctx && this.ctx.state === 'running') {
      this.intentionallySuspended = true;
      void this.ctx.suspend();
    }
  }

  resumeAll(): void {
    this.intentionallySuspended = false;
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  // ---------------------------------------------------------------- utilities

  private makeNoise(seconds: number, brown: boolean): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    if (brown) {
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        data[i] = last * 3.5;
      }
    } else {
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private out(pan: number): AudioNode {
    const ctx = this.ctx!;
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      p.connect(this.master!);
      return p;
    }
    return this.master!;
  }

  private noiseSource(brown: boolean): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = brown ? this.brownBuf : this.whiteBuf;
    src.loop = true;
    return src;
  }

  /** Simple attack/decay envelope on a gain param. */
  private env(g: GainNode, t0: number, peak: number, attack: number, decay: number): void {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  }

  // ------------------------------------------------------------------ loops

  startAmbience(): void {
    if (!this.ctx || this.ambience) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const src = this.noiseSource(true);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    // slow breathing of the room tone
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master!);
    src.start(t);
    lfo.start(t);

    // electrical hum of an old building
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 54;
    const humG = ctx.createGain();
    humG.gain.value = 0.012;
    hum.connect(humG);
    humG.connect(this.master!);
    hum.start(t);
    const hum2 = ctx.createOscillator();
    hum2.type = 'sine';
    hum2.frequency.value = 108.3;
    const hum2G = ctx.createGain();
    hum2G.gain.value = 0.005;
    hum2.connect(hum2G);
    hum2G.connect(this.master!);
    hum2.start(t);

    this.ambience = {
      stop: () => {
        try {
          src.stop();
          lfo.stop();
          hum.stop();
          hum2.stop();
        } catch {
          /* already stopped */
        }
        g.disconnect();
        humG.disconnect();
        hum2G.disconnect();
      },
    };
  }

  stopAmbience(): void {
    this.ambience?.stop();
    this.ambience = null;
  }

  startFan(): void {
    if (!this.ctx || this.fan) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this.noiseSource(false);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 260;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.value = 0.028;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 7.3;
    const lg = ctx.createGain();
    lg.gain.value = 0.008;
    lfo.connect(lg);
    lg.connect(g.gain);
    const hum = ctx.createOscillator();
    hum.type = 'triangle';
    hum.frequency.value = 118;
    const humG = ctx.createGain();
    humG.gain.value = 0.006;
    hum.connect(humG);
    humG.connect(this.master!);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master!);
    src.start(t);
    lfo.start(t);
    hum.start(t);
    this.fan = {
      stop: () => {
        try {
          src.stop();
          lfo.stop();
          hum.stop();
        } catch {
          /* already stopped */
        }
        g.disconnect();
        humG.disconnect();
      },
    };
  }

  stopFan(): void {
    this.fan?.stop();
    this.fan = null;
  }

  setStatic(on: boolean): void {
    if (!this.ctx) return;
    if (on && !this.staticLoop) {
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const src = this.noiseSource(false);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(0.03, t, 0.05);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.master!);
      src.start(t);
      this.staticLoop = {
        stop: () => {
          try {
            src.stop();
          } catch {
            /* already stopped */
          }
          g.disconnect();
        },
      };
    } else if (!on && this.staticLoop) {
      this.staticLoop.stop();
      this.staticLoop = null;
    }
  }

  setLightHum(side: 'left' | 'right', on: boolean): void {
    const cur = side === 'left' ? this.lightHumL : this.lightHumR;
    if (!this.ctx) return;
    if (on && !cur) {
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.value = 119;
      const o2 = ctx.createOscillator();
      o2.type = 'sawtooth';
      o2.frequency.value = 241;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(0.013, t, 0.03);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      o1.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      g.connect(this.out(side === 'left' ? -0.55 : 0.55));
      o1.start(t);
      o2.start(t);
      const handle: LoopHandle = {
        stop: () => {
          try {
            o1.stop();
            o2.stop();
          } catch {
            /* already stopped */
          }
          g.disconnect();
        },
      };
      if (side === 'left') this.lightHumL = handle;
      else this.lightHumR = handle;
    } else if (!on && cur) {
      cur.stop();
      if (side === 'left') this.lightHumL = null;
      else this.lightHumR = null;
    }
  }

  // -------------------------------------------------------------- one-shots

  /** Heavy footstep, panned and attenuated by distance (0 far .. 1 near). */
  footstep(pan: number, near: number, metallic = false): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const vol = 0.05 + 0.3 * near;

    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(72, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.16);
    const og = ctx.createGain();
    this.env(og, t, vol, 0.005, 0.18);
    o.connect(og);
    og.connect(this.out(pan));
    o.start(t);
    o.stop(t + 0.25);

    const n = this.noiseSource(false);
    const nf = ctx.createBiquadFilter();
    nf.type = metallic ? 'highpass' : 'lowpass';
    nf.frequency.value = metallic ? 1800 : 380;
    const ng = ctx.createGain();
    this.env(ng, t, vol * (metallic ? 0.5 : 0.7), 0.002, 0.09);
    n.connect(nf);
    nf.connect(ng);
    ng.connect(this.out(pan));
    n.start(t);
    n.stop(t + 0.15);
  }

  /** Rapid little footsteps — Pip sprinting down a hall. */
  pipSprint(pan: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    for (let i = 0; i < 10; i++) {
      const t = t0 + i * 0.14;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(190 + Math.random() * 60, t);
      o.frequency.exponentialRampToValueAtTime(90, t + 0.06);
      const g = ctx.createGain();
      this.env(g, t, 0.16, 0.003, 0.07);
      o.connect(g);
      g.connect(this.out(pan));
      o.start(t);
      o.stop(t + 0.1);
    }
  }

  bell(pan: number, vol = 0.1): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    for (const [f, v] of [
      [2093, 1],
      [3150, 0.4],
      [4700, 0.15],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * (0.99 + Math.random() * 0.02);
      const g = ctx.createGain();
      this.env(g, t, vol * v, 0.002, 0.5);
      o.connect(g);
      g.connect(this.out(pan));
      o.start(t);
      o.stop(t + 0.6);
    }
  }

  /** Unsettling giggle — warbling triangle that stumbles downward. */
  giggle(pan: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    let t = t0;
    let f = 760;
    for (let i = 0; i < 7; i++) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      o.frequency.linearRampToValueAtTime(f * 0.92, t + 0.06);
      const g = ctx.createGain();
      this.env(g, t, 0.075, 0.008, 0.07);
      const vib = ctx.createOscillator();
      vib.frequency.value = 28;
      const vg = ctx.createGain();
      vg.gain.value = 22;
      vib.connect(vg);
      vg.connect(o.frequency);
      o.connect(g);
      g.connect(this.out(pan));
      o.start(t);
      vib.start(t);
      o.stop(t + 0.1);
      vib.stop(t + 0.1);
      t += 0.085;
      f *= 0.965;
    }
  }

  /** Maestro's metronome tick. */
  tick(pan: number, vol: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(640, t + 0.03);
    const g = ctx.createGain();
    this.env(g, t, vol, 0.001, 0.05);
    o.connect(g);
    g.connect(this.out(pan));
    o.start(t);
    o.stop(t + 0.08);
    const n = this.noiseSource(false);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3000;
    const ng = ctx.createGain();
    this.env(ng, t, vol * 0.5, 0.001, 0.02);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(this.out(pan));
    n.start(t);
    n.stop(t + 0.04);
  }

  door(open: boolean): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // metallic slide / slam
    const n = this.noiseSource(false);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(open ? 300 : 950, t);
    bp.frequency.exponentialRampToValueAtTime(open ? 800 : 160, t + (open ? 0.3 : 0.18));
    const g = ctx.createGain();
    this.env(g, t, open ? 0.14 : 0.34, 0.01, open ? 0.3 : 0.2);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.master!);
    n.start(t);
    n.stop(t + 0.55);
    // thud
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(64, t + (open ? 0.18 : 0.02));
    o.frequency.exponentialRampToValueAtTime(34, t + 0.4);
    const og = ctx.createGain();
    this.env(og, t + (open ? 0.18 : 0.02), open ? 0.16 : 0.4, 0.004, 0.32);
    o.connect(og);
    og.connect(this.master!);
    o.start(t);
    o.stop(t + 0.6);
  }

  /** Pip banging on a closed door. */
  bang(pan: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = t0 + i * 0.22;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(58, t);
      o.frequency.exponentialRampToValueAtTime(30, t + 0.3);
      const g = ctx.createGain();
      this.env(g, t, 0.42, 0.003, 0.3);
      o.connect(g);
      g.connect(this.out(pan));
      o.start(t);
      o.stop(t + 0.4);
      const n = this.noiseSource(false);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 220;
      bp.Q.value = 0.8;
      const ng = ctx.createGain();
      this.env(ng, t, 0.3, 0.002, 0.16);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.out(pan));
      n.start(t);
      n.stop(t + 0.25);
    }
  }

  camOpen(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(1350, t);
    o.frequency.setValueAtTime(900, t + 0.05);
    const g = ctx.createGain();
    this.env(g, t, 0.05, 0.002, 0.07);
    o.connect(g);
    g.connect(this.master!);
    o.start(t);
    o.stop(t + 0.1);
    const n = this.noiseSource(false);
    const ng = ctx.createGain();
    this.env(ng, t, 0.09, 0.002, 0.12);
    n.connect(ng);
    ng.connect(this.master!);
    n.start(t);
    n.stop(t + 0.18);
  }

  camSwitch(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = this.noiseSource(false);
    const g = ctx.createGain();
    this.env(g, t, 0.07, 0.001, 0.06);
    n.connect(g);
    g.connect(this.master!);
    n.start(t);
    n.stop(t + 0.1);
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = 1100;
    const og = ctx.createGain();
    this.env(og, t + 0.01, 0.025, 0.001, 0.03);
    o.connect(og);
    og.connect(this.master!);
    o.start(t);
    o.stop(t + 0.06);
  }

  /** Creaking old building. */
  creak(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const f = 140 + Math.random() * 180;
    o.frequency.setValueAtTime(f, t);
    o.frequency.linearRampToValueAtTime(f * (0.6 + Math.random() * 0.7), t + 0.7);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f * 2;
    bp.Q.value = 8;
    const g = ctx.createGain();
    this.env(g, t, 0.022, 0.15, 0.6);
    o.connect(bp);
    bp.connect(g);
    g.connect(this.out(Math.random() * 1.6 - 0.8));
    o.start(t);
    o.stop(t + 0.9);
  }

  whisper(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = this.noiseSource(false);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 6;
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.linearRampToValueAtTime(1400, t + 0.5);
    bp.frequency.linearRampToValueAtTime(700, t + 1.1);
    const g = ctx.createGain();
    this.env(g, t, 0.05, 0.3, 0.9);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.out(Math.random() * 1.2 - 0.6));
    n.start(t);
    n.stop(t + 1.3);
  }

  /** Power failure — everything winds down. */
  powerDown(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(24, t + 0.9);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 800;
    const g = ctx.createGain();
    this.env(g, t, 0.16, 0.01, 0.9);
    o.connect(lp);
    lp.connect(g);
    g.connect(this.master!);
    o.start(t);
    o.stop(t + 1.0);
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(46, t + 0.85);
    const g2 = ctx.createGain();
    this.env(g2, t + 0.85, 0.3, 0.005, 0.5);
    o2.connect(g2);
    g2.connect(this.master!);
    o2.start(t + 0.85);
    o2.stop(t + 1.5);
  }

  /** Dread swell for very close calls. */
  stinger(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    for (const det of [0, 7, -5]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 92 + det;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(200, t);
      lp.frequency.exponentialRampToValueAtTime(900, t + 0.5);
      const g = ctx.createGain();
      this.env(g, t, 0.09, 0.25, 0.45);
      o.connect(lp);
      lp.connect(g);
      g.connect(this.master!);
      o.start(t);
      o.stop(t + 0.8);
    }
  }

  /** The jumpscare. Different character per killer. */
  jumpscare(who: 'vesper' | 'brass' | 'maestro' | 'pip'): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 512) - 1;
      curve[i] = Math.tanh(x * 4);
    }
    shaper.curve = curve;
    const outG = ctx.createGain();
    outG.gain.setValueAtTime(0.9, t);
    outG.gain.setValueAtTime(0.9, t + 0.9);
    outG.gain.linearRampToValueAtTime(0.0001, t + 1.25);
    shaper.connect(outG);
    outG.connect(this.master!);

    const base = who === 'brass' ? 110 : who === 'pip' ? 320 : who === 'maestro' ? 200 : 165;

    // diving scream cluster
    for (const det of [1, 1.02, 0.985, 1.5]) {
      const o = ctx.createOscillator();
      o.type = who === 'brass' ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(base * 5.2 * det, t);
      o.frequency.exponentialRampToValueAtTime(base * 0.9 * det, t + 0.85);
      const g = ctx.createGain();
      g.gain.value = 0.22;
      o.connect(g);
      g.connect(shaper);
      o.start(t);
      o.stop(t + 1.2);
    }
    // vibrato shriek on top
    const shriek = ctx.createOscillator();
    shriek.type = 'sawtooth';
    shriek.frequency.setValueAtTime(base * 7.5, t);
    shriek.frequency.exponentialRampToValueAtTime(base * 2.4, t + 1.0);
    const vib = ctx.createOscillator();
    vib.frequency.value = 31;
    const vg = ctx.createGain();
    vg.gain.value = 130;
    vib.connect(vg);
    vg.connect(shriek.frequency);
    const sg = ctx.createGain();
    sg.gain.value = 0.16;
    shriek.connect(sg);
    sg.connect(shaper);
    shriek.start(t);
    shriek.stop(t + 1.2);
    vib.start(t);
    vib.stop(t + 1.2);
    // noise blast
    const n = this.noiseSource(false);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.5, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    n.connect(ng);
    ng.connect(shaper);
    n.start(t);
    n.stop(t + 1.1);
    // sub boom
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(52, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + 0.9);
    const subg = ctx.createGain();
    subg.gain.setValueAtTime(0.55, t);
    subg.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    sub.connect(subg);
    subg.connect(this.master!);
    sub.start(t);
    sub.stop(t + 1.1);

    if (who === 'pip') {
      for (let i = 0; i < 6; i++) this.bell(Math.random() * 2 - 1, 0.14);
    }
    if (who === 'brass') {
      const m = ctx.createOscillator();
      m.type = 'square';
      m.frequency.setValueAtTime(830, t);
      m.frequency.exponentialRampToValueAtTime(190, t + 0.7);
      const mg = ctx.createGain();
      this.env(mg, t, 0.2, 0.005, 0.7);
      m.connect(mg);
      mg.connect(this.master!);
      m.start(t);
      m.stop(t + 0.8);
    }
  }

  /** Soft low bell marking each passing hour. */
  hourChime(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    for (const [f, v] of [
      [196, 1],
      [392, 0.35],
      [588, 0.12],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      this.env(g, t, 0.05 * v, 0.01, 2.2);
      o.connect(g);
      g.connect(this.master!);
      o.start(t);
      o.stop(t + 2.5);
    }
  }

  /** 6 AM — the shift is over. Bells and a warm swell. */
  chime6am(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const t = t0 + i * 0.42;
      for (const [mult, v] of [
        [1, 1],
        [2.76, 0.3],
        [5.4, 0.08],
      ] as const) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f * mult;
        const g = ctx.createGain();
        this.env(g, t, 0.12 * v, 0.008, 1.6);
        o.connect(g);
        g.connect(this.master!);
        o.start(t);
        o.stop(t + 1.8);
      }
    });
    // gentle swell like distant morning traffic and relief
    const n = this.noiseSource(true);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.06, t0 + 2.2);
    g.gain.linearRampToValueAtTime(0.0001, t0 + 5.5);
    n.connect(lp);
    lp.connect(g);
    g.connect(this.master!);
    n.start(t0);
    n.stop(t0 + 5.8);
  }

  /** Typewriter key click for memos. */
  typeKey(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = this.noiseSource(false);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2400;
    const g = ctx.createGain();
    this.env(g, t, 0.05, 0.001, 0.025);
    n.connect(hp);
    hp.connect(g);
    g.connect(this.master!);
    n.start(t);
    n.stop(t + 0.05);
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = 420 + Math.random() * 160;
    const og = ctx.createGain();
    this.env(og, t, 0.02, 0.001, 0.02);
    o.connect(og);
    og.connect(this.master!);
    o.start(t);
    o.stop(t + 0.04);
  }

  /** Camera glitch burst — used for the rare all-cams anomaly. */
  glitch(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = this.noiseSource(false);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    n.connect(g);
    g.connect(this.master!);
    n.start(t);
    n.stop(t + 0.4);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(60, t);
    o.frequency.setValueAtTime(1900, t + 0.08);
    o.frequency.setValueAtTime(90, t + 0.2);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.06, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(og);
    og.connect(this.master!);
    o.start(t);
    o.stop(t + 0.35);
  }

  // -------------------------------------------------------------- music box

  /**
   * Madame Vesper's music box — a haunted waltz in E minor.
   * Used when the power dies (and faintly, from her cabinet).
   */
  startMusicBox(pan: number): void {
    if (!this.ctx || this.musicBoxTimer !== null) return;
    this.musicBoxPan = pan;
    this.musicBoxNote = 0;
    this.musicBoxNextTime = this.ctx.currentTime + 0.1;
    // E minor waltz: [freq, beats]
    const E5 = 659.26,
      G5 = 783.99,
      B5 = 987.77,
      C6 = 1046.5,
      D6 = 1174.7,
      E6 = 1318.5,
      Fs5 = 739.99,
      A5 = 880;
    this.musicBoxMelody = [
      [E5, 1], [B5, 1], [G5, 1],
      [E5, 1], [B5, 1], [G5, 1],
      [E5, 1], [C6, 1], [A5, 1],
      [Fs5, 1], [B5, 1], [Fs5, 1],
      [G5, 1], [B5, 1], [E6, 1],
      [D6, 1], [B5, 1], [G5, 1],
      [C6, 1], [B5, 1], [A5, 1],
      [G5, 1], [Fs5, 1], [E5, 1],
      [E5, 1], [G5, 1], [B5, 1],
      [E6, 1], [D6, 1], [B5, 1],
      [C6, 1], [A5, 1], [Fs5, 1],
      [E5, 3],
    ];
    const beat = 0.42;
    const scheduleAhead = 0.5;
    this.musicBoxTimer = window.setInterval(() => {
      if (!this.ctx) return;
      while (this.musicBoxNextTime < this.ctx.currentTime + scheduleAhead) {
        const [f, beats] = this.musicBoxMelody[this.musicBoxNote];
        this.musicBoxPluck(f, this.musicBoxNextTime);
        if (this.musicBoxNote % 3 === 0) {
          // soft low accompaniment on downbeats
          this.musicBoxPluck(f / 4, this.musicBoxNextTime, 0.35);
        }
        this.musicBoxNextTime += beats * beat;
        this.musicBoxNote = (this.musicBoxNote + 1) % this.musicBoxMelody.length;
      }
    }, 120);
  }

  private musicBoxMelody: [number, number][] = [];

  private musicBoxPluck(freq: number, when: number, volMul = 1): void {
    const ctx = this.ctx!;
    const dest = this.out(this.musicBoxPan);
    for (const [mult, v] of [
      [1, 1],
      [4.2, 0.25],
      [6.8, 0.08],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * mult * (0.999 + Math.random() * 0.002);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.075 * v * volMul, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 1.1);
      o.connect(g);
      g.connect(dest);
      o.start(when);
      o.stop(when + 1.2);
    }
  }

  stopMusicBox(): void {
    if (this.musicBoxTimer !== null) {
      window.clearInterval(this.musicBoxTimer);
      this.musicBoxTimer = null;
    }
  }

  isMusicBoxPlaying(): boolean {
    return this.musicBoxTimer !== null;
  }

  /** UI click for menu buttons. */
  uiClick(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(660, t);
    o.frequency.exponentialRampToValueAtTime(440, t + 0.06);
    const g = ctx.createGain();
    this.env(g, t, 0.06, 0.002, 0.08);
    o.connect(g);
    g.connect(this.master!);
    o.start(t);
    o.stop(t + 0.12);
  }

  /** Low ominous drone hit for menu selection / screen transitions. */
  uiSelect(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(65, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.5);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 300;
    const g = ctx.createGain();
    this.env(g, t, 0.14, 0.02, 0.5);
    o.connect(lp);
    lp.connect(g);
    g.connect(this.master!);
    o.start(t);
    o.stop(t + 0.6);
  }
}

export const Sound = new AudioEngine();
