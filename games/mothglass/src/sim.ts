export type Screen =
  | "title"
  | "howto"
  | "nightIntro"
  | "playing"
  | "jumpscare"
  | "gameover"
  | "victory"
  | "ending";

export type CamId =
  | "stage"
  | "westGallery"
  | "dining"
  | "collection"
  | "westHall"
  | "eastHall"
  | "atelier"
  | "vent"
  | "boiler"
  | "entrance";

export type AnimId = "vela" | "bram" | "pip" | "curator";
export type Killer = AnimId | "blackout";

export type VelaLoc = "stage" | "westGallery" | "westHall" | "leftDoor" | "office";
export type BramLoc = "stage" | "dining" | "eastHall" | "rightDoor" | "office";
export type PipLoc = "atelier" | "vent" | "office";
export type CuratorLoc = "case" | "loose" | "office";

export interface Rng {
  next(): number;
}

export class Mulberry32 implements Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state += 0x6d2b79f5;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

export interface AiTable {
  vela: number;
  bram: number;
  pip: number;
  curator: number;
}

export interface GameConfig {
  night: number;
  hourSeconds: number;
  seed: number;
  custom?: AiTable;
}

export interface GameState {
  screen: Screen;
  night: number;
  hour: number;
  hourTimer: number;
  hourSeconds: number;
  power: number;
  usage: number;
  cameraUp: boolean;
  currentCam: CamId;
  look: number;
  leftDoor: boolean;
  rightDoor: boolean;
  leftLight: boolean;
  rightLight: boolean;
  ventShut: boolean;
  lampOn: boolean;
  vela: VelaLoc;
  bram: BramLoc;
  pip: PipLoc;
  pipVent: number;
  curator: CuratorLoc;
  velaDoorTimer: number;
  bramDoorTimer: number;
  pipOfficeTimer: number;
  curatorOfficeTimer: number;
  stareTimer: number;
  collectionWatch: number;
  noise: number;
  moveTimer: number;
  blackoutTimer: number;
  jumpscareTimer: number;
  killer: Killer | null;
  introTimer: number;
  phoneTimer: number;
  phoneLine: number;
  flicker: number;
  mothOnLens: number;
  camStatic: number;
  won: boolean;
  custom?: AiTable;
  rng: Rng;
}

export const CAMERAS: { id: CamId; label: string; short: string }[] = [
  { id: "stage", label: "Show Stage", short: "CAM 01" },
  { id: "westGallery", label: "West Gallery", short: "CAM 02" },
  { id: "dining", label: "East Dining", short: "CAM 03" },
  { id: "collection", label: "Collection Hall", short: "CAM 04" },
  { id: "westHall", label: "West Hall", short: "CAM 05" },
  { id: "eastHall", label: "East Hall", short: "CAM 06" },
  { id: "atelier", label: "Atelier", short: "CAM 07" },
  { id: "vent", label: "Vent Shaft", short: "CAM 08" },
  { id: "boiler", label: "Boiler Room", short: "CAM 09" },
  { id: "entrance", label: "Front Entrance", short: "CAM 10" },
];

export const HOUR_LABELS = ["12 AM", "1 AM", "2 AM", "3 AM", "4 AM", "5 AM", "6 AM"];

const NIGHT_AI: AiTable[] = [
  { vela: 0, bram: 0, pip: 0, curator: 0 },
  { vela: 3, bram: 2, pip: 0, curator: 1 },
  { vela: 5, bram: 4, pip: 3, curator: 2 },
  { vela: 8, bram: 6, pip: 5, curator: 3 },
  { vela: 11, bram: 9, pip: 8, curator: 5 },
  { vela: 14, bram: 12, pip: 11, curator: 6 },
];

const NIGHT_BONUS: AiTable[] = [
  { vela: 0, bram: 0, pip: 0, curator: 0 },
  { vela: 1, bram: 1, pip: 0, curator: 0 },
  { vela: 2, bram: 2, pip: 1, curator: 1 },
  { vela: 3, bram: 3, pip: 2, curator: 1 },
  { vela: 4, bram: 4, pip: 3, curator: 2 },
];

