import { AnimatronicId, DoorSide, GameEvent } from './types';

// Haunting minor-key celestial music box notes (Hz) for Orion's power-outage melody
const BLACKOUT_MELODY = [
  523.25, 622.25, 783.99, 739.99, 622.25, 587.33, 493.88, 523.25,
  622.25, 783.99, 932.33, 830.61, 783.99, 622.25, 587.33, 523.25,
];

// Orrery chime wind-up scale (D harmonic minor)
const CHIME_SCALE = [440, 466.16, 523.25, 587.33, 659.25, 698.46, 830.61, 880];

export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private fanGain: GainNode | null = null;
  private fanOsc: OscillatorNode | null = null;
  private lightHumGain: GainNode | null = null;
  private camWhineGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private volume = 0.75;
  private runningAmbient = false;
  private chimeNoteStep = 0;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.5);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public startAmbient(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.runningAmbient) return;
    this.runningAmbient = true;

    const now = this.ctx.currentTime;

    // 1. Deep observatory sub-drone
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.setValueAtTime(0.001, now);
    this.ambientGain.gain.exponentialRampToValueAtTime(0.16, now + 1.5);
    this.ambientGain.connect(this.masterGain);

    const sub1 = this.ctx.createOscillator();
    sub1.type = 'sine';
    sub1.frequency.value = 46;
    const sub2 = this.ctx.createOscillator();
    sub2.type = 'triangle';
    sub2.frequency.value = 69.5;
    const subFilter = this.ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 110;
    sub1.connect(subFilter);
    sub2.connect(subFilter);
    subFilter.connect(this.ambientGain);
    sub1.start(now);
    sub2.start(now);

    // Distant HVAC wind noise
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 210;
    windFilter.Q.value = 1.6;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.08;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambientGain);
    windSrc.start(now);

    // 2. Office brass desk fan hum (can spin down during blackout!)
    this.fanGain = this.ctx.createGain();
    this.fanGain.gain.value = 0.055;
    this.fanGain.connect(this.masterGain);

    this.fanOsc = this.ctx.createOscillator();
    this.fanOsc.type = 'sawtooth';
    this.fanOsc.frequency.value = 98;
    const fanFilter = this.ctx.createBiquadFilter();
    fanFilter.type = 'lowpass';
    fanFilter.frequency.value = 240;
    this.fanOsc.connect(fanFilter);
    fanFilter.connect(this.fanGain);
    this.fanOsc.start(now);

    // 3. Fluorescent hall light buzz (modulated dynamically)
    this.lightHumGain = this.ctx.createGain();
    this.lightHumGain.gain.value = 0;
    this.lightHumGain.connect(this.masterGain);
    const buzzOsc = this.ctx.createOscillator();
    buzzOsc.type = 'sawtooth';
    buzzOsc.frequency.value = 120;
    const buzzFilter = this.ctx.createBiquadFilter();
    buzzFilter.type = 'bandpass';
    buzzFilter.frequency.value = 360;
    buzzFilter.Q.value = 3;
    buzzOsc.connect(buzzFilter);
    buzzFilter.connect(this.lightHumGain);
    buzzOsc.start(now);

    // 4. CRT camera monitor whine
    this.camWhineGain = this.ctx.createGain();
    this.camWhineGain.gain.value = 0;
    this.camWhineGain.connect(this.masterGain);
    const crtNoise = this.ctx.createBufferSource();
    crtNoise.buffer = this.noiseBuffer;
    crtNoise.loop = true;
    const crtFilter = this.ctx.createBiquadFilter();
    crtFilter.type = 'bandpass';
    crtFilter.frequency.value = 2200;
    crtFilter.Q.value = 0.9;
    crtNoise.connect(crtFilter);
    crtFilter.connect(this.camWhineGain);
    crtNoise.start(now);
  }

  public stopAmbient(): void {
    if (!this.ctx || !this.runningAmbient) return;
    const now = this.ctx.currentTime;
    if (this.ambientGain) this.ambientGain.gain.setTargetAtTime(0, now, 0.2);
    if (this.fanGain) this.fanGain.gain.setTargetAtTime(0, now, 0.2);
    if (this.lightHumGain) this.lightHumGain.gain.setTargetAtTime(0, now, 0.05);
    if (this.camWhineGain) this.camWhineGain.gain.setTargetAtTime(0, now, 0.05);
  }

  public updateContinuousState(opts: {
    playing: boolean;
    blackout: boolean;
    anyLightOn: boolean;
    monitorOpen: boolean;
    paused: boolean;
  }): void {
    if (!this.ctx || !this.runningAmbient) return;
    const now = this.ctx.currentTime;

    if (opts.paused || (!opts.playing && !opts.blackout)) {
      this.ambientGain?.gain.setTargetAtTime(0.03, now, 0.15);
      this.fanGain?.gain.setTargetAtTime(0, now, 0.15);
      this.lightHumGain?.gain.setTargetAtTime(0, now, 0.05);
      this.camWhineGain?.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    if (opts.blackout) {
      this.ambientGain?.gain.setTargetAtTime(0.05, now, 0.4);
      this.fanGain?.gain.setTargetAtTime(0, now, 0.5);
      this.fanOsc?.frequency.setTargetAtTime(28, now, 0.8);
      this.lightHumGain?.gain.setTargetAtTime(0, now, 0.04);
      this.camWhineGain?.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    this.ambientGain?.gain.setTargetAtTime(0.16, now, 0.3);
    this.fanGain?.gain.setTargetAtTime(0.055, now, 0.2);
    this.fanOsc?.frequency.setTargetAtTime(98, now, 0.25);
    this.lightHumGain?.gain.setTargetAtTime(opts.anyLightOn ? 0.065 : 0, now, 0.03);
    this.camWhineGain?.gain.setTargetAtTime(opts.monitorOpen ? 0.045 : 0, now, 0.04);
  }

  public handleEvent(event: GameEvent): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;

    switch (event.type) {
      case 'door_toggle':
        this.playDoorSlam(event.side, event.closed);
        break;
      case 'vent_toggle':
        this.playVentSeal(event.closed);
        break;
      case 'light_toggle':
        this.playLightClick(event.side, event.on);
        break;
      case 'monitor_toggle':
        this.playMonitorFlip(event.open);
        break;
      case 'camera_switch':
        this.playCameraBlip();
        break;
      case 'camera_static':
        this.playStaticBurst(0.45, 0.24);
        break;
      case 'footstep':
        this.playFootstep(event.side, event.intensity);
        break;
      case 'wing_flutter':
        this.playWingFlutter(event.side, event.intensity);
        break;
      case 'door_spotted':
        this.playWindowSting(event.side, event.animatronic);
        break;
      case 'door_repel':
        this.playDoorRepel(event.side);
        break;
      case 'vent_scrape':
        this.playVentScrape();
        break;
      case 'vent_repel':
        this.playVentRepel();
        break;
      case 'chime_note':
        this.playChimeNote(event.tension);
        break;
      case 'chime_warning':
        this.playChimeWarning();
        break;
      case 'eclipse_appear':
        this.playEclipseDrone();
        break;
      case 'eclipse_banish':
        this.playStaticBurst(0.18, 0.16);
        break;
      case 'ambient_sting':
        this.playAmbientSting(event.kind);
        break;
      case 'bobblehead_honk':
        this.playBobbleheadHonk();
        break;
      case 'secret_chime':
        this.playSecretChime();
        break;
      case 'hour_change':
        this.playHourChime(event.hour);
        break;
      case 'power_outage':
        this.playPowerOutage();
        break;
      case 'blackout_eyes':
        this.playAmbientSting('tick');
        break;
      case 'blackout_note':
        this.playBlackoutMusicBoxNote(event.noteIndex);
        break;
      case 'blackout_silence':
        // Intentional eerie dead silence before strike
        break;
      case 'jumpscare_start':
        this.playJumpscare(event.attacker);
        break;
      case 'victory':
        this.playSixAMChimes();
        break;
    }
  }

  public playTapeCue(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Brief analog answering machine beep + tape click
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  private createPanner(side: DoorSide | 'center'): StereoPannerNode | GainNode {
    if (!this.ctx || !this.masterGain) {
      throw new Error('AudioContext not ready');
    }
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = side === 'left' ? -0.78 : side === 'right' ? 0.78 : 0;
      panner.connect(this.masterGain);
      return panner;
    }
    const g = this.ctx.createGain();
    g.connect(this.masterGain);
    return g;
  }

  private playDoorSlam(side: DoorSide, closed: boolean): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner(side);

    // Low metallic thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(closed ? 145 : 85, now);
    osc.frequency.exponentialRampToValueAtTime(closed ? 32 : 120, now + 0.24);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.3);

    // Hydraulic hiss + clank
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = closed ? 520 : 1200;
    filter.Q.value = 1.4;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(closed ? 0.35 : 0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now);
    noise.stop(now + 0.26);
  }

  private playVentSeal(closed: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner('center');
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(closed ? 220 : 160, now);
    osc.frequency.exponentialRampToValueAtTime(closed ? 64 : 260, now + 0.18);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 720;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  private playLightClick(side: DoorSide, on: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner(side);
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 1600 : 900, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.035);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  private playMonitorFlip(open: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner('center');
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(open ? 190 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(open ? 480 : 140, now + 0.14);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.17);
    this.playStaticBurst(0.1, 0.12);
  }

  private playCameraBlip(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner('center');
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.setValueAtTime(840, now + 0.035);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.085);
    this.playStaticBurst(0.08, 0.1);
  }

  private playStaticBurst(duration: number, level: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600;
    filter.Q.value = 0.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 1.2, duration);
  }

  private playFootstep(side: DoorSide, intensity: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner(side);
    // Double heavy brass step
    [0, 0.24].forEach((offset, idx) => {
      if (!this.ctx) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 92 : 76, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.16);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28 * intensity, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  private playWingFlutter(side: DoorSide, intensity: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner(side);
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.065;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800 + i * 240;
      filter.Q.value = 3.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18 * intensity, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.start(t, Math.random(), 0.06);
    }
  }

  private playWindowSting(side: DoorSide, animatronic: 'orion' | 'vesper'): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner(side);
    // Classic FNAF window discovery brass/string horror sting!
    const freqs = animatronic === 'orion' ? [110, 116.54, 233.08] : [293.66, 311.13, 622.25];
    freqs.forEach((f) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + 0.7);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1900, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.75);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.8);
    });
  }

  private playDoorRepel(side: DoorSide): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner(side);
    // Heavy knock against closed steel door followed by retreating step
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.15);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  private playVentScrape(): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner('center');
    // Metallic rattling in the ceiling duct!
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.14;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750 + i * 320, t);
      filter.Q.value = 6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.start(t, Math.random(), 0.14);
    }
  }

  private playVentRepel(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner('center');
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.24);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  private playChimeNote(tension: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const idx = this.chimeNoteStep % CHIME_SCALE.length;
    this.chimeNoteStep++;
    const baseFreq = CHIME_SCALE[idx] * (0.94 + (tension / 100) * 0.08);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseFreq * 2, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.36);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.38);
    osc2.stop(now + 0.38);
  }

  private playChimeWarning(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Ominous clockwork double-tick warning
    [0, 0.22].forEach((offset, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 520 : 390, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  private playEclipseDrone(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Unsettling low warbling sub-chord
    [55, 58.27, 110.5].forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.45);
    });
  }

  private playAmbientSting(kind: 'bell' | 'clang' | 'whisper' | 'tick'): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (kind === 'bell') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(311.13, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 2.2);
    } else if (kind === 'clang') {
      const out = this.createPanner(Math.random() < 0.5 ? 'left' : 'right');
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.5);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 440;
      filter.Q.value = 8;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.7);
    } else if (kind === 'whisper') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1200, now);
      filter.frequency.linearRampToValueAtTime(650, now + 0.9);
      filter.Q.value = 9;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, Math.random(), 1.05);
    } else {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1250, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  }

  private playBobbleheadHonk(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Iconic FNAF Freddy-nose squeak homage!
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  private playSecretChime(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.7);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  private playHourChime(hour: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220 + hour * 22, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.4);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.45);
  }

  private playPowerOutage(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Heavy breaker trip + downward turbine power-down sweep
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 1.6);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(80, now + 1.6);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.75);
  }

  private playBlackoutMusicBoxNote(noteIndex: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const out = this.createPanner('left');
    const freq = BLACKOUT_MELODY[noteIndex % BLACKOUT_MELODY.length];
    // Slightly detuned creepy music box tines
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.008, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(out);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.7);
    osc2.stop(now + 0.7);
  }

  private playJumpscare(attacker: AnimatronicId): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const duration = 1.45;

    // 1. Brutal sub-bass impact hit
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.55);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.65, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.75);

    // 2. Character-distinct dissonant mechanical shriek cluster
    const profiles: Record<AnimatronicId, number[]> = {
      orion: [285, 311, 592, 875, 1340],
      vesper: [460, 488, 925, 1480, 2180],
      pendulum: [330, 466, 659, 987, 1720],
      eclipse: [95, 138, 212, 415, 790],
    };
    const freqs = profiles[attacker];

    freqs.forEach((base, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.linearRampToValueAtTime(base * (idx % 2 === 0 ? 1.18 : 0.86), now + 0.18);
      osc.frequency.linearRampToValueAtTime(base * 0.96, now + duration);

      // Rapid vibrato/screech LFO
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = attacker === 'vesper' ? 38 : attacker === 'eclipse' ? 16 : 26;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = base * 0.14;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + duration);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.setValueAtTime(0.17, now + duration * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    });

    // 3. Roaring distorted noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = attacker === 'eclipse' ? 750 : 1850;
    filter.Q.value = 0.7;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now, 0, duration);
  }

  private playSixAMChimes(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Iconic Westminster / Observatory 6:00 AM bell sequence + warm dawn triad
    const notes = [
      { f: 659.25, t: 0.0, d: 0.9 },
      { f: 523.25, t: 0.55, d: 0.9 },
      { f: 587.33, t: 1.1, d: 0.9 },
      { f: 392.0, t: 1.65, d: 1.4 },
      { f: 523.25, t: 2.55, d: 2.2 },
      { f: 659.25, t: 2.6, d: 2.2 },
      { f: 783.99, t: 2.65, d: 2.2 },
    ];
    notes.forEach(({ f, t, d }) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + t;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const harmonic = this.ctx.createOscillator();
      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(f * 2, start);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + d);
      osc.connect(gain);
      harmonic.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      harmonic.start(start);
      osc.stop(start + d + 0.05);
      harmonic.stop(start + d + 0.05);
    });
  }
}

export const soundEngine = new HorrorAudioEngine();
