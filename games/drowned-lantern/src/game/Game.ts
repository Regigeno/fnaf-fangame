import {
  BELLOW_DOOR_PATIENCE,
  BELLOW_DRAIN,
  BELLOW_TRAVEL_TIME,
  BELLOW_WATCH_RESTORE,
  DRAIN_BASE,
  DRAIN_CAMERA,
  DRAIN_DOOR,
  DRAIN_LIGHT,
  DRAIN_VENT,
  KEEPER_DOOR_PATIENCE,
  KEEPER_LEVEL,
  KEEPER_MOVE_INTERVAL,
  KEEPER_OFFICE_GRACE,
  KEEPER_PATH,
  MUR_LEVEL,
  MUR_MOVE_INTERVAL,
  MUR_PATH,
  MUR_VENT_PATIENCE,
  NIGHT_LENGTH,
  POWER_OUT_ATTACK_MAX,
  POWER_OUT_ATTACK_MIN,
  SECONDS_PER_HOUR,
  START_POWER,
} from './config';
import type {
  AnimatronicId,
  CameraId,
  GameEvent,
  GameSnapshot,
  NightStats,
  Scene,
} from './types';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface GameOptions {
  seed?: number;
  onEvent?: (event: GameEvent) => void;
  secretCamUnlocked?: boolean;
}

const JUMPSCARE_DURATION = 1.15;

export class Game {
  private rng: () => number;
  private onEvent: (event: GameEvent) => void;
  private scene: Scene = 'menu';
  private nightSeconds = 0;
  private hour = 0;
  private power = { level: START_POWER, out: false, outTimer: 0, attackAt: 10 };
  private controls = {
    leftDoor: false,
    rightDoor: false,
    ventSealed: false,
    leftLight: false,
    rightLight: false,
    cameraUp: false,
    currentCam: 'cam02' as CameraId,
  };
  private keeper = { step: 0, doorTimer: 0, officeTimer: 0, atDoor: false, moveTimer: 8 };
  private mur = { step: 0, ventTimer: 0, atVent: false, moveTimer: 10 };
  private bellow = {
    wind: 100,
    hunting: false,
    travelTimer: 0,
    atDoor: false,
    doorTimer: 0,
    stepTimer: 2,
  };
  private killer: AnimatronicId | null = null;
  private jumpscareTimer = 0;
  private staticBurst = 0;
  private message: string | null = null;
  private messageTimer = 0;
  private secretCamUnlocked: boolean;
  private stats: NightStats = {
    powerUsed: 0,
    doorToggles: 0,
    cameraToggles: 0,
    scares: 0,
    survivedSeconds: 0,
  };
  private keeperBlockTimer = 0;
  private murBlockTimer = 0;
  private bellowBlockTimer = 0;
  private elapsed = 0;

  constructor(options: GameOptions = {}) {
    this.rng = mulberry32(options.seed ?? (Date.now() & 0xffffffff));
    this.onEvent = options.onEvent ?? (() => {});
    this.secretCamUnlocked = options.secretCamUnlocked ?? false;
  }

  startNight(): void {
    this.scene = 'intro';
    this.nightSeconds = 0;
    this.hour = 0;
    this.power = {
      level: START_POWER,
      out: false,
      outTimer: 0,
      attackAt:
        POWER_OUT_ATTACK_MIN +
        this.rng() * (POWER_OUT_ATTACK_MAX - POWER_OUT_ATTACK_MIN),
    };
    this.controls = {
      leftDoor: false,
      rightDoor: false,
      ventSealed: false,
      leftLight: false,
      rightLight: false,
      cameraUp: false,
      currentCam: 'cam02',
    };
    this.keeper = { step: 0, doorTimer: 0, officeTimer: 0, atDoor: false, moveTimer: 8 };
    this.mur = { step: 0, ventTimer: 0, atVent: false, moveTimer: 11 };
    this.bellow = {
      wind: 100,
      hunting: false,
      travelTimer: 0,
      atDoor: false,
      doorTimer: 0,
      stepTimer: 2,
    };
    this.killer = null;
    this.jumpscareTimer = 0;
    this.staticBurst = 0;
    this.message = null;
    this.messageTimer = 0;
    this.stats = {
      powerUsed: 0,
      doorToggles: 0,
      cameraToggles: 0,
      scares: 0,
      survivedSeconds: 0,
    };
    this.keeperBlockTimer = 0;
    this.murBlockTimer = 0;
    this.bellowBlockTimer = 0;
    this.elapsed = 0;
  }

