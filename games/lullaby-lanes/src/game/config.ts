import type { AnimatronicId, CameraDef, Rect, StageId } from "./types";

export const VIEW_W = 1280;
export const VIEW_H = 720;

/** The office is authored at exactly viewport width; lookX drives parallax only. */
export const OFFICE_W = VIEW_W;

export const HOUR_SECONDS = 60;
export const NIGHT_SECONDS = HOUR_SECONDS * 6;

/** Power drain per second, in percent. */
export const POWER_DRAIN = {
  base: 0.16,
  door: 0.2,
  light: 0.13,
  cam: 0.11,
  crank: 0.12,
};

export const LULLABY_DRAIN = 1.55;
export const LULLABY_WIND = 30;
/** How long the lullaby can be silent before Dolly comes for you. */
export const SILENCE_LIMIT = 9.5;

export const CAMERAS: CameraDef[] = [
  { id: 1, code: "CAM 1", name: "PINPALS BANDSTAND" },
  { id: 2, code: "CAM 2", name: "LANES 1-4" },
  { id: 3, code: "CAM 3", name: "WEST HALL" },
  { id: 4, code: "CAM 4", name: "BALL RETURN" },
  { id: 5, code: "CAM 5", name: "PARTY ROOM" },
  { id: 6, code: "CAM 6", name: "ARCADE" },
  { id: 7, code: "CAM 7", name: "EAST HALL" },
  { id: 8, code: "CAM 8", name: "PINSETTERS" },
  { id: 9, code: "CAM 9", name: "BACK ROOM", secret: true },
];

/** Aggression (0-20) per animatronic, indexed by in-game hour 0..5. */
export const AGGRESSION: Record<AnimatronicId, number[]> = {
  spare: [3, 5, 7, 9, 12, 15],
  dolly: [2, 3, 5, 7, 9, 12],
  gutter: [1, 2, 3, 5, 7, 10],
};

export const MOVE_INTERVAL: Record<AnimatronicId, number> = {
  spare: 4.2,
  dolly: 5.0,
  gutter: 6.4,
};

/** Seconds an animatronic waits in a doorway before forcing entry. */
export const DOOR_WINDOW: Record<AnimatronicId, number[]> = {
  spare: [7.0, 6.6, 6.2, 5.8, 5.4, 5.0],
  dolly: [9.0, 8.6, 8.2, 7.8, 7.4, 7.0],
  gutter: [6.6, 6.2, 5.8, 5.4, 5.0, 4.6],
};

export const PATHS: Record<AnimatronicId, StageId[]> = {
  spare: [1, 2, 3, "LEFT"],
  dolly: [5, 6, 7, "RIGHT"],
  gutter: [8, 4, "CEILING"],
};

export const HOUR_LABELS = ["12 AM", "1 AM", "2 AM", "3 AM", "4 AM", "5 AM", "6 AM"];

/** Floorplan layout used by the camera map, in map-local units. */
export const MAP_LAYOUT: { key: string; label: string; rect: Rect; cam?: number }[] = [
  { key: "stage", label: "1", rect: { x: 250, y: 20, w: 160, h: 68 }, cam: 1 },
  { key: "party", label: "5", rect: { x: 60, y: 128, w: 120, h: 66 }, cam: 5 },
  { key: "lanes", label: "2", rect: { x: 210, y: 128, w: 180, h: 66 }, cam: 2 },
  { key: "arcade", label: "6", rect: { x: 420, y: 128, w: 130, h: 66 }, cam: 6 },
  { key: "westhall", label: "3", rect: { x: 140, y: 232, w: 110, h: 66 }, cam: 3 },
  { key: "office", label: "", rect: { x: 278, y: 232, w: 130, h: 66 } },
  { key: "easthall", label: "7", rect: { x: 438, y: 232, w: 110, h: 66 }, cam: 7 },
  { key: "return", label: "4", rect: { x: 278, y: 336, w: 130, h: 60 }, cam: 4 },
  { key: "basement", label: "8", rect: { x: 278, y: 428, w: 130, h: 60 }, cam: 8 },
  { key: "backroom", label: "9", rect: { x: 60, y: 336, w: 130, h: 60 }, cam: 9 },
];

