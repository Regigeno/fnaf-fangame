/**
 * MIDNIGHT MENAGERIE — night-shift game logic.
 * Time, power, doors, lights, cameras and the AI of the four automata.
 */

import { Sound } from './audio';
import type { OfficeView, Occupant, RoomId, Who } from './art';

export const HOUR_SECONDS = 55;
export const NIGHT_HOURS = 6;
export const NIGHT_SECONDS = HOUR_SECONDS * NIGHT_HOURS;

export type Loc = RoomId | 'doorL' | 'doorR';
export type DoorSide = 'left' | 'right';
export type Phase = 'playing' | 'jumpscare' | 'win';
export type BlackoutPhase = 'blackout' | 'vesper' | 'dark' | null;

export const CAM_ORDER: RoomId[] = [
  'stage',
  'workshop',
  'westhall',
  'foyer',
  'gallery',
  'easthall',
  'storage',
  'atrium',
];

interface Mover {
  who: Who;
  pos: Loc;
  timer: number;
  interval: number;
  atDoorOpen: number; // seconds spent at an open door
  atDoorClosed: number; // seconds spent at a closed door
}

function d20(): number {
  return 1 + Math.floor(Math.random() * 20);
}

function panFor(loc: Loc): number {
  switch (loc) {
    case 'workshop':
    case 'westhall':
      return -0.65;
    case 'doorL':
      return -0.9;
    case 'gallery':
    case 'easthall':
      return 0.65;
    case 'doorR':
      return 0.9;
    default:
      return Math.random() * 0.4 - 0.2;
  }
}

function nearFor(loc: Loc): number {
  if (loc === 'doorL' || loc === 'doorR') return 1;
  if (loc === 'westhall' || loc === 'easthall') return 0.7;
  if (loc === 'foyer') return 0.5;
  return 0.3;
}

export class NightState {
  readonly overtime: boolean;

  time = 0;
  hour = 0;
  power = 100;
  phase: Phase = 'playing';
  killer: Who | null = null;
  scareT = 0;
  winT = 0;

  doors: Record<DoorSide, boolean> = { left: false, right: false };
  doorAnim: Record<DoorSide, number> = { left: 0, right: 0 };
  lights: Record<DoorSide, boolean> = { left: false, right: false };
  camUp = false;
  cam: RoomId = 'stage';

  // stats
  closeCalls = 0;
  pipBangs = 0;
  camsChecked = 0;

  // events / flavor
  glitchT = 0;
  creakTimer = 9;
  posterVariant: 0 | 1 = 0;
  blackout: BlackoutPhase = null;
  blackoutT = 0;
  blackoutNext = 0;
  graceT = 30; // opening grace period while the memo is up

  // the four
  vesper: Mover = { who: 'vesper', pos: 'gallery', timer: 5, interval: 4.6, atDoorOpen: 0, atDoorClosed: 0 };
  brass: Mover = { who: 'brass', pos: 'workshop', timer: 6, interval: 3.8, atDoorOpen: 0, atDoorClosed: 0 };
  maestro: Mover = { who: 'maestro', pos: 'stage', timer: 8, interval: 6.5, atDoorOpen: 0, atDoorClosed: 0 };

  maestroTempo = 46;
  private tickTimer = 1;
  private crescendoPulse = 0;

  // Pip
  pipPhase = 0; // 0 dormant, 1 stirring, 2 missing, 3 running
  pipProgress = 0;
  pipRunSide: DoorSide = 'left';
  pipRunT = 0;
  pipWarnT = 0;
  pipInOffice = false;
  pipOfficeT = 0;

  constructor(overtime: boolean) {
    this.overtime = overtime;
    if (overtime) {
      this.maestroTempo = 66;
      this.graceT = 8;
    }
  }

  // ------------------------------------------------------------------ inputs

