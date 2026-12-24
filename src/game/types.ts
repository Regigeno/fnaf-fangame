export type CameraId =
  | 'CAM_01'
  | 'CAM_02'
  | 'CAM_03'
  | 'CAM_04'
  | 'CAM_05'
  | 'CAM_06'
  | 'CAM_07'
  | 'CAM_08';

export type AnimatronicId = 'orion' | 'vesper' | 'pendulum' | 'eclipse';

export type DifficultyMode = 'standard' | 'eclipse';

export type GamePhase =
  | 'title'
  | 'intro'
  | 'playing'
  | 'blackout'
  | 'jumpscare'
  | 'gameover'
  | 'victory';

export type DoorSide = 'left' | 'right';

export type HallucinationKind =
  | 'none'
  | 'poster_eyes'
  | 'poster_eclipse'
  | 'cam_message'
  | 'flicker';

export interface CameraDef {
  id: CameraId;
  shortLabel: string;
  name: string;
  subtitle: string;
  mapX: number; // 0..100 percent in floorplan
  mapY: number; // 0..100 percent in floorplan
  connections: CameraId[];
  loreHint: string;
}

export interface BriefingLine {
  id: number;
  startSec: number;
  endSec: number;
  speaker: string;
  text: string;
}

export interface LoreDocument {
  id: string;
  title: string;
  date: string;
  classification: string;
  body: string[];
}

export interface OrionState {
  routeIndex: number; // 0..3 are cameras, 4 = LEFT_DOOR
  location: CameraId | 'LEFT_DOOR';
  moveTimer: number;
  doorPatience: number; // seconds at left door before attacking if open
  repelledCount: number;
  spottedAtDoor: boolean;
}

export interface VesperState {
  routeIndex: number; // 0..3 are cameras, 4 = RIGHT_DOOR
  location: CameraId | 'RIGHT_DOOR';
  moveTimer: number;
  doorPatience: number; // seconds at right door before attacking if open
  repelledCount: number;
  spottedAtDoor: boolean;
}

export interface PendulumState {
  chimeTension: number; // 0..100 (100 = fully wound, 0 = breach!)
  stage: 0 | 1 | 2 | 3; // 0 dormant, 1 alert, 2 crawling, 3 breached in overhead vent
  ventTimer: number; // countdown once in overhead vent before dropping in
  breachCount: number;
  warningPlayed: boolean;
}

export interface EclipseState {
  activeInOffice: boolean;
  stareTimer: number; // how long player stared at it without flipping monitor
  cooldown: number;
  appearances: number;
}

export interface BlackoutState {
  stage: 'dark' | 'eyes' | 'silence';
  timer: number;
  eyesFlicker: number;
  musicNoteIndex: number;
  musicNoteTimer: number;
}

export interface JumpscareState {
  attacker: AnimatronicId;
  elapsed: number;
  duration: number;
  reason: string;
}

export interface ShiftStats {
  doorsClosedCount: number;
  lightsUsedCount: number;
  chimeWindsSeconds: number;
  closeCalls: number;
  bobbleheadHonks: number;
  secretsFound: string[];
  orionRepels: number;
  vesperRepels: number;
  pendulumRepels: number;
  eclipseBanishes: number;
}

export interface GameState {
  phase: GamePhase;
  difficulty: DifficultyMode;
  paused: boolean;

  // Time: 0..360 seconds (60s per in-game hour -> 12AM..6AM)
  elapsedSeconds: number;
  hour: number; // 0 = 12AM, 1 = 1AM, ..., 5 = 5AM, 6 = 6AM

  // Power & systems
  power: number; // 0..100
  usageLevel: number; // 1..6 bars
  leftDoorClosed: boolean;
  rightDoorClosed: boolean;
  ventSealed: boolean;
  leftLightOn: boolean;
  rightLightOn: boolean;
  leftDoorAnim: number; // 0 open .. 1 closed
  rightDoorAnim: number; // 0 open .. 1 closed
  ventAnim: number; // 0 open .. 1 closed

  // Office view & monitor
  officePan: number; // -1 (far left) .. 0 (center) .. 1 (far right)
  targetPan: number;
  monitorOpen: boolean;
  monitorAnim: number; // 0 down .. 1 up
  activeCamera: CameraId;
  camStaticTimer: number; // >0 shows heavy VHS interference
  windingChime: boolean;

  // Animatronics
  orion: OrionState;
  vesper: VesperState;
  pendulum: PendulumState;
  eclipse: EclipseState;

  // Atmosphere & storytelling
  briefingActive: boolean;
  briefingMuted: boolean;
  briefingElapsed: number;
  hallucination: HallucinationKind;
  hallucinationTimer: number;
  posterVariant: 'normal' | 'eyes' | 'eclipse';
  ambientEventTimer: number;
  lightFlicker: number; // 0..1 dim factor
  fanAngle: number;
  fanSpeed: number;
  bobbleheadWobble: number;
  recentNotice: string | null;
  recentNoticeTimer: number;

  // End/sequence states
  blackout: BlackoutState | null;
  jumpscare: JumpscareState | null;
  stats: ShiftStats;
}

export type GameEvent =
  | { type: 'door_toggle'; side: DoorSide; closed: boolean }
  | { type: 'vent_toggle'; closed: boolean }
  | { type: 'light_toggle'; side: DoorSide; on: boolean }
  | { type: 'monitor_toggle'; open: boolean }
  | { type: 'camera_switch'; camera: CameraId }
  | { type: 'camera_static' }
  | { type: 'footstep'; side: DoorSide; intensity: number }
  | { type: 'wing_flutter'; side: DoorSide; intensity: number }
  | { type: 'door_spotted'; animatronic: 'orion' | 'vesper'; side: DoorSide }
  | { type: 'door_repel'; animatronic: 'orion' | 'vesper'; side: DoorSide }
  | { type: 'vent_scrape' }
  | { type: 'vent_repel' }
  | { type: 'chime_note'; tension: number }
  | { type: 'chime_warning' }
  | { type: 'eclipse_appear' }
  | { type: 'eclipse_banish' }
  | { type: 'ambient_sting'; kind: 'bell' | 'clang' | 'whisper' | 'tick' }
  | { type: 'bobblehead_honk' }
  | { type: 'secret_chime'; id: string }
  | { type: 'hour_change'; hour: number }
  | { type: 'power_outage' }
  | { type: 'blackout_eyes' }
  | { type: 'blackout_note'; noteIndex: number }
  | { type: 'blackout_silence' }
  | { type: 'jumpscare_start'; attacker: AnimatronicId }
  | { type: 'victory' };
