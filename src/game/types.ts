export type Phase = "title" | "phone" | "playing" | "gameover" | "victory";

export type AnimatronicId = "spare" | "dolly" | "gutter";

/** A stage is either a camera id (number) or a terminal location. */
export type StageId = number | "LEFT" | "RIGHT" | "CEILING";

export interface AnimatronicState {
  id: AnimatronicId;
  stage: StageId;
  moveTimer: number;
  /** Countdown while standing in a doorway / ceiling. */
  threatTimer: number;
  /** Time the current defensive input has been held against them. */
  holdTimer: number;
  /** Cooldown after being repelled. */
  cooldown: number;
  /** Set when the animatronic is currently visible in a doorway. */
  visible: number;
}

export interface Jumpscare {
  who: AnimatronicId;
  t: number;
  kind: "door" | "ceiling" | "lullaby" | "powerout";
}

export interface Toast {
  text: string;
  t: number;
  life: number;
}

export interface GameSnapshot {
  phase: Phase;
  time: number;
  hour: number;
  power: number;
  lullaby: number;
  camUp: boolean;
  camIndex: number;
  leftDoor: boolean;
  rightDoor: boolean;
  leftLight: boolean;
  rightLight: boolean;
  hatch: boolean;
  cranking: boolean;
  powerOut: boolean;
  powerOutTimer: number;
  silenceTimer: number;
  lookX: number;
  animatronics: AnimatronicState[];
  jumpscare: Jumpscare | null;
  toasts: Toast[];
  secretCamUnlocked: boolean;
  lightsFlicker: number;
  heartbeat: number;
  ambientEvent: string | null;
  ambientEventT: number;
  phone: { lines: string[]; index: number; t: number } | null;
  startHour: number;
  deaths: number;
}

export interface CameraDef {
  id: number;
  code: string;
  name: string;
  secret?: boolean;
}

export interface Vec {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
