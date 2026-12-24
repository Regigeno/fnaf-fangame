import type { AudioEngine } from '../audio/audio';
import type { SoundName } from '../audio/synth';
import type { View } from '../gfx/view';
import type { OfficeControl } from '../gfx/office';
import { UI } from '../ui/ui';
import { CALL_ONE, CALL_TWO, CANDLE_NAMES, CANDLE_NOTES, LINES, NEWS, NOTE, type LineId } from './script';
import { loadSave, store } from './save';
import { CAMS, CANDLE_CAMS, HOUR_SECONDS, Sim, type Cam, type Killer, type Node, type Side, type SimEvent } from './sim';

type State = 'boot' | 'title' | 'intro' | 'night' | 'scare' | 'over' | 'six' | 'ending';

const STEP = 1 / 60;
const MAX_YAW = 0.98;
/** How far out the cursor must be, 0 centre to 1 edge, before it turns the chair. */
const EDGE = 0.5;
const clamp = (v: number) => Math.min(1, Math.max(-1, v));

/** How each room sounds from the desk: level, pan, muffling. */
const HEARD: Record<Node, { gain: number; pan: number; muffle: number }> = {
  stage: { gain: 0.1, pan: 0, muffle: 420 },
  dining: { gain: 0.13, pan: 0.1, muffle: 520 },
  nursery: { gain: 0.16, pan: -0.45, muffle: 600 },
  vats: { gain: 0.2, pan: 0.4, muffle: 720 },
  wardrobe: { gain: 0.19, pan: 0.45, muffle: 700 },
  west: { gain: 0.36, pan: -0.65, muffle: 1500 },
  east: { gain: 0.4, pan: 0.65, muffle: 1700 },
  flue: { gain: 0.3, pan: 0, muffle: 1400 },
  doorL: { gain: 0.7, pan: -0.8, muffle: 6000 },
  doorR: { gain: 0.7, pan: 0.8, muffle: 6000 },
};

export class Game {
  private readonly ui = new UI();
  private readonly save = loadSave();
  private view!: View;
  private audio!: AudioEngine;
  private sim: Sim | null = null;
  private state: State = 'boot';
  private paused = false;
  private last = 0;
  private time = 0;
  private acc = 0;

  private aimX = 0;
  private aimY = 0;
  /** Where the chair is turned, -1 left door to 1 right door. It stays put until pushed. */
  private turn = 0;
  private lean = 0;
  private wantMonitor = false;
  private readonly held = new Set<string>();
  private pointerHold: 'hallL' | 'hallR' | 'flood' | null = null;
  private uiHold: { hall: Side | null; flood: boolean } = { hall: null, flood: false };

  private readonly queue: { at: number; run: () => void }[] = [];
  private clock = 0;
  private call = { id: 0, active: false };
  private hallWas: Record<Side, boolean> = { L: false, R: false };
  private nextCreep = 20;
  private stareAt = -99;
  private beat = 0;
  private ghostTimer = 0;
  private hard = false;
  private blackedOut = false;

  // ---- boot -----------------------------------------------------------------

