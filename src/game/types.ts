export type Scene = 'menu' | 'intro' | 'office' | 'jumpscare' | 'gameover' | 'victory';

export type AnimatronicId = 'keeper' | 'mur' | 'bellow';

export type CameraId =
  | 'cam01'
  | 'cam02'
  | 'cam03'
  | 'cam04'
  | 'cam05'
  | 'cam06'
  | 'cam07'
  | 'cam08'
  | 'cam09'
  | 'cam00';

export interface CameraDef {
  id: CameraId;
  label: string;
  name: string;
  /** Position on the camera map, in 0..1 space. */
  mapX: number;
  mapY: number;
  /** Kitchen-style camera: video is dead, audio only. */
  audioOnly?: boolean;
  /** Hidden camera, only reachable once discovered. */
  secret?: boolean;
}

export interface KeeperState {
  /** Index into KEEPER_PATH. */
  step: number;
  /** Seconds spent waiting at the office door. */
  doorTimer: number;
  /** True while standing inside the left doorway. */
  atDoor: boolean;
  /** Cooldown before the next movement roll. */
  moveTimer: number;
}

export interface MurState {
  /** Index into MUR_PATH. */
  step: number;
  /** Seconds spent at the final vent opening. */
  ventTimer: number;
  atVent: boolean;
  moveTimer: number;
}

export interface BellowState {
  /** 0..100. Drains while unwatched. At 0 he leaves. */
  wind: number;
  hunting: boolean;
  /** Seconds until he reaches the right door once hunting. */
  travelTimer: number;
  atDoor: boolean;
  doorTimer: number;
}

export interface PowerState {
  level: number;
  out: boolean;
  /** Seconds since the outage began. */
  outTimer: number;
}

export interface ControlsState {
  leftDoor: boolean;
  rightDoor: boolean;
  ventSealed: boolean;
  leftLight: boolean;
  rightLight: boolean;
  cameraUp: boolean;
  currentCam: CameraId;
}

export interface NightStats {
  powerUsed: number;
  doorToggles: number;
  cameraToggles: number;
  scares: number;
  survivedSeconds: number;
}

export interface GameSnapshot {
  scene: Scene;
  /** 0 = 12AM .. 6 = 6AM */
  hour: number;
  hourProgress: number;
  nightSeconds: number;
  power: PowerState;
  controls: ControlsState;
  keeper: KeeperState;
  mur: MurState;
  bellow: BellowState;
  killer: AnimatronicId | null;
  jumpscareTimer: number;
  staticBurst: number;
  message: string | null;
  messageTimer: number;
  unlockedSecretCam: boolean;
  stats: NightStats;
}

export type GameEvent =
  | { type: 'hour'; hour: number }
  | { type: 'powerDown' }
  | { type: 'jumpscare'; who: AnimatronicId }
  | { type: 'victory' }
  | { type: 'doorBlock'; who: AnimatronicId }
  | { type: 'ventBlock' }
  | { type: 'secretFound' }
  | { type: 'sound'; name: SoundName; pan?: number; intensity?: number };

export type SoundName =
  | 'door'
  | 'doorOpen'
  | 'light'
  | 'camUp'
  | 'camDown'
  | 'camSwitch'
  | 'footstep'
  | 'heavyStep'
  | 'bang'
  | 'toll'
  | 'skitter'
  | 'whisper'
  | 'sonar'
  | 'powerDown'
  | 'jumpscare'
  | 'chime'
  | 'blip'
  | 'secret';