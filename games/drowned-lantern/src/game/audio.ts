import type { SoundName } from './types';

type WebkitWindow = Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };

/**
 * Fully procedural Web Audio soundscape: ocean, foghorns, camera static,
 * servos, metal footsteps and jumpscare stingers. No audio files required.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private drone: OscillatorNode[] = [];
  private fan: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private staticLoop: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private fogTimer = 12;
  private musicTimer = 0;
  private musicStep = 0;
  private volume = 0.8;
  private muted = false;
  private started = false;

  init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.25;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.volume;
    master.connect(compressor);
    compressor.connect(ctx.destination);

    const ambience = ctx.createGain();
    ambience.gain.value = 0.85;
    ambience.connect(master);
    const sfx = ctx.createGain();
    sfx.gain.value = 0.95;
    sfx.connect(master);
    const music = ctx.createGain();
    music.gain.value = 0.7;
    music.connect(master);

    this.master = master;
    this.ambienceGain = ambience;
    this.sfxGain = sfx;
    this.musicGain = music;

    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;

    this.startAmbience();
    this.started = true;
  }

  get isStarted(): boolean {
    return this.started;
  }

  suspend(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.setVolume(this.volume);
  }

  private noise(loop = false): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = loop;
    return src;
  }

  private panner(value: number): StereoPannerNode | GainNode {
    const ctx = this.ctx!;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, value));
      return p;
    }
    return ctx.createGain();
  }

  private startAmbience(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    const oceanGain = ctx.createGain();
    oceanGain.gain.value = 0.09;
    const oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 620;
    const oceanSrc = this.noise(true);
    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(this.ambienceGain!);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.045;
    lfo.connect(lfoGain);
    lfoGain.connect(oceanGain.gain);
    oceanSrc.start(now);
    lfo.start(now);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.022;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windFilter.Q.value = 0.6;
    const windSrc = this.noise(true);
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambienceGain!);
    windSrc.start(now);

    for (const [freq, gainValue] of [
      [41, 0.035],
      [61.7, 0.018],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.value = gainValue;
      osc.connect(gain);
      gain.connect(this.ambienceGain!);
      osc.start(now);
      this.drone.push(osc);
    }

    const fanGain = ctx.createGain();
    fanGain.gain.value = 0;
    const fanFilter = ctx.createBiquadFilter();
    fanFilter.type = 'bandpass';
    fanFilter.frequency.value = 240;
    fanFilter.Q.value = 0.8;
    const fanSrc = this.noise(true);
    fanSrc.connect(fanFilter);
    fanFilter.connect(fanGain);
    fanGain.connect(this.ambienceGain!);
    fanSrc.start(now);
    this.fan = { src: fanSrc, gain: fanGain };

    const staticGain = ctx.createGain();
    staticGain.gain.value = 0;
    const staticFilter = ctx.createBiquadFilter();
    staticFilter.type = 'highpass';
    staticFilter.frequency.value = 1400;
    const staticSrc = this.noise(true);
    staticSrc.connect(staticFilter);
    staticFilter.connect(staticGain);
    staticGain.connect(this.sfxGain!);
    staticSrc.start(now);
    this.staticLoop = { src: staticSrc, gain: staticGain };
  }

  /** Called every frame with the current high-level mix state. */
  update(
    dt: number,
    state: {
      active: boolean;
      cameraUp: boolean;
      powerOut: boolean;
      inMenu: boolean;
      jumpscare: boolean;
    },
  ): void {
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;
    const fanTarget = state.active && !state.powerOut && !state.cameraUp && !state.jumpscare ? 0.05 : 0;
    this.fan?.gain.gain.setTargetAtTime(fanTarget, now, 0.1);
    const staticTarget = state.active && state.cameraUp && !state.powerOut ? 0.05 : 0;
    this.staticLoop?.gain.gain.setTargetAtTime(staticTarget, now, 0.03);
    const ambienceTarget = state.inMenu ? 0.45 : state.powerOut ? 0.55 : 0.85;
    this.ambienceGain?.gain.setTargetAtTime(ambienceTarget, now, 0.5);

    this.fogTimer -= dt;
    if (this.fogTimer <= 0 && !state.jumpscare) {
      this.fogTimer = 18 + Math.random() * 20;
      this.foghorn();
    }

    if (state.powerOut && state.active) {
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        this.musicTimer = 0.42;
        this.musicBoxNote();
      }
    } else {
      this.musicTimer = 0;
    }
  }

  private foghorn(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.7);
    gain.gain.setValueAtTime(0.075, now + 2.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    gain.connect(filter);
    filter.connect(this.ambienceGain!);
    for (const freq of [82.4, 110]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const oscGain = ctx.createGain();
      oscGain.gain.value = freq === 82.4 ? 0.6 : 0.25;
      osc.connect(oscGain);
      oscGain.connect(gain);
      osc.start(now);
      osc.stop(now + 4.3);
    }
  }

  /** An original, slightly detuned eight-note lullaby played during blackouts. */
  private musicBoxNote(): void {
    const ctx = this.ctx!;
    const melody = [0, 3, 7, 8, 7, 3, 1, -2, 0, 3, 7, 10, 8, 7, 3, 1];
    const base = 220;
    const semitone = melody[this.musicStep % melody.length];
    this.musicStep += 1;
    const freq = base * Math.pow(2, semitone / 12);
    const now = ctx.currentTime;
    for (const [mult, level] of [
      [1, 0.055],
      [2.01, 0.018],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * mult;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(level, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
      osc.connect(gain);
      gain.connect(this.musicGain!);
      osc.start(now);
      osc.stop(now + 1.5);
    }
  }

  play(name: SoundName, pan = 0, intensity = 1): void {
    if (!this.ctx || !this.started) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = this.sfxGain!;
    const panner = this.panner(pan);
    panner.connect(out);

    const burst = (duration: number, filterFreq: number, level: number, type: BiquadFilterType = 'lowpass') => {
      const src = this.noise();
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(level, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(panner);
      src.start(now);
      src.stop(now + duration + 0.02);
    };

    const tone = (
      freq: number,
      duration: number,
      level: number,
      type: OscillatorType = 'sine',
      endFreq?: number,
      delay = 0,
    ) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), now + delay + duration);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(level, now + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      osc.connect(gain);
      gain.connect(panner);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.03);
    };

    switch (name) {
      case 'blip':
        tone(660, 0.08, 0.06 * intensity, 'square');
        break;
      case 'light':
        burst(0.04, 4000, 0.12 * intensity, 'highpass');
        tone(120, 0.06, 0.05 * intensity, 'square');
        tone(2400, 0.12, 0.012 * intensity, 'sine');
        break;
      case 'door':
      case 'doorOpen': {
        const closing = name === 'door';
        burst(0.28, 500, 0.24 * intensity);
        tone(closing ? 120 : 160, 0.3, 0.16 * intensity, 'square', closing ? 42 : 90);
        tone(65, 0.4, 0.2 * intensity, 'sine', 35);
        if (closing) burst(0.1, 1800, 0.08 * intensity, 'bandpass');
        break;
      }
      case 'camUp':
        burst(0.18, 5000, 0.13 * intensity, 'highpass');
        tone(330, 0.09, 0.05 * intensity, 'square', 660);
        break;
      case 'camDown':
        burst(0.14, 4200, 0.1 * intensity, 'highpass');
        tone(660, 0.09, 0.05 * intensity, 'square', 220);
        break;
      case 'camSwitch':
        burst(0.13, 6000, 0.16 * intensity, 'highpass');
        tone(180, 0.05, 0.03 * intensity, 'square');
        break;
      case 'footstep':
        burst(0.13, 420, 0.18 * intensity);
        tone(82, 0.14, 0.12 * intensity, 'sine', 44);
        break;
      case 'heavyStep':
        burst(0.22, 300, 0.26 * intensity);
        tone(58, 0.28, 0.22 * intensity, 'sine', 28);
        tone(95, 0.12, 0.08 * intensity, 'square', 40);
        break;
      case 'bang':
        burst(0.5, 700, 0.5 * intensity);
        tone(70, 0.55, 0.32 * intensity, 'square', 25);
        tone(1400, 0.35, 0.08 * intensity, 'sine', 700);
        break;
      case 'toll':
        for (const [mult, level] of [
          [1, 0.11],
          [2.01, 0.05],
          [2.76, 0.025],
        ]) {
          tone(196 * mult, 2.6, level * intensity, 'sine');
        }
        break;
      case 'skitter':
        for (let i = 0; i < 5; i++) {
          const t = now + i * 0.055;
          const src = this.noise();
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 1800 + Math.random() * 1600;
          filter.Q.value = 2;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.07 * intensity, t);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
          src.connect(filter);
          filter.connect(gain);
          gain.connect(panner);
          src.start(t);
          src.stop(t + 0.06);
        }
        break;
      case 'whisper': {
        const src = this.noise();
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1600, now);
        filter.frequency.linearRampToValueAtTime(900, now + 1.2);
        filter.Q.value = 1.4;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.12 * intensity, now + 0.25);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(panner);
        src.start(now);
        src.stop(now + 1.5);
        break;
      }
      case 'sonar':
        tone(920, 0.8, 0.07 * intensity, 'sine');
        tone(690, 1.1, 0.05 * intensity, 'sine', undefined, 0.22);
        tone(46, 1.2, 0.2 * intensity, 'sine', 30);
        break;
      case 'powerDown':
        tone(220, 1.8, 0.16 * intensity, 'sawtooth', 24);
        tone(110, 2.2, 0.18 * intensity, 'square', 20);
        burst(1.1, 900, 0.2 * intensity);
        break;
      case 'jumpscare': {
        const src = this.noise();
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2400, now);
        filter.frequency.exponentialRampToValueAtTime(300, now + 1.05);
        filter.Q.value = 0.7;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.6 * intensity, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(panner);
        src.start(now);
        src.stop(now + 1.15);
        tone(900, 1.0, 0.28 * intensity, 'sawtooth', 70);
        tone(1300, 0.9, 0.2 * intensity, 'square', 90);
        tone(55, 1.1, 0.4 * intensity, 'sine', 25);
        break;
      }
      case 'chime':
        tone(523.25, 2.2, 0.09 * intensity, 'sine');
        tone(659.25, 2.2, 0.08 * intensity, 'sine', undefined, 0.35);
        tone(783.99, 2.6, 0.09 * intensity, 'sine', undefined, 0.7);
        break;
      case 'secret':
        tone(440, 1.4, 0.06 * intensity, 'sine', 880);
        tone(660, 1.6, 0.05 * intensity, 'sine', 1320, 0.15);
        tone(990, 1.8, 0.04 * intensity, 'sine', 1980, 0.3);
        break;
    }
  }
}