  toggleDoor(side: DoorSide): void {
    if (this.phase !== 'playing' || this.blackout !== null) return;
    this.doors[side] = !this.doors[side];
    Sound.door(!this.doors[side]);
    const at = side === 'left' ? this.atDoor('left') : this.atDoor('right');
    if (this.doors[side] && at) {
      this.closeCalls++;
      Sound.stinger();
    }
  }

  toggleLight(side: DoorSide): void {
    if (this.phase !== 'playing' || this.blackout !== null) return;
    this.lights[side] = !this.lights[side];
    Sound.setLightHum(side, this.lights[side]);
  }

  setCamUp(up: boolean): void {
    if (this.phase !== 'playing' || this.blackout !== null) {
      if (this.camUp !== up && up === false) {
        this.camUp = false;
        Sound.setStatic(false);
      }
      return;
    }
    if (this.camUp === up) return;
    this.camUp = up;
    if (up) {
      Sound.camOpen();
      Sound.setStatic(true);
      this.camsChecked++;
      // Pip's office apparition is dispelled by raising the monitor
      if (this.pipInOffice) {
        this.pipInOffice = false;
        this.pipOfficeT = 0;
        Sound.whisper();
      }
    } else {
      Sound.camOpen();
      Sound.setStatic(false);
      // the apparition may be waiting when the monitor comes down
      if (this.hour >= 2 && !this.pipInOffice && this.pipPhase < 3) {
        const chance = 0.028 + this.hour * 0.008 + (this.overtime ? 0.03 : 0);
        if (Math.random() < chance) {
          this.pipInOffice = true;
          this.pipOfficeT = 4.0;
          Sound.giggle(0);
        }
      }
    }
  }

  selectCam(room: RoomId): void {
    if (this.phase !== 'playing' || this.blackout !== null) return;
    if (!this.camUp || this.cam === room) return;
    this.cam = room;
    Sound.camSwitch();
    this.camsChecked++;
  }

  // ------------------------------------------------------------------ helpers

  atDoor(side: DoorSide): Who | null {
    const loc: Loc = side === 'left' ? 'doorL' : 'doorR';
    if (this.vesper.pos === loc) return 'vesper';
    if (this.brass.pos === loc) return 'brass';
    if (this.maestro.pos === loc) return 'maestro';
    return null;
  }

  private aiFor(m: Mover): number {
    const h = Math.min(this.hour, 5);
    let ai: number;
    switch (m.who) {
      case 'vesper':
        ai = 2 + h * 1.4;
        break;
      case 'brass':
        ai = 1.5 + h * 1.5;
        break;
      default:
        ai = 1 + h * 1.2;
        break;
    }
    if (this.overtime) ai += 3;
    return Math.min(20, ai);
  }

  private nextStep(m: Mover): Loc | null {
    switch (m.who) {
      case 'vesper':
        if (this.vesper.pos === 'gallery') return 'foyer';
        if (this.vesper.pos === 'foyer') return 'easthall';
        if (this.vesper.pos === 'easthall') return 'doorR';
        return 'gallery';
      case 'brass':
        if (this.brass.pos === 'workshop') return 'westhall';
        if (this.brass.pos === 'westhall') return 'doorL';
        return 'workshop';
      default:
        if (this.maestro.pos === 'stage') return 'foyer';
        if (this.maestro.pos === 'foyer')
          return Math.random() < 0.5 ? 'westhall' : 'easthall';
        if (this.maestro.pos === 'westhall') return 'doorL';
        if (this.maestro.pos === 'easthall') return 'doorR';
        return 'stage';
    }
  }

  private doorOccupied(loc: Loc): boolean {
    if (loc !== 'doorL' && loc !== 'doorR') return false;
    return this.vesper.pos === loc || this.brass.pos === loc || this.maestro.pos === loc;
  }

