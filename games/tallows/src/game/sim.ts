/**
 * The night simulation. No rendering, audio or DOM in here: the game feeds it
 * player input, steps it with `tick`, and reacts to the events it returns.
 * That keeps every rule testable (see test/) and the balance measurable.
 */

export type Cam = 'stage' | 'dining' | 'nursery' | 'vats' | 'west' | 'east' | 'wardrobe' | 'flue';
export type Side = 'L' | 'R';
export type Killer = 'tallow' | 'wick' | 'moth' | 'snuff';
export type Node = Cam | 'doorL' | 'doorR';

export const CAMS: readonly Cam[] = ['stage', 'dining', 'nursery', 'vats', 'west', 'east', 'wardrobe', 'flue'];
export const CANDLE_CAMS: readonly Cam[] = ['stage', 'dining', 'nursery', 'vats', 'wardrobe'];

export const HOUR_SECONDS = 70;
export const NIGHT_SECONDS = HOUR_SECONDS * 6;

export type SimEvent =
  | { type: 'hour'; hour: number }
  | { type: 'tallowMove'; from: Node; to: Node }
  | { type: 'tallowDoor' }
  | { type: 'tallowLeave' }
  | { type: 'wickStage'; stage: number }
  | { type: 'wickStrike' }
  | { type: 'wickBang'; drain: number }
  | { type: 'mothWake' }
  | { type: 'mothNear' }
  | { type: 'mothHatch' }
  | { type: 'mothLeave' }
  | { type: 'snuffWake' }
  | { type: 'snuffMove'; from: Node; to: Node }
  | { type: 'snuffDoor'; side: Side }
  | { type: 'snuffLeave'; side: Side }
  | { type: 'snuffRepelled'; to: Node }
  | { type: 'candle'; index: number; total: number }
  | { type: 'intruder'; who: Killer }
  | { type: 'powerOut' }
  | { type: 'blackoutSong' }
  | { type: 'blackoutBlow' }
  | { type: 'kill'; who: Killer }
  | { type: 'win' };

export type Phase = 'playing' | 'blackout' | 'dead' | 'won';

export interface SimOptions {
  seed?: number;
  /** "Midwinter" mode: everything is faster and wakes earlier. */
  hard?: boolean;
}

const DRAIN = { base: 0.082, door: 0.19, hall: 0.24, monitor: 0.1, flood: 0.28, lamp: 0.035 };

const byHour = (table: readonly number[], hour: number) => table[Math.min(5, Math.max(0, hour))]!;

const TALLOW_INTERVAL = [22, 18, 15.5, 13, 11, 9.5];
const TALLOW_GRACE = [8, 7, 6.3, 5.7, 5.2, 4.8];
const WICK_RATE = [0.85, 1.2, 1.5, 1.85, 2.2, 2.6];
const WICK_RUN = [4.2, 4, 3.8, 3.5, 3.3, 3.1];
const MOTH_RATE = [0.9, 1, 1.15, 1.3, 1.45, 1.6];
const MOTH_LIMIT = [10, 10, 9, 8.5, 8, 7.5];
const SNUFF_INTERVAL = [18, 18, 17, 14.5, 12.5, 11];
const SNUFF_GRACE = [9, 9, 9, 8, 7.2, 6.6];