export function aiForNight(night: number, hour: number, custom?: AiTable): AiTable {
  if (custom) {
    const bump = Math.min(hour, 5);
    return {
      vela: Math.min(20, custom.vela + Math.floor(bump / 2)),
      bram: Math.min(20, custom.bram + Math.floor(bump / 2)),
      pip: Math.min(20, custom.pip + Math.floor(bump / 2)),
      curator: Math.min(20, custom.curator + Math.floor(bump / 3)),
    };
  }
  const n = Math.max(1, Math.min(5, night));
  const base = NIGHT_AI[0];
  const peak = NIGHT_AI[n];
  const hourIndex = Math.max(0, Math.min(5, hour));
  const table = NIGHT_AI[Math.min(hourIndex, n)] ?? peak;
  const bonus = NIGHT_BONUS[n - 1];
  if (hourIndex === 0) {
    return { ...base };
  }
  return {
    vela: Math.min(20, table.vela + (hourIndex >= 3 ? bonus.vela : 0)),
    bram: Math.min(20, table.bram + (hourIndex >= 3 ? bonus.bram : 0)),
    pip: Math.min(20, table.pip + (hourIndex >= 2 ? bonus.pip : 0)),
    curator: Math.min(20, table.curator + (hourIndex >= 4 ? bonus.curator : 0)),
  };
}

export function createGame(config: GameConfig): GameState {
  return {
    screen: "nightIntro",
    night: config.night,
    hour: 0,
    hourTimer: 0,
    hourSeconds: config.hourSeconds,
    power: 100,
    usage: 1,
    cameraUp: false,
    currentCam: "stage",
    look: 0.5,
    leftDoor: false,
    rightDoor: false,
    leftLight: false,
    rightLight: false,
    ventShut: false,
    lampOn: true,
    vela: "stage",
    bram: "stage",
    pip: "atelier",
    pipVent: 0,
    curator: "case",
    velaDoorTimer: 0,
    bramDoorTimer: 0,
    pipOfficeTimer: 0,
    curatorOfficeTimer: 0,
    stareTimer: 0,
    collectionWatch: 0,
    noise: 0,
    moveTimer: 0,
    blackoutTimer: 0,
    jumpscareTimer: 0,
    killer: null,
    introTimer: 3.2,
    phoneTimer: 0,
    phoneLine: 0,
    flicker: 0,
    mothOnLens: 0,
    camStatic: 0,
    won: false,
    custom: config.custom,
    rng: new Mulberry32(config.seed),
  };
}

export function usageOf(state: GameState): number {
  if (state.power <= 0) return 0;
  let usage = 1;
  if (state.cameraUp) usage += 1;
  if (state.leftDoor) usage += 1;
  if (state.rightDoor) usage += 1;
  if (state.leftLight) usage += 1;
  if (state.rightLight) usage += 1;
  if (state.ventShut) usage += 1;
  if (state.lampOn) usage += 1;
  return usage;
}

export function drainPerSecond(usage: number): number {
  if (usage <= 0) return 0;
  return 0.055 + (usage - 1) * 0.048;
}

function rollMove(state: GameState, ai: number): boolean {
  if (ai <= 0) return false;
  return Math.floor(state.rng.next() * 20) + 1 <= ai;
}

function velaCam(loc: VelaLoc): CamId | null {
  if (loc === "stage") return "stage";
  if (loc === "westGallery") return "westGallery";
  if (loc === "westHall") return "westHall";
  return null;
}

function bramCam(loc: BramLoc): CamId | null {
  if (loc === "stage") return "stage";
  if (loc === "dining") return "dining";
  if (loc === "eastHall") return "eastHall";
  return null;
}

export function occupants(state: GameState, cam: CamId): AnimId[] {
  const found: AnimId[] = [];
  if (velaCam(state.vela) === cam) found.push("vela");
  if (bramCam(state.bram) === cam) found.push("bram");
  if (cam === "atelier" && state.pip === "atelier") found.push("pip");
  if (cam === "vent" && state.pip === "vent") found.push("pip");
  if (cam === "collection" && state.curator === "case") found.push("curator");
  return found;
}

function advanceVela(state: GameState): void {
  if (state.vela === "stage") state.vela = "westGallery";
  else if (state.vela === "westGallery") state.vela = "westHall";
  else if (state.vela === "westHall") {
    state.vela = "leftDoor";
    state.velaDoorTimer = 0;
  }
}

function retreatVela(state: GameState): void {
  if (state.vela === "leftDoor") state.vela = "westHall";
  else if (state.vela === "westHall") state.vela = "westGallery";
  else if (state.vela === "westGallery") state.vela = "stage";
}

function advanceBram(state: GameState): void {
  if (state.bram === "stage") state.bram = "dining";
  else if (state.bram === "dining") state.bram = "eastHall";
  else if (state.bram === "eastHall") {
    state.bram = "rightDoor";
    state.bramDoorTimer = 0;
  }
}