export const MAP_BOUNDS = { x: 40, y: 10, w: 540, h: 490 };
export const MAP_SCALE = 0.42;
export const MAP_ORIGIN = { x: VIEW_W - 268, y: VIEW_H - 318 };

/** Office geometry, shared by the renderer and the hit-tester. */
export const DOOR_W = 250;
export const PANEL_Y = 250;
export const PANEL_W = 120;
export const PANEL_H = 150;

export const OFFICE_CLICK = {
  leftPanel: { x: 258, y: PANEL_Y, w: PANEL_W, h: PANEL_H },
  rightPanel: { x: VIEW_W - DOOR_W - PANEL_W - 8, y: PANEL_Y, w: PANEL_W, h: PANEL_H },
  leftDoor: { x: 270, y: PANEL_Y + 12, w: 96, h: 52 },
  leftLight: { x: 270, y: PANEL_Y + 76, w: 96, h: 52 },
  rightDoor: { x: VIEW_W - DOOR_W - PANEL_W + 4, y: PANEL_Y + 12, w: 96, h: 52 },
  rightLight: { x: VIEW_W - DOOR_W - PANEL_W + 4, y: PANEL_Y + 76, w: 96, h: 52 },
  hatch: { x: VIEW_W / 2 - 130, y: 0, w: 260, h: 96 },
  monitor: { x: VIEW_W / 2 - 78, y: 512, w: 156, h: 84 },
  crank: { x: 792, y: 528, w: 150, h: 118 },
  welcomeCard: { x: 452, y: 536, w: 96, h: 74 },
  camTab: { x: VIEW_W / 2 - 160, y: 620, w: 320, h: 44 },
};

export const DESK_Y = 518;

export const LORE_NOTES = [
  {
    id: "note-1",
    title: "PINPALS — WELCOME CARD",
    body: `Welcome to LULLABY LANES, home of the PINPALS!
Mister Spare keeps the lanes tidy. Dolly Drop runs the party room.
And somewhere in the gutters, something keeps the pins coming back up.

Ask about our 1978 league rates at the front desk.
(Please do not leave children unattended in the arcade.)`,
    unlock: "Read the welcome card in the office.",
  },
  {
    id: "note-2",
    title: "SHIFT HANDOVER — N. VOSS",
    body: `Whoever takes nights after me:

The jukebox on the desk is a wind-up. It plays the lullaby. Keep it playing.
When it stops, they stop pretending.

The ceiling hatch is not for ventilation. Do not ask.

If you hear pins falling and the lane lights are off, do not go look.`,
    unlock: "Survive until 2 AM.",
  },
  {
    id: "note-3",
    title: "REPAIR ORDER #4471",
    body: `UNIT: DOLLY DROP (party room)
FAULT: Ball head housing resonates at 44Hz. Causes "singing" at night when
       building is unoccupied. Suggested: remove sound board.

RESPONSE: Denied. She is scheduled to sing. — Management

FAULT (continued): Unit has been observed facing the staff door for
       extended periods. Motor logs show zero draw. She is not moving.
       She is waiting.`,
    unlock: "Survive until 4 AM.",
  },
  {
    id: "note-4",
    title: "STARLITE LANES — DEMOLITION NOTICE",
    body: `The property at 1140 Gutter Road was previously STARLITE LANES,
closed 1979 following the drowning of a maintenance worker in the
sub-floor ball return.

Three of the original characters were retained by the new owner and
refurbished. The fourth was not.

The fourth is still on the property.

Do not run the pinsetters after midnight.`,
    unlock: "Survive the night.",
  },
  {
    id: "note-5",
    title: "SCRAWLED ON THE OFFICE DOORFRAME",
    body: `count the pins
count the pins
there were eight on the rack
there are seven on the rack
he is holding one

do not let him bowl`,
    unlock: "Reach CAM 9.",
  },
];