  private tryMove(m: Mover): void {
    const next = this.nextStep(m);
    if (!next || next === m.pos) return;
    if (this.doorOccupied(next)) return; // only one at a door at a time
    m.pos = next;
    m.atDoorOpen = 0;
    m.atDoorClosed = 0;
    Sound.footstep(panFor(next), nearFor(next), m.who === 'brass');
  }

  private kill(who: Who): void {
    if (this.phase !== 'playing') return;
    this.phase = 'jumpscare';
    this.killer = who;
    this.scareT = 0;
    this.camUp = false;
    Sound.setStatic(false);
    Sound.setLightHum('left', false);
    Sound.setLightHum('right', false);
    Sound.stopFan();
    Sound.stopMusicBox();
    Sound.jumpscare(who);
  }

  private win(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'win';
    this.winT = 0;
    this.camUp = false;
    Sound.setStatic(false);
    Sound.setLightHum('left', false);
    Sound.setLightHum('right', false);
    Sound.stopFan();
    Sound.stopMusicBox();
    Sound.stopAmbience();
    Sound.chime6am();
  }

  // ------------------------------------------------------------------ update

  update(dt: number): void {
    if (this.phase === 'jumpscare') {
      this.scareT += dt;
      return;
    }
    if (this.phase === 'win') {
      this.winT += dt;
      return;
    }

    // ---- time & hours
    this.time += dt;
    const newHour = Math.min(NIGHT_HOURS, Math.floor(this.time / HOUR_SECONDS));
    if (newHour !== this.hour) {
      this.hour = newHour;
      if (this.hour >= NIGHT_HOURS) {
        this.win();
        return;
      }
      Sound.hourChime();
      // rare flavor events on the hour
      if (Math.random() < 0.22) this.posterVariant = 1;
      if (Math.random() < 0.3) Sound.whisper();
    }

    if (this.glitchT > 0) this.glitchT -= dt;
    this.creakTimer -= dt;
    if (this.creakTimer <= 0) {
      this.creakTimer = 8 + Math.random() * 16;
      Sound.creak();
    }

    // ---- door animation
    for (const side of ['left', 'right'] as const) {
      const target = this.doors[side] ? 1 : 0;
      const cur = this.doorAnim[side];
      const speed = 5.5;
      this.doorAnim[side] =
        cur < target ? Math.min(target, cur + dt * speed) : Math.max(target, cur - dt * speed);
    }

    // ---- blackout sequence overrides everything
    if (this.blackout !== null) {
      this.updateBlackout(dt);
      return;
    }

    if (this.graceT > 0) this.graceT -= dt;

    // ---- power
    const usage = this.usageBars();
    const drainPerBar = this.overtime ? 0.125 : 0.093;
    this.power -= usage * drainPerBar * dt;
    if (this.power <= 0) {
      this.power = 0;
      this.beginBlackout();
      return;
    }

    // ---- movers
    if (this.graceT <= 0) {
      this.updateMover(this.vesper, dt, 3.0, 4.5);
      // Brass only advances while unobserved — a tin soldier hates an audience
      const brassObserved = this.camUp && this.cam === this.brass.pos;
      if (!brassObserved) this.updateMover(this.brass, dt, 2.3, 3.8);
      this.updateMover(this.maestro, dt, 3.2, 5.0);
      this.updateMaestroTempo(dt);
    }

    // ---- Pip
    this.updatePip(dt);

    // ---- office apparition countdown
    if (this.pipInOffice) {
      this.pipOfficeT -= dt;
      if (this.pipOfficeT <= 0) {
        this.kill('pip');
      }
    }
  }