  beginShift(): void {
    if (this.scene === 'intro') this.scene = 'office';
  }

  goToMenu(): void {
    this.scene = 'menu';
  }

  get sceneName(): Scene {
    return this.scene;
  }

  get currentHour(): number {
    return this.hour;
  }

  get isSecretCamUnlocked(): boolean {
    return this.secretCamUnlocked;
  }

  private emit(event: GameEvent): void {
    this.onEvent(event);
  }

  private sound(
    name: Extract<GameEvent, { type: 'sound' }>['name'],
    pan?: number,
    intensity?: number,
  ): void {
    this.emit({ type: 'sound', name, pan, intensity });
  }

  private notify(text: string, seconds = 3): void {
    this.message = text;
    this.messageTimer = seconds;
  }

  private startJumpscare(who: AnimatronicId): void {
    if (this.scene !== 'office') return;
    this.scene = 'jumpscare';
    this.killer = who;
    this.jumpscareTimer = 0;
    this.stats.scares += 1;
    this.controls.cameraUp = false;
    this.controls.leftLight = false;
    this.controls.rightLight = false;
    this.emit({ type: 'jumpscare', who });
  }

  toggleLeftDoor(): void {
    if (this.scene !== 'office' || this.power.out) return;
    this.controls.leftDoor = !this.controls.leftDoor;
    this.stats.doorToggles += 1;
    this.sound(this.controls.leftDoor ? 'door' : 'doorOpen', -0.8);
  }

  toggleRightDoor(): void {
    if (this.scene !== 'office' || this.power.out) return;
    this.controls.rightDoor = !this.controls.rightDoor;
    this.stats.doorToggles += 1;
    this.sound(this.controls.rightDoor ? 'door' : 'doorOpen', 0.8);
  }

  toggleVent(): void {
    if (this.scene !== 'office' || this.power.out) return;
    this.controls.ventSealed = !this.controls.ventSealed;
    this.stats.doorToggles += 1;
    this.sound(this.controls.ventSealed ? 'door' : 'doorOpen', 0.5);
  }

  setLeftLight(on: boolean): void {
    if (this.scene !== 'office' || this.power.out) return;
    if (this.controls.leftLight !== on) this.sound('light', -0.7);
    this.controls.leftLight = on;
  }

  setRightLight(on: boolean): void {
    if (this.scene !== 'office' || this.power.out) return;
    if (this.controls.rightLight !== on) this.sound('light', 0.7);
    this.controls.rightLight = on;
  }

  toggleCamera(): void {
    if (this.scene !== 'office' || this.power.out) return;
    this.controls.cameraUp = !this.controls.cameraUp;
    this.stats.cameraToggles += 1;
    this.staticBurst = 1;
    this.sound(this.controls.cameraUp ? 'camUp' : 'camDown');
  }

  selectCamera(id: CameraId): void {
    if (this.scene !== 'office' || this.power.out) return;
    if (id === 'cam00' && !this.secretCamUnlocked) return;
    if (!this.controls.cameraUp) return;
    if (this.controls.currentCam !== id) {
      this.controls.currentCam = id;
      this.staticBurst = 1;
      this.sound('camSwitch');
    }
  }