function retreatBram(state: GameState): void {
  if (state.bram === "rightDoor") state.bram = "eastHall";
  else if (state.bram === "eastHall") state.bram = "dining";
  else if (state.bram === "dining") state.bram = "stage";
}

function kill(state: GameState, killer: Killer): void {
  state.killer = killer;
  state.screen = "jumpscare";
  state.jumpscareTimer = 2.4;
  state.cameraUp = false;
  state.leftLight = false;
  state.rightLight = false;
}

export function toggleCamera(state: GameState): void {
  if (state.screen !== "playing" || state.power <= 0) return;
  state.cameraUp = !state.cameraUp;
  state.camStatic = 0.45;
  state.noise = Math.min(8, state.noise + 1.4);
  if (state.cameraUp) {
    state.leftLight = false;
    state.rightLight = false;
  }
}

export function selectCam(state: GameState, cam: CamId): void {
  if (state.screen !== "playing" || !state.cameraUp || state.power <= 0) return;
  if (state.currentCam !== cam) {
    state.currentCam = cam;
    state.camStatic = 0.35;
    state.stareTimer = 0;
    state.noise = Math.min(8, state.noise + 0.6);
  }
}

export function toggleLeftDoor(state: GameState): void {
  if (state.screen !== "playing" || state.power <= 0 || state.cameraUp) return;
  state.leftDoor = !state.leftDoor;
  state.noise = Math.min(8, state.noise + 1.1);
}

export function toggleRightDoor(state: GameState): void {
  if (state.screen !== "playing" || state.power <= 0 || state.cameraUp) return;
  state.rightDoor = !state.rightDoor;
  state.noise = Math.min(8, state.noise + 1.1);
}

export function setLeftLight(state: GameState, on: boolean): void {
  if (state.screen !== "playing" || state.power <= 0 || state.cameraUp) return;
  if (on) state.rightLight = false;
  state.leftLight = on;
}

export function setRightLight(state: GameState, on: boolean): void {
  if (state.screen !== "playing" || state.power <= 0 || state.cameraUp) return;
  if (on) state.leftLight = false;
  state.rightLight = on;
}

export function toggleVent(state: GameState): void {
  if (state.screen !== "playing" || state.power <= 0) return;
  state.ventShut = !state.ventShut;
}

export function toggleLamp(state: GameState): void {
  if (state.screen !== "playing" || state.power <= 0 || state.cameraUp) return;
  state.lampOn = !state.lampOn;
}