  private updateMover(m: Mover, dt: number, openGrace: number, closedRetreat: number): void {
    if (m.pos === 'doorL' || m.pos === 'doorR') {
      const side: DoorSide = m.pos === 'doorL' ? 'left' : 'right';
      if (this.doors[side]) {
        m.atDoorClosed += dt;
        m.atDoorOpen = 0;
        if (m.atDoorClosed >= closedRetreat) {
          // gives up, shuffles back to its display
          const home: Loc = m.who === 'vesper' ? 'gallery' : m.who === 'brass' ? 'workshop' : 'stage';
          m.pos = home;
          m.atDoorClosed = 0;
          m.timer = m.interval * (1 + Math.random() * 0.5);
          Sound.footstep(panFor(home), 0.25, m.who === 'brass');
        }
      } else {
        m.atDoorOpen += dt;
        if (m.atDoorOpen >= openGrace) {
          this.kill(m.who);
        }
      }
      return;
    }
    m.timer -= dt;
    if (m.timer <= 0) {
      m.timer = m.interval * (0.75 + Math.random() * 0.5);
      if (d20() <= this.aiFor(m)) {
        this.tryMove(m);
      }
    }
  }

  private updateMaestroTempo(dt: number): void {
    const watched = this.camUp && this.cam === this.maestro.pos;
    if (watched) {
      this.maestroTempo = Math.max(40, this.maestroTempo - 7 * dt);
    } else {
      this.maestroTempo += (1.1 + this.hour * 0.22 + (this.overtime ? 0.8 : 0)) * dt;
    }
    // his beat is audible from the office — pace quickens, danger quickens
    this.tickTimer -= dt;
    if (this.tickTimer <= 0) {
      this.tickTimer = 60 / this.maestroTempo;
      const vol = 0.02 + Math.min(0.06, (this.maestroTempo - 40) / 1400);
      Sound.tick(panFor(this.maestro.pos), vol);
    }
    if (this.maestroTempo >= 150) {
      // CRESCENDO — the whole menagerie moves at once
      this.maestroTempo = 84;
      this.crescendoPulse = 1;
      this.glitchT = Math.max(this.glitchT, 0.5);
      Sound.stinger();
      for (const m of [this.vesper, this.brass, this.maestro]) {
        if (m.pos !== 'doorL' && m.pos !== 'doorR' && d20() <= this.aiFor(m) + 6) {
          this.tryMove(m);
        }
      }
    }
    if (this.crescendoPulse > 0) this.crescendoPulse = Math.max(0, this.crescendoPulse - dt);
  }

  private updatePip(dt: number): void {
    if (this.pipPhase === 3) {
      // sprinting toward a door
      this.pipRunT -= dt;
      if (this.pipRunT <= 0) {
        const side = this.pipRunSide;
        if (this.doors[side]) {
          // THUD THUD THUD — turned away at the threshold
          Sound.bang(side === 'left' ? -0.9 : 0.9);
          this.pipBangs++;
          this.closeCalls++;
          this.power = Math.max(0, this.power - (6 + this.hour));
          this.pipPhase = 0;
          this.pipProgress = 12 + this.pipBangs * 8;
        } else {
          this.kill('pip');
        }
      }
      return;
    }
    if (this.pipWarnT > 0) {
      // bells and a giggle — he is coming down from the atrium
      this.pipWarnT -= dt;
      if (this.pipWarnT <= 0) {
        this.pipPhase = 3;
        this.pipRunT = 1.9;
        this.pipRunSide = Math.random() < 0.5 ? 'left' : 'right';
        Sound.pipSprint(this.pipRunSide === 'left' ? -0.8 : 0.8);
      }
      return;
    }
    // he does not stir while the new watchman reads the memo
    if (this.graceT > 0) return;
    const watched = this.camUp && this.cam === 'atrium';
    if (watched) {
      this.pipProgress = Math.max(0, this.pipProgress - 7 * dt);
      // attention settles him back onto his hook
      if (this.pipPhase === 2 && this.pipProgress < 78) this.pipPhase = 1;
      if (this.pipPhase === 1 && this.pipProgress < 40) this.pipPhase = 0;
    } else {
      this.pipProgress += (1.3 + this.hour * 0.65 + (this.overtime ? 1.4 : 0)) * dt;
    }
    const threshold = 115;
    if (this.pipPhase === 0 && this.pipProgress >= threshold * 0.4) {
      this.pipPhase = 1;
      Sound.bell(0.2, 0.06);
    } else if (this.pipPhase === 1 && this.pipProgress >= threshold * 0.78) {
      this.pipPhase = 2;
      Sound.giggle(0.2);
    } else if (this.pipPhase === 2 && this.pipProgress >= threshold) {
      this.pipWarnT = 1.5;
      Sound.bell(-0.3, 0.12);
      Sound.bell(0.3, 0.1);
      Sound.giggle(0);
    }
  }

