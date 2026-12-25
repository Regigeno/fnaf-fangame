import { SOUNDS, type SoundName } from './synth';
import { LINES, type LineId } from '../game/script';

export interface PlayOptions {
  gain?: number;
  pan?: number;
  rate?: number;
  delay?: number;
  /** Low-pass cutoff in Hz; how much building is between you and the sound. */
  muffle?: number;
  /** 0..1 send to the reverb. */
  room?: number;
}

type VoiceStyle = 'phone' | 'whisper' | 'child' | 'hall';

const OPEN = 18000;

/** A looping sound whose level, position and muffling can be steered. */
export class Loop {
  private readonly src: AudioBufferSourceNode;
  private readonly g: GainNode;
  private readonly p: StereoPannerNode;
  private readonly f: BiquadFilterNode;
  private readonly send: GainNode;

  constructor(private readonly ctx: AudioContext, buffer: AudioBuffer, out: AudioNode, reverb: AudioNode) {
    this.src = ctx.createBufferSource();
    this.src.buffer = buffer;
    this.src.loop = true;
    this.g = ctx.createGain();
    this.g.gain.value = 0;
    this.p = ctx.createStereoPanner();
    this.f = ctx.createBiquadFilter();
    this.f.type = 'lowpass';
    this.f.frequency.value = OPEN;
    this.send = ctx.createGain();
    this.send.gain.value = 0;
    this.src.connect(this.f).connect(this.g).connect(this.p).connect(out);
    this.g.connect(this.send).connect(reverb);
    this.src.start();
  }

  set(gain: number, o: { pan?: number; muffle?: number; rate?: number; room?: number; time?: number } = {}): void {
    const t = this.ctx.currentTime, k = (o.time ?? 0.25) / 3;
    this.g.gain.setTargetAtTime(gain, t, k);
    if (o.pan !== undefined) this.p.pan.setTargetAtTime(o.pan, t, k);
    if (o.muffle !== undefined) this.f.frequency.setTargetAtTime(o.muffle, t, k);
    if (o.rate !== undefined) this.src.playbackRate.setTargetAtTime(o.rate, t, k);
    if (o.room !== undefined) this.send.gain.setTargetAtTime(o.room, t, k);
  }
}

export class AudioEngine {
  readonly ctx = new AudioContext();
  private readonly master = this.ctx.createGain();
  private readonly bus = this.ctx.createGain();
  private readonly reverb = this.ctx.createConvolver();
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly voices = new Map<LineId, AudioBuffer>();
  private readonly loops = new Map<SoundName, Loop>();
  private readonly live = new Set<AudioScheduledSourceNode>();
  private speaking: AudioBufferSourceNode | null = null;

  constructor() {
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 4;
    limiter.ratio.value = 16;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    this.bus.connect(this.master);
    this.reverb.connect(this.bus);
    this.master.connect(limiter).connect(this.ctx.destination);
    this.reverb.buffer = this.impulse(2.8);
  }

  private impulse(seconds: number): AudioBuffer {
    const n = Math.floor(seconds * this.ctx.sampleRate);
    const b = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        // The tail darkens as it decays, like a hall full of curtains.
        y += (Math.random() * 2 - 1 - y) * (0.55 * (1 - t) ** 2 + 0.05);
        d[i] = y * (1 - t) ** 3.2 * 0.5;
      }
    }
    return b;
  }

  async load(progress: (p: number) => void): Promise<void> {
    const names = Object.keys(SOUNDS) as SoundName[];
    for (const [i, name] of names.entries()) {
      const s = SOUNDS[name]();
      const b = this.ctx.createBuffer(1, s.data.length, s.rate);
      b.getChannelData(0).set(s.data);
      this.buffers.set(name, b);
      progress((i + 1) / names.length);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  /** Voices stream in behind the title screen. A missing file only costs the voice; captions still run. */
  async loadVoices(): Promise<void> {
    await Promise.all((Object.keys(LINES) as LineId[]).map(async (id) => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}voice/${id}.mp3`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        this.voices.set(id, await this.ctx.decodeAudioData(await res.arrayBuffer()));
      } catch (e) {
        console.warn(`voice line ${id} unavailable`, e);
      }
    }));
  }

  unlock(): void {
    if (this.ctx.state !== 'running') void this.ctx.resume();
  }

  setVolume(v: number): void {
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
  }

  suspend(paused: boolean): void {
    void (paused ? this.ctx.suspend() : this.ctx.resume());
  }

  play(name: SoundName, o: PlayOptions = {}): void {
    const buffer = this.buffers.get(name);
    if (!buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = o.rate ?? 1;
    this.route(src, o);
    src.start(this.ctx.currentTime + (o.delay ?? 0));
  }

  private route(src: AudioBufferSourceNode, o: PlayOptions, pre?: AudioNode[]): void {
    const g = this.ctx.createGain();
    g.gain.value = o.gain ?? 1;
    const p = this.ctx.createStereoPanner();
    p.pan.value = o.pan ?? 0;
    let node: AudioNode = src;
    for (const n of pre ?? []) node = node.connect(n);
    if (o.muffle) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.muffle;
      node = node.connect(f);
    }
    node.connect(g).connect(p).connect(this.bus);
    if (o.room) {
      const s = this.ctx.createGain();
      s.gain.value = o.room;
      p.connect(s).connect(this.reverb);
    }
    this.live.add(src);
    src.onended = () => {
      this.live.delete(src);
      g.disconnect();
      p.disconnect();
    };
  }

  loop(name: SoundName): Loop | null {
    const have = this.loops.get(name);
    if (have) return have;
    const b = this.buffers.get(name);
    if (!b) return null;
    const l = new Loop(this.ctx, b, this.bus, this.reverb);
    this.loops.set(name, l);
    return l;
  }

  /** Plays a voice line and returns its length in seconds. */
  speak(id: LineId, style: VoiceStyle, o: PlayOptions = {}): number {
    const b = this.voices.get(id);
    if (!b) return 1.2 + LINES[id].length * 0.062;
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    const pre: AudioNode[] = [];
    let rate = o.rate ?? 1;
    if (style === 'phone') {
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 420;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2900;
      const sh = this.ctx.createWaveShaper();
      sh.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 3.2) * 0.75);
      pre.push(hp, sh, lp);
      this.speaking = src;
    } else if (style === 'child') {
      rate *= 1.22;
    } else if (style === 'whisper') {
      rate *= 0.93;
    }
    src.playbackRate.value = rate;
    this.route(src, { room: style === 'phone' ? 0.04 : 0.7, ...o }, pre);
    src.start(this.ctx.currentTime + (o.delay ?? 0));
    return b.duration / rate;
  }

  hangUp(): void {
    try {
      this.speaking?.stop();
    } catch {
      // Already finished.
    }
    this.speaking = null;
  }

  /** Fades every loop and cuts every one-shot. */
  silence(time = 0.15, keep: SoundName[] = []): void {
    for (const [name, l] of this.loops) if (!keep.includes(name)) l.set(0, { time });
    for (const s of this.live) {
      try {
        s.stop(this.ctx.currentTime + time);
      } catch {
        // Already finished.
      }
    }
    this.speaking = null;
  }
}