function tickAi(state: GameState, dt: number): void {
  const ai = aiForNight(state.night, state.hour, state.custom);
  state.moveTimer += dt;
  state.noise = Math.max(0, state.noise - dt * 0.35);

  if (state.cameraUp && velaCam(state.vela) === state.currentCam) {
    state.stareTimer += dt;
  } else if (!state.cameraUp || velaCam(state.vela) !== state.currentCam) {
    state.stareTimer = Math.max(0, state.stareTimer - dt * 0.5);
  }

  if (state.cameraUp && state.currentCam === "collection") {
    state.collectionWatch = 0;
  } else {
    state.collectionWatch += dt;
  }

  const interval = state.hour >= 4 ? 2.8 : state.hour >= 2 ? 3.3 : 3.8;
  if (state.moveTimer >= interval) {
    state.moveTimer = 0;

    if (state.vela !== "leftDoor" && state.vela !== "office") {
      const watched = state.cameraUp && velaCam(state.vela) === state.currentCam;
      if (watched && state.stareTimer > 2.4 && state.rng.next() < 0.55) {
        retreatVela(state);
      } else if (!watched && rollMove(state, ai.vela)) {
        advanceVela(state);
      } else if (watched && rollMove(state, Math.max(0, ai.vela - 2))) {
        advanceVela(state);
      }
    }

    if (state.bram !== "rightDoor" && state.bram !== "office") {
      const noiseBoost = state.noise > 2.5 ? 2 : 0;
      if (rollMove(state, ai.bram + noiseBoost)) advanceBram(state);
    }

    if (ai.pip > 0) {
      if (state.pip === "atelier" && rollMove(state, ai.pip)) {
        state.pip = "vent";
        state.pipVent = 1;
      } else if (state.pip === "vent") {
        const watchingVent = state.cameraUp && state.currentCam === "vent";
        if (watchingVent && state.rng.next() < 0.4) {
          state.pipVent = Math.max(1, state.pipVent - 1);
        } else if (rollMove(state, ai.pip + (watchingVent ? -1 : 1))) {
          state.pipVent += 1;
          if (state.pipVent >= 4) {
            if (state.ventShut) {
              state.pipVent = 3;
            } else {
              state.pip = "office";
              state.pipOfficeTimer = 0;
            }
          }
        }
      }
    }

    if (state.curator === "case" && ai.curator > 0 && state.collectionWatch > 10) {
      if (rollMove(state, ai.curator)) state.curator = "loose";
    } else if (state.curator === "loose" && state.cameraUp && state.currentCam === "collection") {
      state.curator = "case";
      state.collectionWatch = 0;
    }
  }

  if (state.vela === "leftDoor") {
    state.velaDoorTimer += dt;
    const wait = 4.6 - Math.min(1.8, ai.vela * 0.12);
    if (state.velaDoorTimer >= wait) {
      if (state.leftDoor) {
        retreatVela(state);
        state.velaDoorTimer = 0;
      } else {
        kill(state, "vela");
      }
    }
  }

  if (state.bram === "rightDoor") {
    state.bramDoorTimer += dt;
    const wait = 5.0 - Math.min(2.0, ai.bram * 0.14);
    if (state.bramDoorTimer >= wait) {
      if (state.rightDoor) {
        retreatBram(state);
        state.bramDoorTimer = 0;
      } else {
        kill(state, "bram");
      }
    }
  }

  if (state.pip === "office") {
    state.pipOfficeTimer += dt;
    if (state.ventShut) {
      state.pip = "vent";
      state.pipVent = 2;
      state.pipOfficeTimer = 0;
    } else if (state.pipOfficeTimer >= 2.8) {
      kill(state, "pip");
    }
  }

  if (state.curator === "loose" && !state.cameraUp && !state.lampOn) {
    state.curatorOfficeTimer += dt;
    if (state.curatorOfficeTimer > 3.5) {
      state.curator = "office";
    }
  } else if (state.curator === "loose") {
    state.curatorOfficeTimer = Math.max(0, state.curatorOfficeTimer - dt);
  }

  if (state.curator === "office") {
    if (state.lampOn && !state.cameraUp) {
      state.curatorOfficeTimer += dt;
      if (state.curatorOfficeTimer > 1.1) {
        state.curator = "case";
        state.curatorOfficeTimer = 0;
        state.collectionWatch = 0;
      }
    } else {
      state.curatorOfficeTimer += dt;
      if (state.curatorOfficeTimer > 4.2) kill(state, "curator");
    }
  }
}

export function tick(state: GameState, dt: number): void {
  if (state.screen === "nightIntro") {
    state.introTimer -= dt;
    if (state.introTimer <= 0) {
      state.screen = "playing";
      state.phoneTimer = 0.8;
    }
    return;
  }

  if (state.screen === "jumpscare") {
    state.jumpscareTimer -= dt;
    if (state.jumpscareTimer <= 0) state.screen = "gameover";
    return;
  }

  if (state.screen !== "playing") return;

  if (state.phoneTimer > 0) state.phoneTimer += dt;
  if (state.camStatic > 0) state.camStatic = Math.max(0, state.camStatic - dt);
  if (state.flicker > 0) state.flicker = Math.max(0, state.flicker - dt);
  if (state.mothOnLens > 0) state.mothOnLens = Math.max(0, state.mothOnLens - dt);

  if (state.rng.next() < dt * 0.035) state.flicker = 0.18 + state.rng.next() * 0.2;
  if (state.cameraUp && state.rng.next() < dt * 0.04) state.mothOnLens = 1.2;

  state.usage = usageOf(state);

  if (state.power > 0) {
    state.power = Math.max(0, state.power - drainPerSecond(state.usage) * dt);
    if (state.power <= 0) {
      state.cameraUp = false;
      state.leftDoor = false;
      state.rightDoor = false;
      state.leftLight = false;
      state.rightLight = false;
      state.ventShut = false;
      state.lampOn = false;
      state.blackoutTimer = 0;
    } else {
      tickAi(state, dt);
    }
  } else {
    state.blackoutTimer += dt;
    if (state.blackoutTimer > 6.8) {
      kill(state, "blackout");
      return;
    }
  }

  if (state.screen !== "playing") return;

  state.hourTimer += dt;
  if (state.hourTimer >= state.hourSeconds) {
    state.hourTimer = 0;
    state.hour += 1;
    if (state.hour >= 6) {
      state.hour = 6;
      state.won = true;
      state.screen = "victory";
      state.cameraUp = false;
    }
  }
}

export function hourLabel(hour: number): string {
  return HOUR_LABELS[Math.max(0, Math.min(6, hour))];
}
