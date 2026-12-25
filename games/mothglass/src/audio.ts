export class AudioBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambient: GainNode | null = null;
  private fan: OscillatorNode | null = null;
  private drone: OscillatorNode | null = null;

  muted = false;
  started = false;

  async start(): Promise<void> {
    if (this.started) {
      await this.ctx?.resume();
      return;
    }
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.7;
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    this.started = true;
    this.startAmbience();
    await ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.03);
    }
  }

  private startAmbience(): void {
    if (!this.ctx || !this.master) return;
    const ambient = this.ctx.createGain();
    ambient.gain.value = 0.08;
    ambient.connect(this.master);
    this.ambient = ambient;

    const drone = this.ctx.createOscillator();
    drone.type = "sine";
    drone.frequency.value = 46;
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.5;
    drone.connect(droneGain);
    droneGain.connect(ambient);
    drone.start();
    this.drone = drone;
    void this.drone;

    const fan = this.ctx.createOscillator();
    fan.type = "sawtooth";
    fan.frequency.value = 78;
    const fanFilter = this.ctx.createBiquadFilter();
    fanFilter.type = "lowpass";
    fanFilter.frequency.value = 240;
    const fanGain = this.ctx.createGain();
    fanGain.gain.value = 0.12;
    fan.connect(fanFilter);
    fanFilter.connect(fanGain);
    fanGain.connect(ambient);
    fan.start();
    this.fan = fan;
    void this.fan;

    this.noiseBed(ambient, 0.03, 800);
  }

  setOfficeTone(power: number, cameraUp: boolean, blackout: boolean): void {
    if (!this.ambient || !this.ctx) return;
    const target = blackout ? 0.02 : cameraUp ? 0.05 : 0.09;
    this.ambient.gain.setTargetAtTime(target * (power <= 0 ? 0.4 : 1), this.ctx.currentTime, 0.08);
  }

  click(): void {
    this.blip(420, 0.04, 0.05, "square");
  }

  door(closed: boolean): void {
    this.thump(closed ? 70 : 90, 0.18, 0.22);
    this.noiseBurst(0.12, closed ? 0.18 : 0.12, 600);
  }

  light(): void {
    this.blip(180, 0.05, 0.04, "triangle");
    this.noiseBurst(0.08, 0.05, 1800);
  }

  camera(): void {
    this.noiseBurst(0.2, 0.16, 2400);
    this.blip(90, 0.08, 0.05, "sawtooth");
  }

  footstep(): void {
    this.thump(55, 0.12, 0.12);
  }

  snip(): void {
    this.blip(1400, 0.03, 0.04, "square");
    this.blip(900, 0.04, 0.03, "triangle");
  }

  hourChime(): void {
    this.blip(523, 0.4, 0.08, "sine");
    setTimeout(() => this.blip(659, 0.5, 0.07, "sine"), 180);
  }

  sixAm(): void {
    const notes = [392, 523, 659, 784, 659, 523];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, 0.45, 0.1, "sine"), i * 220));
  }

  phone(): void {
    this.blip(880, 0.12, 0.06, "square");
    setTimeout(() => this.blip(880, 0.12, 0.06, "square"), 220);
  }

  powerDown(): void {
    this.sweep(180, 40, 1.4, 0.12);
    this.noiseBurst(1.2, 0.1, 400);
  }

  musicBox(): void {
    const notes = [659, 587, 523, 494, 523, 587];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, 0.28, 0.06, "triangle"), i * 260));
  }

  jumpscare(): void {
    this.noiseBurst(0.7, 0.45, 1800);
    this.sweep(800, 90, 0.7, 0.22);
    this.thump(40, 0.5, 0.3);
  }

  flicker(): void {
    this.noiseBurst(0.08, 0.06, 3000);
  }

  private blip(
    freq: number,
    dur: number,
    gain: number,
    type: OscillatorType,
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + dur);
  }

  private thump(freq: number, dur: number, gain: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + dur);
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + dur);
  }

  private sweep(from: number, to: number, dur: number, gain: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = from;
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), this.ctx.currentTime + dur);
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + dur);
  }

  private noiseBurst(dur: number, gain: number, cutoff: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start();
  }

  private noiseBed(dest: AudioNode, gain: number, cutoff: number): void {
    if (!this.ctx) return;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start();
  }
}