  async boot(makeView: () => View, makeAudio: () => AudioEngine): Promise<void> {
    const progress = this.ui.loading();
    await Promise.all(['40px "IM Fell English SC"', '40px "IM Fell English"', '16px "Share Tech Mono"'].map((f) => document.fonts.load(f))).catch(() => undefined);
    this.view = makeView();
    this.audio = makeAudio();
    await this.audio.load((p) => progress(p * 0.25, 'Winding the music box'));
    await this.view.load((p, label) => progress(0.25 + p * 0.75, label));
    void this.audio.loadVoices();
    this.applySettings();
    this.bind();
    this.view.mode = 'black';
    this.ui.warning(() => {
      this.audio.unlock();
      this.toTitle();
    });
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private applySettings = (): void => {
    this.audio.setVolume(this.save.settings.volume ** 1.5);
    this.view.calm = this.save.settings.calm;
    if (!this.save.settings.captions) this.ui.caption(null);
    store(this.save);
  };

  private toTitle(): void {
    this.state = 'title';
    this.sim = null;
    this.queue.length = 0;
    this.ui.overlay(null);
    this.ui.destroyHud();
    this.audio.silence(0.6);
    this.view.reset();
    this.view.mode = 'title';
    this.audio.loop('musicBox')?.set(0.2, { rate: 0.82, muffle: 2600, room: 0.8, pan: 0.15, time: 3 });
    this.audio.loop('ambience')?.set(0.35, { time: 3 });
    this.ui.title(this.save, {
      start: (hard) => this.startNight(hard),
      how: () => this.ui.howTo(() => this.ui.overlay(null)),
      settings: () => this.ui.settings(this.save, this.applySettings, () => this.ui.overlay(null)),
    });
  }

  private startNight(hard: boolean): void {
    this.hard = hard;
    this.state = 'intro';
    this.queue.length = 0;
    this.audio.silence(1);
    this.audio.play('uiTick');
    this.view.reset();
    this.view.mode = 'black';
    this.ui.card(hard ? 'Midwinter' : '12:00 AM', 'St Lucy\u2019s Eve, 13 December');
    this.after(2.9, () => {
      this.state = 'night';
      this.sim = new Sim({ hard });
      this.wantMonitor = false;
      this.lean = 0;
      this.acc = 0;
      this.aimX = this.aimY = this.turn = 0;
      this.pointerHold = null;
      this.uiHold = { hall: null, flood: false };
      this.hallWas = { L: false, R: false };
      this.nextCreep = 24;
      this.stareAt = -99;
      this.blackedOut = false;
      this.view.mode = 'office';
      this.view.fade = 1;
      Object.assign(this.view.office.state, { doors: { L: false, R: false }, hall: { L: false, R: false }, lamp: true, hatch: 0, candle: 1, yaw: 0, pitch: 0, lean: 0, flicker: 0, alive: true, crt: 1, phone: false });
      this.view.office.snap();
      this.ui.clear();
      this.ui.buildHud({
        flip: () => this.flip(), cam: (c) => this.switchCam(c), flood: (on) => (this.uiHold.flood = on),
        door: (s) => this.door(s), hall: (s, on) => (this.uiHold.hall = on ? s : null), lamp: () => this.lamp(),
        mute: () => this.hangUp(), pause: () => this.pause(),
      });
      this.audio.loop('ambience')?.set(0.5, { time: 3 });
      this.after(2.2, () => this.startCall(CALL_ONE));
    });
  }

  // ---- scheduling -----------------------------------------------------------

  /** Runs later on game time, so pausing pauses it too. */
  private after(seconds: number, run: () => void): void {
    this.queue.push({ at: this.clock + seconds, run });
  }

  private runQueue(): void {
    const due = this.queue.filter((q) => q.at <= this.clock);
    if (!due.length) return;
    for (const q of due) this.queue.splice(this.queue.indexOf(q), 1);
    for (const q of due) q.run();
  }

  // ---- input ----------------------------------------------------------------

  private bind(): void {
    const canvas = this.view.gl.domElement;
    addEventListener('resize', () => this.view.resize());
    addEventListener('keydown', (e) => this.key(e, true));
    addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => {
      this.held.clear();
      this.pointerHold = null;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.state = 'boot';
      this.audio.silence();
      this.ui.destroyHud();
      this.ui.fatal('The house went dark', 'Your browser dropped the graphics device. Reload to sit back down.');
    });

    let tap: { x: number; y: number } | null = null;
    const at = (e: PointerEvent) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2] as const;
    addEventListener('pointermove', (e) => {
      const [x, y] = at(e);
      if (e.pointerType === 'touch') {
        if (e.target === canvas) this.turn = clamp(this.turn - (e.movementX / innerWidth) * 3.2 * this.save.settings.sensitivity);
        return;
      }
      this.aimX = x;
      this.aimY = y;
      if (this.state === 'night' && !this.paused && this.view.mode === 'office') canvas.classList.toggle('hot', this.view.pickOffice(x, y) !== null);
      else canvas.classList.remove('hot');
    });
    canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'night' || this.paused || !this.sim) return;
      canvas.setPointerCapture(e.pointerId);
      const [x, y] = at(e);
      if (this.sim.monitor) {
        this.pointerHold = 'flood';
        this.sim.setFlood(true);
        this.tryCandle(x, y);
      } else if (this.view.mode === 'office') {
        if (e.pointerType === 'touch') tap = { x: e.clientX, y: e.clientY };
        else this.press(this.view.pickOffice(x, y));
      }
    });
    // A finger may be starting a drag, so a touch only counts as a press if it lifts where it landed.
    canvas.addEventListener('pointerup', (e) => {
      const t = tap;
      tap = null;
      if (!t || this.state !== 'night' || this.paused || this.view.mode !== 'office' || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 12) return;
      const id = this.view.pickOffice(...at(e));
      if (id !== 'hallL' && id !== 'hallR') this.press(id);
    });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => (this.pointerHold = null));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private key(e: KeyboardEvent, down: boolean): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.code;
    if (down && k === 'Escape') {
      if (this.state === 'night') {
        if (this.paused) this.resume();
        else if (this.ui.overlaid) this.ui.overlay(null);
        else this.pause();
      } else this.ui.overlay(null);
      return;
    }
    if (!down) {
      this.held.delete(k);
      return;
    }
    if (this.state !== 'night' || this.paused || !this.sim) return;
    if (k === 'Space' || k.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    this.held.add(k);
    // A focused HUD button must not also fire on Space.
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (k === 'KeyQ') this.door('L');
    else if (k === 'KeyE') this.door('R');
    else if (k === 'Space' || k === 'KeyS') this.flip();
    else if (k === 'KeyF' && !this.sim.monitor) this.lamp();
    else if (k === 'KeyM') this.hangUp();
    else if (k === 'KeyP') this.pause();
    else if (/^(Digit|Numpad)[1-8]$/.test(k)) this.switchCam(CAMS[Number(k.slice(-1)) - 1]!);
    else if (this.sim.monitor && (k === 'ArrowLeft' || k === 'ArrowRight')) this.switchCam(CAMS[(CAMS.indexOf(this.sim.cam) + (k === 'ArrowLeft' ? 7 : 1)) % 8]!);
  }

  private press(id: OfficeControl | null): void {
    switch (id) {
      case 'doorL': return this.door('L');
      case 'doorR': return this.door('R');
      case 'hallL':
      case 'hallR': this.pointerHold = id; return;
      case 'lamp': return this.lamp();
      case 'monitor': return this.flip();
      case 'phone': return this.hangUp();
      case 'doll':
        this.view.office.squeak();
        this.audio.play('squeak', { gain: 0.5, pan: 0.35 });
        return;
      case 'news':
      case 'note':
        if (this.sim!.active) this.ui.paper(id === 'news' ? NEWS : NOTE, () => this.ui.overlay(null));
        return;
    }
  }

  private door(side: Side): void {
    if (!this.sim?.toggleDoor(side)) {
      if (this.sim?.phase === 'playing') this.audio.play('deadSwitch', { gain: 0.5, pan: side === 'L' ? -0.6 : 0.6 });
      return;
    }
    const pan = side === 'L' ? -0.65 : 0.65;
    this.audio.play('button', { gain: 0.35, pan });
    const shut = this.sim.doors[side];
    this.audio.play(shut ? 'doorClose' : 'doorOpen', { gain: shut ? 0.75 : 0.5, pan, room: 0.35 });
    if (shut) this.view.office.shake = Math.max(this.view.office.shake, 0.32);
  }

  private lamp(): void {
    if (this.sim?.monitor || !this.sim?.toggleLamp()) return;
    this.audio.play('lamp', { gain: 0.5, pan: 0.2 });
  }

  private flip(): void {
    const sim = this.sim;
    if (!sim?.active || this.paused) return;
    this.wantMonitor = !this.wantMonitor;
    if (this.wantMonitor) {
      this.ui.overlay(null);
      this.audio.play('monitorUp', { gain: 0.4 });
    } else {
      sim.setMonitor(false);
      this.view.mode = 'office';
      this.audio.play('monitorDown', { gain: 0.4 });
      this.onMonitorDown();
    }
  }

  private switchCam(c: Cam): void {
    const sim = this.sim;
    if (!sim || !this.wantMonitor || c === sim.cam) return;
    sim.setCam(c);
    this.view.static = Math.max(this.view.static, 0.75);
    this.audio.play('camSwitch', { gain: 0.35 });
    this.maybeGhost(c);
  }

  private tryCandle(x: number, y: number): void {
    const sim = this.sim!;
    const i = CANDLE_CAMS.indexOf(sim.cam);
    if (i >= 0 && this.view.pickCandle(sim.cam, x, y)) sim.lightCandle(i);
  }

  // ---- pause ----------------------------------------------------------------

  private pause(): void {
    if (this.state !== 'night' || this.paused) return;
    this.paused = true;
    this.held.clear();
    this.pointerHold = null;
    this.uiHold = { hall: null, flood: false };
    this.audio.suspend(true);
    this.pauseMenu();
  }

  private pauseMenu(): void {
    this.ui.pause({
      resume: () => this.resume(),
      how: () => this.ui.howTo(() => this.pauseMenu()),
      settings: () => this.ui.settings(this.save, this.applySettings, () => this.pauseMenu()),
      quit: () => {
        this.paused = false;
        this.audio.suspend(false);
        this.toTitle();
      },
    });
  }

  private resume(): void {
    this.paused = false;
    this.ui.overlay(null);
    this.audio.suspend(false);
    this.last = performance.now();
  }

  // ---- voices ---------------------------------------------------------------

  private startCall(lines: LineId[]): void {
    if (this.state !== 'night' || !this.sim?.active) return;
    this.call = { id: this.call.id + 1, active: true };
    const id = this.call.id;
    this.view.office.state.phone = true;
    this.audio.play('phoneClick', { gain: 0.5, pan: -0.45 });
    this.audio.loop('lineNoise')?.set(0.05, { pan: -0.35 });
    this.ui.mute(true);
    const say = (i: number) => {
      if (this.call.id !== id || !this.call.active) return;
      const line = lines[i];
      if (!line) return this.hangUp();
      const len = this.audio.speak(line, 'phone', { gain: 0.8, pan: -0.25 });
      if (this.save.settings.captions) this.ui.caption(LINES[line], 'Walt');
      this.after(len + 0.55, () => say(i + 1));
    };
    this.after(0.9, () => say(0));
  }

  private hangUp(): void {
    if (!this.call.active) return;
    this.call.active = false;
    this.audio.hangUp();
    this.audio.play('phoneClick', { gain: 0.35, pan: -0.45 });
    this.audio.loop('lineNoise')?.set(0);
    this.view.office.state.phone = false;
    this.ui.mute(false);
    this.ui.caption(null);
  }

  private say(id: LineId, style: 'whisper' | 'child' | 'hall', o: { gain?: number; pan?: number; muffle?: number } = {}): void {
    const len = this.audio.speak(id, style, { gain: 0.5, ...o });
    if (!this.save.settings.captions || this.call.active) return;
    this.ui.caption(LINES[id], '', true);
    const mark = this.call.id;
    this.after(len + 0.8, () => {
      if (!this.call.active && this.call.id === mark) this.ui.caption(null);
    });
  }

  // ---- what the player hears and sees when things happen --------------------

  private heard(name: SoundName, node: Node, gain = 1, rate = 1): void {
    const h = HEARD[node];
    this.audio.play(name, { gain: h.gain * gain, pan: h.pan, muffle: h.muffle, room: 0.6, rate });
  }

  private onEvent(e: SimEvent): void {
    const sim = this.sim!;
    const a = this.audio;
    const o = this.view.office;
    switch (e.type) {
      case 'hour':
        a.play('clockChime', { gain: 0.3, pan: 0.3, room: 0.4, muffle: 3000 });
        if (e.hour === 3) this.after(5, () => this.startCall(CALL_TWO));
        if (e.hour === 5) this.after(4, () => this.say('t_count', 'hall', { gain: 0.35, pan: 0.2, muffle: 1200 }));
        break;
      case 'tallowMove':
        for (let i = 0; i < 4; i++) this.after(i * 0.62, () => this.heard('step', e.to, 1.3, 0.92 + Math.random() * 0.1));
        if (sim.monitor && (sim.cam === e.from || sim.cam === e.to)) this.view.static = 0.95;
        if (e.to === 'east' && sim.hour >= 2 && Math.random() < 0.4) this.after(3, () => this.say(Math.random() < 0.5 ? 't_seat' : 't_warm', 'whisper', { gain: 0.32, pan: 0.6, muffle: 2600 }));
        break;
      case 'tallowDoor':
        this.after(2.3, () => this.heard('creak', 'doorR', 0.45));
        break;
      case 'tallowLeave':
        this.heard('creak', 'doorR', 0.4);
        break;
      case 'wickStage':
        if (e.stage === 1) this.heard('creak', 'nursery', 0.9, 1.3);
        if (e.stage === 2) this.say('k_see', 'child', { gain: 0.2, pan: -0.5, muffle: 1300 });
        if (sim.monitor && sim.cam === 'nursery') this.view.static = 0.7;
        break;
      case 'wickStrike':
        a.play('matchStrike', { gain: 0.85, pan: -0.55, room: 0.45 });
        a.play('wickRun', { gain: 0.6, pan: -0.7, muffle: 3600, delay: 0.55, rate: 4.4 / (sim.wick.runLength + 0.3), room: 0.3 });
        this.say(sim.t - this.stareAt < 2 ? 'k_look' : 'k_ready', 'child', { gain: 0.5, pan: -0.55 });
        if (sim.monitor && sim.cam === 'nursery') this.view.static = 1;
        break;
      case 'wickBang':
        a.play('wickBang', { gain: 0.9, pan: -0.75, room: 0.5 });
        o.shake = Math.max(o.shake, 0.7);
        break;
      case 'mothWake':
        a.play('scuttle', { gain: 0.16, muffle: 1500, room: 0.7 });
        break;
      case 'mothNear':
        a.play('scuttle', { gain: 0.32, muffle: 2600, room: 0.6 });
        break;
      case 'mothHatch':
        a.play('hatchSqueal', { gain: 0.5, room: 0.4 });
        a.play('scuttle', { gain: 0.45, delay: 0.5 });
        break;
      case 'mothLeave':
        a.play('scuttle', { gain: 0.4, muffle: 3000, room: 0.6 });
        a.play('hatchSqueal', { gain: 0.25, delay: 0.3, rate: 1.2, room: 0.5 });
        break;
      case 'snuffWake':
        a.play('snuffOut', { gain: 0.45, room: 0.8, muffle: 1600, pan: 0.3 });
        a.play('toll', { gain: 0.42, room: 0.9, muffle: 1500, pan: 0.3, delay: 1.4 });
        break;
      case 'snuffMove':
        this.heard('toll', e.to, e.to === 'doorL' || e.to === 'doorR' ? 0.4 : 1.5, e.to === 'doorL' || e.to === 'doorR' ? 0.84 : 1);
        this.heard('chainDrag', e.to, 0.6);
        if (sim.monitor && (sim.cam === e.from || sim.cam === e.to)) {
          this.view.static = 0.9;
          this.view.tear = 1;
        }
        break;
      case 'snuffDoor':
        a.play('snuffOut', { gain: 0.6, pan: e.side === 'L' ? -0.8 : 0.8, room: 0.4 });
        break;
      case 'snuffLeave':
        this.heard('chainDrag', e.side === 'L' ? 'doorL' : 'doorR', 0.7);
        this.after(1.6, () => this.heard('toll', 'dining', 1.2));
        break;
      case 'snuffRepelled':
        this.view.static = 1;
        this.view.tear = 1;
        a.play('sting', { gain: 0.12, rate: 0.6 });
        this.heard('chainDrag', e.to, 1.4);
        break;
      case 'candle': {
        const room = this.view.rooms[CANDLE_CAMS[e.index]!];
        if (room.nameCandle) room.nameCandle.lit = true;
        a.play('candleChime', { gain: 0.5, room: 0.7 });
        this.ui.toast(CANDLE_NAMES[e.index]!, CANDLE_NOTES[e.index]!);
        if (e.total === 5) this.after(4, () => this.say('k_thanks', 'child', { gain: 0.5 }));
        break;
      }
      case 'intruder':
        a.play('creak', { gain: 0.35, pan: e.who === 'wick' ? -0.5 : 0.5 });
        this.view.tear = 1;
        break;
      case 'powerOut':
        this.hangUp();
        this.ui.overlay(null);
        this.blackedOut = true;
        this.wantMonitor = false;
        this.view.mode = 'office';
        a.silence(0.3);
        a.play('powerDown', { gain: 0.8 });
        a.play('doorOpen', { gain: 0.3, pan: -0.6, delay: 0.4 });
        a.play('doorOpen', { gain: 0.3, pan: 0.6, delay: 0.55 });
        for (let i = 0; i < 5; i++) this.after(1.6 + i * 0.75, () => this.heard('step', i < 3 ? 'east' : 'doorR', 1.2, 0.85));
        break;
      case 'blackoutSong':
        a.loop('musicBox')?.set(0.5, { rate: 0.9, pan: 0.6, muffle: 5000, room: 0.5, time: 0.3 });
        break;
      case 'blackoutBlow':
        a.loop('musicBox')?.set(0, { time: 0.1 });
        a.play('blow', { gain: 0.75, pan: 0.3 });
        this.after(1.5, () => this.say('t_wish', 'whisper', { gain: 0.7 }));
        break;
      case 'kill':
        this.onKill(e.who);
        break;
      case 'win':
        this.onWin();
        break;
    }
  }

  private onKill(who: Killer): void {
    const sim = this.sim!;
    this.hangUp();
    this.queue.length = 0;
    this.ui.overlay(null);
    this.ui.destroyHud();
    this.state = 'scare';
    this.wantMonitor = false;
    this.lean = 0;
    this.audio.silence(0.05);
    this.view.startScare(who);
    const scream = { tallow: 'screamTallow', wick: 'screamWick', moth: 'screamMoth', snuff: 'screamSnuff' } as const;
    this.audio.play(scream[who], { gain: this.save.settings.calm ? 0.6 : 1 });
    this.save.bestHour = Math.max(this.save.bestHour, sim.hour);
    this.save.bestCandles = Math.max(this.save.bestCandles, sim.candlesLit);
    store(this.save);
  }

  private afterScare(): void {
    const sim = this.sim!;
    this.state = 'over';
    this.view.mode = 'black';
    this.audio.loop('ambience')?.set(0.4, { time: 2 });
    this.audio.loop('musicBox')?.set(0.13, { rate: 0.6, muffle: 900, pan: 0, room: 1, time: 4 });
    this.after(0.8, () => this.ui.gameOver(this.blackedOut ? 'blackout' : sim.killer!, sim.hour, sim.candlesLit, { retry: () => this.startNight(this.hard), menu: () => this.toTitle() }));
  }

  private onWin(): void {
    const sim = this.sim!;
    this.hangUp();
    this.queue.length = 0;
    this.ui.overlay(null);
    this.ui.destroyHud();
    this.state = 'six';
    this.view.mode = 'black';
    this.audio.silence(0.4);
    this.audio.play('sixBells', { gain: 0.6, room: 0.5 });
    this.ui.six();
    const good = sim.candlesLit === 5;
    this.save.wins++;
    this.save.bestHour = 6;
    this.save.bestCandles = Math.max(this.save.bestCandles, sim.candlesLit);
    store(this.save);
    this.after(7.5, () => {
      this.state = 'ending';
      this.view.mode = 'ending';
      this.audio.loop('musicBox')?.set(0.3, { rate: good ? 1 : 0.72, muffle: good ? 9000 : 1800, pan: 0, room: 0.6, time: 2 });
      this.audio.loop('ambience')?.set(good ? 0.12 : 0.35, { time: 2 });
      if (good) {
        for (let i = 1; i <= 5; i++) this.after(i * 0.9, () => {
          this.view.endingLit = i;
          this.audio.play('candleChime', { gain: 0.14, rate: 0.9 + i * 0.07 });
        });
        this.after(5.4, () => this.audio.speak('t_up', 'hall', { gain: 0.7 }));
      }
      this.after(good ? 6.5 : 1.2, () => this.ui.ending(good, sim.power, sim.candlesLit, () => this.toTitle()));
    });
  }

  // ---- things that are probably nothing -------------------------------------

  private maybeGhost(c: Cam): void {
    const sim = this.sim!;
    const v = this.view;
    v.ghost = null;
    const busy = sim.tallow.node === c || (sim.snuff.awake && sim.snuff.node === c);
    if (busy || sim.hour < 1 || !v.rooms[c].spots.taper || Math.random() > 0.05 + sim.hour * 0.018) return;
    v.ghost = c;
    this.ghostTimer = 3 + Math.random() * 3;
    this.audio.play('candleChime', { gain: 0.05, rate: 0.5, room: 1 });
  }

  private onMonitorDown(): void {
    const sim = this.sim!;
    const v = this.view;
    v.ghost = null;
    v.office.setPoster(sim.hour >= 1 && Math.random() < 0.16 ? 'blank' : 'tallow');
    if (sim.hour >= 2 && Math.random() < 0.09) {
      v.ghost = 'office';
      this.ghostTimer = 9;
    }
  }

  private creep(): void {
    const sim = this.sim!;
    this.nextCreep = sim.t + 15 + Math.random() * 22 - sim.hour * 1.5;
    const pan = Math.random() * 1.6 - 0.8;
    const r = Math.random();
    if (r < 0.32) this.audio.play('pipeGroan', { gain: 0.24, pan, room: 0.8, muffle: 1600 });
    else if (r < 0.58) this.audio.play('thud', { gain: 0.26, pan, room: 0.9, muffle: 500 });
    else if (r < 0.84) this.audio.play('creak', { gain: 0.13, pan, room: 0.7, muffle: 2000, rate: 0.7 + Math.random() * 0.5 });
    else if (sim.hour >= 2 && !this.call.active) this.say('k_dark', 'child', { gain: 0.16, pan, muffle: 1500 });
  }

  // ---- frame ----------------------------------------------------------------

  private frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const raw = (now - this.last) / 1000;
    this.last = now;
    if (this.state === 'boot' && this.view.mode !== 'black') return;
    if (this.paused) return;
    const dt = Math.min(0.1, Math.max(0.0005, raw));
    this.time += dt;
    this.clock += dt;
    this.runQueue();

    if (this.state === 'title' && this.view.titleGlitch <= 0 && Math.random() < dt / 11) {
      this.view.titleGlitch = 0.12 + Math.random() * 0.22;
      this.audio.play('camSwitch', { gain: 0.12, rate: 0.6 });
    }
    if (this.state === 'night') this.night(dt);
    this.view.render(this.time, dt, this.sim);
    if (this.state === 'scare' && this.view.scareDone) this.afterScare();
  };

  private night(dt: number): void {
    const sim = this.sim!;
    const v = this.view;
    const o = v.office;

    // Held controls.
    const hold = (s: Side) => this.held.has(s === 'L' ? 'KeyA' : 'KeyD') || this.pointerHold === `hall${s}` || this.uiHold.hall === s;
    for (const s of ['L', 'R'] as const) {
      const want = hold(s) && !this.wantMonitor;
      sim.setHall(s, want);
      if (sim.hall[s] && !this.hallWas[s]) {
        const pan = s === 'L' ? -0.65 : 0.65;
        this.audio.play('button', { gain: 0.3, pan });
        if (sim.hallDead(s)) this.audio.play('deadSwitch', { gain: 0.6, pan });
        else if (s === 'R' && sim.tallow.node === 'doorR') this.audio.play('sting', { gain: 0.42 });
      }
      this.hallWas[s] = sim.hall[s];
    }
    const flood = this.held.has('KeyF') || this.pointerHold === 'flood' || this.uiHold.flood;
    if (sim.setFlood(flood && sim.monitor) && sim.flood) {
      this.audio.play('lamp', { gain: 0.35, rate: 0.6 });
      const i = CANDLE_CAMS.indexOf(sim.cam);
      if (i >= 0 && !sim.candles[i]) this.audio.play('candleChime', { gain: 0.07, rate: 1.5, room: 0.8 });
    }

    // Leaning in to the monitor, then the feed takes the whole screen.
    this.lean = Math.min(1, Math.max(0, this.lean + (this.wantMonitor ? dt : -dt) * 4.6));
    if (this.wantMonitor && this.lean >= 1 && !sim.monitor && sim.setMonitor(true)) {
      v.mode = 'feed';
      v.static = 1;
      this.maybeGhost(sim.cam);
    }

    this.acc += dt;
    while (this.acc >= STEP && this.state === 'night') {
      this.acc -= STEP;
      for (const e of sim.tick(STEP)) this.onEvent(e);
    }
    if (this.state !== 'night') return;
    if (sim.wick.glance <= 0 && sim.monitor && sim.cam === 'nursery') this.stareAt = sim.t;
    if (sim.active && sim.t > this.nextCreep) this.creep();

    if (v.ghost) {
      this.ghostTimer -= dt;
      const stared = v.ghost === 'office' && o.view.yaw < -0.45;
      if (stared) this.ghostTimer -= dt * 6;
      if (this.ghostTimer <= 0) {
        if (stared) this.say('k_dark', 'child', { gain: 0.4, pan: -0.5 });
        else v.static = Math.max(v.static, 0.85);
        v.ghost = null;
      }
    }

    // Looking around.
    // The cursor only turns the chair near the edges, so the view holds still while aiming at a button.
    const arrows = Number(this.held.has('ArrowRight')) - Number(this.held.has('ArrowLeft'));
    if (arrows) this.aimX = 0;
    const edge = Math.sign(this.aimX) * Math.min(1, Math.max(0, Math.abs(this.aimX) - EDGE) / (0.9 - EDGE));
    if (this.wantMonitor) this.turn = 0;
    else this.turn = clamp(this.turn + (arrows || edge) * dt * 3.4 * this.save.settings.sensitivity);
    const st = o.state;
    st.yaw = this.turn * MAX_YAW;
    st.pitch = this.aimY * 0.2;
    st.lean = this.lean;
    st.doors.L = sim.doors.L;
    st.doors.R = sim.doors.R;
    st.hall.L = sim.hallLit('L');
    st.hall.R = sim.hallLit('R');
    st.lamp = sim.lamp;
    st.power = sim.power;
    st.alive = sim.active;
    st.crt = sim.lamp || this.lean > 0 ? 1 : 0;
    st.hour = sim.hour === 0 ? 12 : sim.hour;
    st.minute = (sim.t % HOUR_SECONDS) / HOUR_SECONDS;
    st.hatch = sim.moth.atHatch ? 1 : sim.moth.near ? 0.06 : 0;
    st.candle = sim.phase === 'blackout' && sim.blackout.stage >= 2 ? 0 : sim.phase === 'blackout' ? 0.8 : 1;
    st.flicker = sim.moth.atHatch ? 0.8 : sim.snuffAtDoor ? 0.45 : sim.moth.near ? 0.22 : 0;
    v.fade = Math.max(0, v.fade - dt * 0.7);
    if (sim.phase === 'blackout' && sim.blackout.stage >= 2) v.fade = Math.min(1, v.fade + dt * 4);

    this.mix(dt);
    const side = st.yaw < -0.35 ? -1 : st.yaw > 0.35 ? 1 : 0;
    this.ui.update({
      hour: sim.hour, power: sim.power, usage: sim.usage, monitor: sim.monitor, cam: sim.cam, flood: sim.flood, lamp: sim.lamp,
      doors: { ...sim.doors }, hall: { ...sim.hall }, side, hints: sim.hour < 2, blackout: sim.phase === 'blackout',
    });
  }

  /** Continuous sound: who is where, told by level, side and muffling. */
  private mix(dt: number): void {
    const sim = this.sim!;
    const a = this.audio;
    if (!sim.active) return;
    const atDoor = sim.tallow.node === 'doorR';
    const h = HEARD[sim.tallow.node];
    const up = sim.monitor ? 0.75 : 1;
    a.loop('tallowHum')?.set(atDoor || sim.tallow.node === 'stage' ? 0 : h.gain * 0.95 * up, { pan: h.pan, muffle: h.muffle, room: 0.5, rate: 1 - sim.hour * 0.012, time: atDoor ? 0.5 : 2.2 });
    // When she arrives, the building holds its breath with her.
    a.loop('ambience')?.set(atDoor ? 0.16 : 0.5, { time: atDoor ? 1 : 3 });
    const threat = Math.max(sim.wick.running >= 0 ? 1 : 0, sim.moth.atHatch ? 0.7 : 0);
    a.loop('dread')?.set(atDoor ? 0.02 : 0.015 + sim.hour * 0.016 + threat * 0.1, { muffle: 700 + sim.hour * 250, time: 1.2 });
    const l = sim.moth.awake ? sim.moth.light : 0;
    a.loop('flutter')?.set(sim.moth.atHatch ? 0.5 : l > 40 ? 0.02 + ((l - 40) / 60) * 0.13 : 0, { muffle: sim.moth.atHatch ? 7000 : 600 + l * 14, pan: Math.sin(this.time * 0.7) * 0.3, time: 0.6 });
    const lit = sim.hallLit('L') ? -0.65 : sim.hallLit('R') ? 0.65 : null;
    a.loop('hallBuzz')?.set(lit === null ? 0 : 0.14, { ...(lit === null ? {} : { pan: lit }), time: 0.04 });
    a.loop('staticLoop')?.set(sim.monitor ? 0.05 + this.view.static * 0.12 : 0, { time: 0.08 });

    // Last call: a heartbeat only in the final moments of someone's patience.
    const slim = (node: boolean, shut: boolean, grace: number, full: number) => (node && !shut ? 1 - grace / full : 0);
    const danger = Math.max(
      slim(atDoor, sim.doors.R, sim.tallow.grace, 6),
      slim(sim.snuff.node === 'doorL', sim.doors.L, sim.snuff.grace, 7),
      slim(sim.snuff.node === 'doorR', sim.doors.R, sim.snuff.grace, 7),
      sim.moth.atHatch && !sim.sittingInDark ? 1 - sim.moth.limit / 8 : 0,
      sim.intruder ? 1 : 0,
    );
    this.beat -= dt;
    if (danger > 0.45 && this.beat <= 0) {
      this.beat = 0.95 - danger * 0.4;
      a.play('heartbeat', { gain: 0.35 + danger * 0.5 });
    }
  }

  /** Development only: lets browser tests reach into a running night. */
  get internals() {
    return { sim: () => this.sim, view: this.view, audio: this.audio, state: () => this.state, save: this.save };
  }
}