/** Seconds of looking that Wick enjoys before a glance becomes a stare. */
export const WICK_GLANCE = 2.4;
const SNUFF_FLOOD_TO_REPEL = 1.5;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Sim {
  readonly hard: boolean;
  private readonly rnd: () => number;
  private events: SimEvent[] = [];

  t = 0;
  hour = 0;
  phase: Phase = 'playing';
  killer: Killer | null = null;

  power = 100;
  doors: Record<Side, boolean> = { L: false, R: false };
  hall: Record<Side, boolean> = { L: false, R: false };
  lamp = true;
  monitor = false;
  cam: Cam = 'stage';
  flood = false;

  tallow = { node: 'stage' as Node, timer: 26, melt: 0, grace: 0, wait: 0 };
  wick = { heat: 0, stage: 0, glance: WICK_GLANCE, running: -1, runLength: 4, bangs: 0 };
  moth = { awake: false, light: 0, near: false, atHatch: false, dark: 0, limit: 0 };
  snuff = { awake: false, node: 'vats' as Node, timer: 12, flooded: 0, grace: 0, wait: 0, lastSide: 'L' as Side };
  candles = [false, false, false, false, false];

  /** Someone already inside the office, waiting for the monitor to come down. */
  intruder: { who: Killer; timer: number } | null = null;
  blackout = { stage: 0, timer: 0 };

  constructor(opts: SimOptions = {}) {
    this.rnd = mulberry32(opts.seed ?? (Math.random() * 2 ** 32) >>> 0);
    this.hard = opts.hard ?? false;
  }

  // ---- queries --------------------------------------------------------------

  get active(): boolean {
    return this.phase === 'playing';
  }

  get candlesLit(): number {
    return this.candles.filter(Boolean).length;
  }

  /** How many electrical things are drawing power, 1..6, for the usage meter. */
  get usage(): number {
    return (
      1 +
      +this.doors.L +
      +this.doors.R +
      +(this.hall.L || this.hall.R) +
      +this.monitor +
      +this.flood
    );
  }

  /** A hall light the player is holding, but which the Snuffer has put out. */
  hallDead(side: Side): boolean {
    return this.snuff.node === (side === 'L' ? 'doorL' : 'doorR');
  }

  hallLit(side: Side): boolean {
    return this.active && this.hall[side] && !this.hallDead(side);
  }

  get sittingInDark(): boolean {
    return !this.lamp && !this.monitor && !this.hallLit('L') && !this.hallLit('R');
  }

  mothPresent(cam: Cam): boolean {
    return cam === (this.moth.awake ? 'flue' : 'stage') && !this.moth.atHatch;
  }

  // ---- player input ---------------------------------------------------------

  toggleDoor(side: Side): boolean {
    if (!this.active || this.intruder) return false;
    this.doors[side] = !this.doors[side];
    return true;
  }

  setHall(side: Side, on: boolean): boolean {
    if (!this.active || this.monitor) on = false;
    const changed = this.hall[side] !== on;
    this.hall[side] = on;
    return changed;
  }

  toggleLamp(): boolean {
    if (!this.active) return false;
    this.lamp = !this.lamp;
    return true;
  }

  setMonitor(up: boolean): boolean {
    if (!this.active || this.monitor === up) return false;
    this.monitor = up;
    this.hall.L = this.hall.R = false;
    if (!up) this.flood = false;
    return true;
  }

  setCam(cam: Cam): void {
    this.cam = cam;
  }

  setFlood(on: boolean): boolean {
    if (!this.active || !this.monitor) on = false;
    const changed = this.flood !== on;
    this.flood = on;
    return changed;
  }

  lightCandle(index: number): boolean {
    if (!this.active || !this.monitor || !this.flood) return false;
    if (CANDLE_CAMS[index] !== this.cam || this.candles[index]) return false;
    this.candles[index] = true;
    this.power = Math.min(100, this.power + 2);
    this.emit({ type: 'candle', index, total: this.candlesLit });
    return true;
  }

  // ---- stepping -------------------------------------------------------------

  tick(dt: number): SimEvent[] {
    if (this.phase === 'dead' || this.phase === 'won') return this.flush();

    this.t += dt;
    const hour = Math.min(6, Math.floor(this.t / HOUR_SECONDS));
    if (hour !== this.hour) {
      this.hour = hour;
      if (hour >= 6) {
        this.phase = 'won';
        this.emit({ type: 'win' });
        return this.flush();
      }
      this.emit({ type: 'hour', hour });
    }

    if (this.phase === 'blackout') {
      this.tickBlackout(dt);
      return this.flush();
    }

    this.tickPower(dt);
    if (this.phase !== 'playing') return this.flush();

    if (this.intruder) {
      this.intruder.timer -= dt;
      if (!this.monitor || this.intruder.timer <= 0) this.kill(this.intruder.who);
      return this.flush();
    }

    this.tickTallow(dt);
    this.tickWick(dt);
    this.tickMoth(dt);
    this.tickSnuff(dt);
    return this.flush();
  }

  private tickPower(dt: number): void {
    let rate = DRAIN.base;
    if (this.doors.L) rate += DRAIN.door;
    if (this.doors.R) rate += DRAIN.door;
    if (this.hall.L || this.hall.R) rate += DRAIN.hall;
    if (this.monitor) rate += DRAIN.monitor;
    if (this.flood) rate += DRAIN.flood;
    if (this.lamp) rate += DRAIN.lamp;
    this.power -= rate * dt;
    if (this.power > 0) return;

    this.power = 0;
    this.phase = 'blackout';
    this.monitor = this.flood = this.lamp = false;
    this.hall = { L: false, R: false };
    this.doors = { L: false, R: false };
    this.wick.running = -1;
    this.moth.atHatch = false;
    this.intruder = null;
    this.tallow.node = 'east';
    this.snuff.node = 'vats';
    this.blackout = { stage: 0, timer: 4 + this.rnd() * 3 };
    this.emit({ type: 'powerOut' });
  }

  private tickBlackout(dt: number): void {
    this.blackout.timer -= dt;
    if (this.blackout.timer > 0) return;
    this.blackout.stage++;
    if (this.blackout.stage === 1) {
      this.tallow.node = 'doorR';
      this.blackout.timer = 9 + this.rnd() * 9;
      this.emit({ type: 'blackoutSong' });
    } else if (this.blackout.stage === 2) {
      this.blackout.timer = 2.6 + this.rnd() * 2.6;
      this.emit({ type: 'blackoutBlow' });
    } else {
      this.kill('tallow');
    }
  }

  /** Speed multiplier for everyone who walks. */
  private get pace(): number {
    return this.hard ? 1.35 : 1;
  }

  private jitter(seconds: number): number {
    return seconds * (0.78 + this.rnd() * 0.44);
  }

  private watching(node: Node): boolean {
    return this.monitor && this.cam === node;
  }

  /** Mother Tallow: patient, hums while she walks, never moves while watched. Light softens her. */
  private tickTallow(dt: number): void {
    const s = this.tallow;
    const watched = this.watching(s.node);
    s.melt = Math.max(0, s.melt - dt * 0.03);

    if (s.node === 'doorR') {
      if (this.doors.R) {
        s.wait -= dt;
        s.grace = Math.max(s.grace, 1.4);
        if (s.wait > 0) return;
        const to: Node = this.hour >= 4 && this.rnd() < 0.4 ? 'wardrobe' : 'dining';
        s.node = to;
        s.timer = this.jitter(byHour(TALLOW_INTERVAL, this.hour)) + 3;
        this.emit({ type: 'tallowLeave' });
        this.emit({ type: 'tallowMove', from: 'doorR', to });
      } else {
        s.grace -= dt * (this.hallLit('R') ? 0.6 : 1) * this.pace;
        if (s.grace <= 0) this.enter('tallow');
      }
      return;
    }

    if (watched && this.flood) {
      s.melt = Math.min(1, s.melt + dt * 0.4);
      s.timer = Math.min(20, s.timer + dt * 1.6);
    }
    if (!watched) s.timer -= dt * this.pace * (this.lamp ? 1 : 1.25);
    if (s.timer > 0) return;

    const from = s.node;
    const to: Node =
      from === 'stage' ? 'dining'
      : from === 'dining' ? (this.rnd() < 0.5 ? 'wardrobe' : 'vats')
      : from === 'east' ? 'doorR'
      : 'east';
    s.node = to;
    s.timer = this.jitter(byHour(TALLOW_INTERVAL, this.hour));
    this.emit({ type: 'tallowMove', from, to });
    if (to === 'doorR') {
      s.grace = byHour(TALLOW_GRACE, this.hour);
      s.wait = 6 + this.rnd() * 3;
      this.emit({ type: 'tallowDoor' });
    }
  }

  /** Wick: wants to be checked on. Glances cool him, stares and floodlight heat him, 100 is a lit match. */
  private tickWick(dt: number): void {
    const s = this.wick;
    if (s.running >= 0) {
      s.running -= dt;
      if (s.running > 0) return;
      s.running = -1;
      if (this.doors.L) {
        const drain = 2 + s.bangs;
        s.bangs = Math.min(4, s.bangs + 1);
        this.power = Math.max(0.01, this.power - drain);
        s.heat = 8;
        this.setWickStage(0);
        this.emit({ type: 'wickBang', drain });
      } else {
        this.enter('wick');
      }
      return;
    }

    if (this.watching('nursery')) {
      if (this.flood) {
        s.heat += dt * 34;
      } else if (s.glance > 0) {
        s.glance -= dt;
        s.heat -= dt * 17;
      } else {
        s.heat += dt * 13;
      }
    } else {
      s.glance = Math.min(WICK_GLANCE, s.glance + (dt * WICK_GLANCE) / 11);
      s.heat += dt * byHour(WICK_RATE, this.hour) * this.pace;
    }
    s.heat = Math.max(0, s.heat);

    if (s.heat >= 100) {
      // Never overlap his sprint with the moth's demand for total darkness.
      if (this.moth.atHatch) {
        s.heat = 99;
        return;
      }
      s.heat = 100;
      s.runLength = s.running = byHour(WICK_RUN, this.hour) / (this.hard ? 1.12 : 1);
      this.setWickStage(3);
      this.emit({ type: 'wickStrike' });
      return;
    }
    this.setWickStage(s.heat < 38 ? 0 : s.heat < 70 ? 1 : 2);
  }

  private setWickStage(stage: number): void {
    if (this.wick.stage === stage) return;
    this.wick.stage = stage;
    this.emit({ type: 'wickStage', stage });
  }

  /** Dame Gossamer: crawls the flue toward electric light. At the hatch, only total darkness sends her off. */
  private tickMoth(dt: number): void {
    const s = this.moth;
    if (!s.awake) {
      if (this.hour < (this.hard ? 0 : 1) || this.t < 20) return;
      s.awake = true;
      s.light = 25;
      this.emit({ type: 'mothWake' });
    }

    if (s.atHatch) {
      if (this.sittingInDark) {
        s.dark += dt;
        if (s.dark < 3.6 + this.hour * 0.25) return;
        s.atHatch = s.near = false;
        s.light = this.hour * 3;
        this.emit({ type: 'mothLeave' });
      } else {
        s.dark = Math.max(0, s.dark - dt * 0.8);
        s.limit -= dt * this.pace;
        if (s.limit <= 0) this.enter('moth');
      }
      return;
    }

    const load =
      (this.lamp ? 0.72 : -1.6) +
      (this.hallLit('L') ? 2 : 0) +
      (this.hallLit('R') ? 2 : 0) +
      (this.monitor ? 0.45 : 0) +
      (this.flood ? 2.2 : 0);
    s.light = Math.max(0, s.light + dt * (load > 0 ? load * byHour(MOTH_RATE, this.hour) * this.pace : load));

    if (!s.near && s.light > 72) {
      s.near = true;
      this.emit({ type: 'mothNear' });
    } else if (s.near && s.light < 55) {
      s.near = false;
    }

    if (s.light < 100) return;
    s.light = 100;
    const busy = this.wick.running >= 0 || this.tallow.node === 'doorR' || this.snuffAtDoor;
    if (busy) return;
    s.atHatch = true;
    s.dark = 0;
    s.limit = byHour(MOTH_LIMIT, this.hour);
    this.emit({ type: 'mothHatch' });
  }

  get snuffAtDoor(): boolean {
    return this.snuff.node === 'doorL' || this.snuff.node === 'doorR';
  }

  /** The Snuffer: extinguishes whatever room he is in. Floodlight drives him back a room; a dead hall light means he is there. */
  private tickSnuff(dt: number): void {
    const s = this.snuff;
    if (!s.awake) {
      if (this.hour < (this.hard ? 1 : 2)) return;
      s.awake = true;
      this.emit({ type: 'snuffWake' });
    }

    if (this.snuffAtDoor) {
      const side: Side = s.node === 'doorL' ? 'L' : 'R';
      if (this.doors[side]) {
        s.wait -= dt;
        s.grace = Math.max(s.grace, 1.6);
        if (s.wait > 0) return;
        s.node = 'vats';
        s.timer = this.jitter(byHour(SNUFF_INTERVAL, this.hour)) + 4;
        this.emit({ type: 'snuffLeave', side });
      } else {
        s.grace -= dt * this.pace;
        if (s.grace <= 0) this.enter('snuff');
      }
      return;
    }

    if (this.watching(s.node) && this.flood) {
      s.flooded += dt;
      if (s.flooded >= SNUFF_FLOOD_TO_REPEL && s.node !== 'vats') {
        s.node = s.node === 'dining' ? 'vats' : 'dining';
        s.flooded = 0;
        s.timer = this.jitter(byHour(SNUFF_INTERVAL, this.hour)) + 4;
        this.emit({ type: 'snuffRepelled', to: s.node });
      }
      return;
    }
    s.flooded = Math.max(0, s.flooded - dt);

    s.timer -= dt * this.pace * (this.lamp ? 1 : 2);
    if (s.timer > 0) return;

    const from = s.node;
    let to: Node;
    if (from === 'vats') {
      to = 'dining';
    } else if (from === 'dining') {
      const other: Side = s.lastSide === 'L' ? 'R' : 'L';
      s.lastSide = this.rnd() < 0.65 ? other : s.lastSide;
      to = s.lastSide === 'L' ? 'west' : 'east';
    } else {
      to = from === 'west' ? 'doorL' : 'doorR';
    }
    s.node = to;
    s.timer = this.jitter(byHour(SNUFF_INTERVAL, this.hour));
    this.emit({ type: 'snuffMove', from, to });
    if (to === 'doorL' || to === 'doorR') {
      s.grace = byHour(SNUFF_GRACE, this.hour);
      s.wait = 5 + this.rnd() * 2.5;
      this.emit({ type: 'snuffDoor', side: to === 'doorL' ? 'L' : 'R' });
    }
  }

  private enter(who: Killer): void {
    if (this.intruder || this.phase !== 'playing') return;
    if (!this.monitor) {
      this.kill(who);
      return;
    }
    this.intruder = { who, timer: 5 };
    this.emit({ type: 'intruder', who });
  }

  private kill(who: Killer): void {
    this.phase = 'dead';
    this.killer = who;
    this.monitor = this.flood = false;
    this.hall = { L: false, R: false };
    this.emit({ type: 'kill', who });
  }

  private emit(e: SimEvent): void {
    this.events.push(e);
  }

  private flush(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}
