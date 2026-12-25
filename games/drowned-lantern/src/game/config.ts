import type { CameraDef, CameraId } from './types';

/** One full night is 12AM-6AM. Each hour lasts this many real seconds. */
export const SECONDS_PER_HOUR = 60;
export const TOTAL_HOURS = 6;
export const NIGHT_LENGTH = SECONDS_PER_HOUR * TOTAL_HOURS;

export const START_POWER = 100;
/** Power percent drained per second at each usage level. */
export const DRAIN_BASE = 0.075;
export const DRAIN_DOOR = 0.07;
export const DRAIN_VENT = 0.07;
export const DRAIN_LIGHT = 0.09;
export const DRAIN_CAMERA = 0.055;

export const KEEPER_PATH = ['stage', 'mess', 'arcade', 'westHall', 'leftDoor'] as const;
export const MUR_PATH = ['galley', 'ventJunction', 'eastVent', 'officeVent'] as const;

/** AI tables are indexed by hour (0 = 12AM .. 5 = 5AM). */
export const KEEPER_LEVEL = [2, 3, 4, 6, 8, 10];
export const KEEPER_MOVE_INTERVAL = [5.2, 4.9, 4.6, 4.2, 3.9, 3.6];
export const KEEPER_DOOR_PATIENCE = 6.5;
export const KEEPER_OFFICE_GRACE = 3.2;

export const MUR_LEVEL = [0, 1, 2, 4, 6, 8];
export const MUR_MOVE_INTERVAL = [4.4, 4.2, 4.0, 3.7, 3.4, 3.1];
export const MUR_VENT_PATIENCE = 5.5;

export const BELLOW_DRAIN = [0.55, 0.72, 0.92, 1.18, 1.48, 1.85];
export const BELLOW_TRAVEL_TIME = [13, 12, 11, 9.5, 8.5, 7.5];
export const BELLOW_WATCH_RESTORE = 9;
export const BELLOW_DOOR_PATIENCE = 4;

export const POWER_OUT_ATTACK_MIN = 7;
export const POWER_OUT_ATTACK_MAX = 14;

export const CAMERAS: CameraDef[] = [
  { id: 'cam02', label: 'CAM 02', name: 'Chowder Stage', mapX: 0.62, mapY: 0.12 },
  { id: 'cam03', label: 'CAM 03', name: 'The Mess Hall', mapX: 0.62, mapY: 0.32 },
  { id: 'cam04', label: 'CAM 04', name: 'Dive Arcade', mapX: 0.36, mapY: 0.3 },
  { id: 'cam05', label: 'CAM 05', name: 'West Corridor', mapX: 0.3, mapY: 0.52 },
  { id: 'cam06', label: 'CAM 06', name: 'Supply Closet', mapX: 0.1, mapY: 0.36 },
  { id: 'cam07', label: 'CAM 07', name: 'East Corridor', mapX: 0.76, mapY: 0.55 },
  { id: 'cam08', label: 'CAM 08', name: 'The Hold', mapX: 0.1, mapY: 0.72 },
  { id: 'cam09', label: 'CAM 09', name: 'Vent Junction', mapX: 0.55, mapY: 0.6 },
  { id: 'cam01', label: 'CAM 01', name: 'The Galley', mapX: 0.86, mapY: 0.28, audioOnly: true },
  { id: 'cam00', label: 'CAM 00', name: 'Lamp Room', mapX: 0.62, mapY: 0.02, secret: true },
];

export const CAMERA_BY_ID: Record<CameraId, CameraDef> = CAMERAS.reduce(
  (acc, cam) => {
    acc[cam.id] = cam;
    return acc;
  },
  {} as Record<CameraId, CameraDef>,
);

export function keeperLocation(step: number): string {
  return KEEPER_PATH[Math.min(step, KEEPER_PATH.length - 1)];
}

export function murLocation(step: number): string {
  return MUR_PATH[Math.min(step, MUR_PATH.length - 1)];
}

export function formatHour(hour: number): string {
  const h = Math.max(0, Math.min(6, hour));
  return h === 0 ? '12 AM' : `${h} AM`;
}