  private beginBlackout(): void {
    this.blackout = 'blackout';
    this.blackoutT = 0;
    this.blackoutNext = 4 + Math.random() * 4;
    this.doors.left = false;
    this.doors.right = false;
    this.lights.left = false;
    this.lights.right = false;
    this.camUp = false;
    Sound.setStatic(false);
    Sound.setLightHum('left', false);
    Sound.setLightHum('right', false);
    Sound.stopFan();
    Sound.door(false);
    Sound.powerDown();
  }

  private updateBlackout(dt: number): void {
    this.blackoutT += dt;
    if (this.blackout === 'blackout' && this.blackoutT >= this.blackoutNext) {
      this.blackout = 'vesper';
      this.blackoutT = 0;
      this.blackoutNext = 11 + Math.random() * 8;
      Sound.startMusicBox(0.85);
    } else if (this.blackout === 'vesper' && this.blackoutT >= this.blackoutNext) {
      this.blackout = 'dark';
      this.blackoutT = 0;
      this.blackoutNext = 2.5 + Math.random() * 4;
      Sound.stopMusicBox();
    } else if (this.blackout === 'dark' && this.blackoutT >= this.blackoutNext) {
      this.kill('vesper');
    }
  }

  // ------------------------------------------------------------------ views

  usageBars(): number {
    let u = 1;
    if (this.camUp) u++;
    if (this.doors.left) u++;
    if (this.doors.right) u++;
    if (this.lights.left) u++;
    if (this.lights.right) u++;
    return u;
  }

  hourLabel(): string {
    const h = this.hour;
    return h === 0 ? '12 AM' : `${h} AM`;
  }

  occupantsIn(room: RoomId): Occupant[] {
    const occ: Occupant[] = [];
    if (this.vesper.pos === room) occ.push({ who: 'vesper', x: 0, y: 0, s: 0 });
    if (this.brass.pos === room) occ.push({ who: 'brass', x: 0, y: 0, s: 0 });
    if (this.maestro.pos === room) occ.push({ who: 'maestro', x: 0, y: 0, s: 0 });
    if (room === 'atrium' && this.pipPhase < 2) {
      occ.push({ who: 'pip', x: 0, y: 0, s: 0, hanging: true });
    }
    return occ;
  }

  officeView(flicker: number, fanSpeed = 1): OfficeView {
    // during the blackout finale Vesper stands in the right doorway,
    // whatever the exhibit tracker says
    const atRight = this.blackout === 'vesper' ? 'vesper' : this.atDoor('right');
    return {
      doorL: this.doorAnim.left,
      doorR: this.doorAnim.right,
      lightL: this.lights.left,
      lightR: this.lights.right,
      atLeftDoor: this.blackout ? null : this.atDoor('left'),
      atRightDoor: this.blackout === 'dark' ? null : atRight,
      powerOut: this.blackout !== null,
      fanSpeed,
      hour: this.hour,
      posterVariant: this.posterVariant,
      pipInOffice: this.pipInOffice,
      flicker,
    };
  }

  /** Pip status line for the camera HUD. */
  pipStatus(): string {
    switch (this.pipPhase) {
      case 0:
        return 'DORMANT';
      case 1:
        return 'STIRRING';
      case 2:
        return 'UNIT MISSING';
      default:
        return '!! UNIT EN ROUTE !!';
    }
  }
}