  discoverSecret(): boolean {
    if (this.secretCamUnlocked) return true;
    if (this.hour < 3 || this.scene !== 'office') return false;
    this.secretCamUnlocked = true;
    this.emit({ type: 'secretFound' });
    this.sound('secret');
    this.notify('A hidden frequency answers: CAM 00 — LAMP ROOM', 5);
    return true;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    this.elapsed += dt;
    if (this.staticBurst > 0) this.staticBurst = Math.max(0, this.staticBurst - dt * 2.4);
    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) this.message = null;
    }

    if (this.scene === 'jumpscare') {
      this.jumpscareTimer += dt;
      if (this.jumpscareTimer >= JUMPSCARE_DURATION) this.scene = 'gameover';
      return;
    }
    if (this.scene !== 'office') return;

    this.stats.survivedSeconds += dt;
    this.nightSeconds += dt;
    const nextHour = Math.min(6, Math.floor(this.nightSeconds / SECONDS_PER_HOUR));
    if (nextHour !== this.hour) {
      this.hour = nextHour;
      this.emit({ type: 'hour', hour: this.hour });
      this.sound('toll');
      if (this.hour >= 6) {
        this.scene = 'victory';
        this.controls.cameraUp = false;
        this.controls.leftLight = false;
        this.controls.rightLight = false;
        this.emit({ type: 'victory' });
        this.sound('chime');
        return;
      }
    }

    this.updatePower(dt);
    if (this.power.out) {
      this.power.outTimer += dt;
      if (this.power.outTimer >= this.power.attackAt) this.startJumpscare('keeper');
      return;
    }

    this.updateKeeper(dt);
    this.updateMur(dt);
    this.updateBellow(dt);
  }

  private updatePower(dt: number): void {
    let drain = DRAIN_BASE;
    if (this.controls.leftDoor) drain += DRAIN_DOOR;
    if (this.controls.rightDoor) drain += DRAIN_DOOR;
    if (this.controls.ventSealed) drain += DRAIN_VENT;
    if (this.controls.leftLight) drain += DRAIN_LIGHT;
    if (this.controls.rightLight) drain += DRAIN_LIGHT;
    if (this.controls.cameraUp) drain += DRAIN_CAMERA;
    this.power.level = Math.max(0, this.power.level - drain * dt);
    this.stats.powerUsed += drain * dt;
    if (this.power.level <= 0) {
      this.power.out = true;
      this.power.outTimer = 0;
      this.controls.leftDoor = false;
      this.controls.rightDoor = false;
      this.controls.ventSealed = false;
      this.controls.leftLight = false;
      this.controls.rightLight = false;
      this.controls.cameraUp = false;
      this.emit({ type: 'powerDown' });
      this.sound('powerDown');
      this.notify('POWER RESERVE DEPLETED', 4);
    }
  }

  private updateKeeper(dt: number): void {
    if (this.keeper.step === 5) {
      this.keeper.officeTimer += dt;
      if (this.keeper.officeTimer >= KEEPER_OFFICE_GRACE) this.startJumpscare('keeper');
      return;
    }

    if (this.keeper.atDoor) {
      this.keeper.doorTimer += dt;
      if (this.controls.leftDoor) {
        this.keeperBlockTimer += dt;
        if (this.keeperBlockTimer >= 1.1) {
          this.keeper.atDoor = false;
          this.keeper.step = 1 + Math.floor(this.rng() * 2);
          this.keeper.doorTimer = 0;
          this.keeperBlockTimer = 0;
          this.keeper.moveTimer = KEEPER_MOVE_INTERVAL[this.hour] + 2;
          this.emit({ type: 'doorBlock', who: 'keeper' });
          this.sound('bang', -0.9, 1);
        }
      } else {
        this.keeperBlockTimer = 0;
        if (this.keeper.doorTimer >= KEEPER_DOOR_PATIENCE) {
          this.keeper.step = 5;
          this.keeper.officeTimer = 0;
          this.keeper.atDoor = false;
          this.sound('footstep', -0.4, 1);
          this.notify('The left doorway has gone quiet.', 2.5);
        }
      }
      return;
    }

    this.keeper.moveTimer -= dt;
    if (this.keeper.moveTimer > 0) return;
    this.keeper.moveTimer = KEEPER_MOVE_INTERVAL[this.hour];
    const roll = 1 + Math.floor(this.rng() * 20);
    if (roll > KEEPER_LEVEL[this.hour]) return;

    this.keeper.step = Math.min(KEEPER_PATH.length - 1, this.keeper.step + 1);
    this.sound('footstep', -0.6 + this.keeper.step * 0.15, 0.6 + this.keeper.step * 0.08);
    if (this.keeper.step === 4) {
      this.keeper.atDoor = true;
      this.keeper.doorTimer = 0;
      this.keeperBlockTimer = 0;
      this.sound('toll', -0.8);
    }
  }

  private updateMur(dt: number): void {
    if (this.mur.atVent) {
      this.mur.ventTimer += dt;
      if (this.controls.ventSealed) {
        this.murBlockTimer += dt;
        if (this.murBlockTimer >= 0.9) {
          this.mur.atVent = false;
          this.mur.step = 1;
          this.mur.ventTimer = 0;
          this.murBlockTimer = 0;
          this.mur.moveTimer = MUR_MOVE_INTERVAL[this.hour] + 3;
          this.emit({ type: 'ventBlock' });
          this.sound('bang', 0.8, 0.8);
        }
      } else {
        this.murBlockTimer = 0;
        if (this.mur.ventTimer >= MUR_VENT_PATIENCE) this.startJumpscare('mur');
      }
      return;
    }

    // Mur rides the electrical hum of the camera system and only moves while it is up.
    if (!this.controls.cameraUp) return;
    this.mur.moveTimer -= dt;
    if (this.mur.moveTimer > 0) return;
    this.mur.moveTimer = MUR_MOVE_INTERVAL[this.hour];
    const roll = 1 + Math.floor(this.rng() * 20);
    if (roll > MUR_LEVEL[this.hour]) return;

    this.mur.step = Math.min(MUR_PATH.length - 1, this.mur.step + 1);
    this.sound('skitter', this.mur.step * 0.25, 0.5 + this.mur.step * 0.15);
    if (this.mur.step === 3) {
      this.mur.atVent = true;
      this.mur.ventTimer = 0;
      this.murBlockTimer = 0;
      this.sound('whisper', 0.9, 1);
      this.notify('A wet clicking sound comes from the right vent.', 3);
    }
  }

  private updateBellow(dt: number): void {
    if (this.bellow.atDoor) {
      this.bellow.doorTimer += dt;
      if (this.controls.rightDoor) {
        this.bellowBlockTimer += dt;
        if (this.bellowBlockTimer >= 1.1) {
          this.bellow.atDoor = false;
          this.bellow.hunting = false;
          this.bellow.wind = Math.max(this.bellow.wind, 48);
          this.bellow.doorTimer = 0;
          this.bellowBlockTimer = 0;
          this.emit({ type: 'doorBlock', who: 'bellow' });
          this.sound('bang', 0.9, 1.2);
        }
      } else {
        this.bellowBlockTimer = 0;
        if (this.bellow.doorTimer >= BELLOW_DOOR_PATIENCE) this.startJumpscare('bellow');
      }
      return;
    }

    if (this.bellow.hunting) {
      this.bellow.travelTimer -= dt;
      this.bellow.stepTimer -= dt;
      if (this.bellow.stepTimer <= 0) {
        this.bellow.stepTimer = 1.6;
        this.sound('heavyStep', 0.5, 1);
      }
      if (this.bellow.travelTimer <= 0) {
        this.bellow.atDoor = true;
        this.bellow.doorTimer = 0;
        this.bellowBlockTimer = 0;
        this.sound('sonar', 0.9, 1);
        this.notify('Something enormous is breathing at the right door.', 3);
      }
      return;
    }

    const watched =
      this.controls.cameraUp && this.controls.currentCam === 'cam08';
    if (watched) {
      this.bellow.wind = Math.min(100, this.bellow.wind + BELLOW_WATCH_RESTORE * dt);
    } else {
      this.bellow.wind -= BELLOW_DRAIN[this.hour] * dt;
    }
    if (this.bellow.wind <= 0) {
      this.bellow.wind = 0;
      this.bellow.hunting = true;
      this.bellow.travelTimer = BELLOW_TRAVEL_TIME[this.hour];
      this.bellow.stepTimer = 1;
      this.sound('sonar', 0, 1.2);
      this.notify('The pressure gauge in The Hold has flatlined.', 3.5);
    }
  }

  getSnapshot(): GameSnapshot {
    const hourProgress =
      this.hour >= 6 ? 1 : (this.nightSeconds % SECONDS_PER_HOUR) / SECONDS_PER_HOUR;
    return {
      scene: this.scene,
      hour: this.hour,
      hourProgress,
      nightSeconds: this.nightSeconds,
      power: {
        level: this.power.level,
        out: this.power.out,
        outTimer: this.power.outTimer,
      },
      controls: { ...this.controls },
      keeper: {
        step: this.keeper.step,
        doorTimer: this.keeper.doorTimer,
        atDoor: this.keeper.atDoor,
        moveTimer: this.keeper.moveTimer,
      },
      mur: {
        step: this.mur.step,
        ventTimer: this.mur.ventTimer,
        atVent: this.mur.atVent,
        moveTimer: this.mur.moveTimer,
      },
      bellow: {
        wind: this.bellow.wind,
        hunting: this.bellow.hunting,
        travelTimer: this.bellow.travelTimer,
        atDoor: this.bellow.atDoor,
        doorTimer: this.bellow.doorTimer,
      },
      killer: this.killer,
      jumpscareTimer: this.jumpscareTimer,
      staticBurst: this.staticBurst,
      message: this.message,
      messageTimer: this.messageTimer,
      unlockedSecretCam: this.secretCamUnlocked,
      stats: { ...this.stats },
    };
  }

  get nightLength(): number {
    return NIGHT_LENGTH;
  }
}