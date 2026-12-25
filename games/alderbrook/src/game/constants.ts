import { BriefingLine, CameraDef, CameraId, DifficultyMode, LoreDocument } from './types';

export const NIGHT_DURATION_SECONDS = 360; // 6 minutes = 60s per in-game hour (12AM -> 6AM)
export const SECONDS_PER_HOUR = NIGHT_DURATION_SECONDS / 6;

export const CAMERAS: Record<CameraId, CameraDef> = {
  CAM_01: {
    id: 'CAM_01',
    shortLabel: 'CAM 01',
    name: 'STAR DOME STAGE',
    subtitle: 'MAIN PLANETARIUM ROTUNDA',
    mapX: 50,
    mapY: 12,
    connections: ['CAM_02', 'CAM_03'],
    loreHint: 'Brass pedestals for Orion & Vesper beneath the cracked zodiac dome.',
  },
  CAM_02: {
    id: 'CAM_02',
    shortLabel: 'CAM 02',
    name: 'CONSTELLATION HALL',
    subtitle: 'WEST GALLERY & MURAL',
    mapX: 24,
    mapY: 32,
    connections: ['CAM_01', 'CAM_04'],
    loreHint: 'Painted star charts line the arches. Visitors reported the mural eyes moving.',
  },
  CAM_03: {
    id: 'CAM_03',
    shortLabel: 'CAM 03',
    name: 'NEBULA DINING',
    subtitle: 'ABANDONED BANQUET FLOOR',
    mapX: 76,
    mapY: 32,
    connections: ['CAM_01', 'CAM_05'],
    loreHint: 'Party banners from November 1989 still hang untouched over dusty tables.',
  },
  CAM_04: {
    id: 'CAM_04',
    shortLabel: 'CAM 04',
    name: 'WEST ARCADE',
    subtitle: 'CELESTIAL GAME GALLERY',
    mapX: 16,
    mapY: 56,
    connections: ['CAM_02', 'CAM_06'],
    loreHint: 'Two CRT cabinets still draw trickle power from an unmapped floor conduit.',
  },
  CAM_05: {
    id: 'CAM_05',
    shortLabel: 'CAM 05',
    name: 'GIFT & RELIC SHOP',
    subtitle: 'EAST SOUVENIR COUNTER',
    mapX: 84,
    mapY: 56,
    connections: ['CAM_03', 'CAM_07'],
    loreHint: 'Porcelain moth masks and owl plushies stare out from shattered glass cases.',
  },
  CAM_06: {
    id: 'CAM_06',
    shortLabel: 'CAM 06',
    name: 'WEST CORRIDOR',
    subtitle: 'APPROACH TO LEFT BLAST DOOR',
    mapX: 26,
    mapY: 79,
    connections: ['CAM_04'],
    loreHint: 'Direct sightline toward the Security Booth West Blast Door.',
  },
  CAM_07: {
    id: 'CAM_07',
    shortLabel: 'CAM 07',
    name: 'EAST CORRIDOR',
    subtitle: 'APPROACH TO RIGHT BLAST DOOR',
    mapX: 74,
    mapY: 79,
    connections: ['CAM_05'],
    loreHint: 'Direct sightline toward the Security Booth East Blast Door.',
  },
  CAM_08: {
    id: 'CAM_08',
    shortLabel: 'CAM 08',
    name: 'CLOCKWORK SHAFT',
    subtitle: 'OVERHEAD ORRERY & VENT DUCT',
    mapX: 50,
    mapY: 48,
    connections: [],
    loreHint: 'Houses the Orrery Chime and Pendulum. Leads straight into your ceiling vent.',
  },
};

export const CAMERA_ORDER: CameraId[] = [
  'CAM_01',
  'CAM_02',
  'CAM_03',
  'CAM_04',
  'CAM_05',
  'CAM_06',
  'CAM_07',
  'CAM_08',
];

export const ORION_ROUTE: Array<CameraId | 'LEFT_DOOR'> = [
  'CAM_01',
  'CAM_02',
  'CAM_04',
  'CAM_06',
  'LEFT_DOOR',
];

export const VESPER_ROUTE: Array<CameraId | 'RIGHT_DOOR'> = [
  'CAM_01',
  'CAM_03',
  'CAM_05',
  'CAM_07',
  'RIGHT_DOOR',
];

export interface HourlyAIDifficulty {
  orionLevel: number; // 0..20
  vesperLevel: number; // 0..20
  pendulumDrainPerSec: number; // tension % lost per second
  eclipseChancePerFlip: number; // 0..1 chance when closing monitor
}

export const DIFFICULTY_CURVES: Record<DifficultyMode, HourlyAIDifficulty[]> = {
  // Hours 0 (12AM) through 5 (5AM)
  standard: [
    { orionLevel: 2, vesperLevel: 1, pendulumDrainPerSec: 0.45, eclipseChancePerFlip: 0.0 },
    { orionLevel: 5, vesperLevel: 4, pendulumDrainPerSec: 1.05, eclipseChancePerFlip: 0.0 },
    { orionLevel: 8, vesperLevel: 7, pendulumDrainPerSec: 1.45, eclipseChancePerFlip: 0.03 },
    { orionLevel: 11, vesperLevel: 10, pendulumDrainPerSec: 1.85, eclipseChancePerFlip: 0.08 },
    { orionLevel: 14, vesperLevel: 13, pendulumDrainPerSec: 2.25, eclipseChancePerFlip: 0.12 },
    { orionLevel: 16, vesperLevel: 16, pendulumDrainPerSec: 2.6, eclipseChancePerFlip: 0.15 },
  ],
  eclipse: [
    { orionLevel: 6, vesperLevel: 5, pendulumDrainPerSec: 1.1, eclipseChancePerFlip: 0.02 },
    { orionLevel: 10, vesperLevel: 9, pendulumDrainPerSec: 1.65, eclipseChancePerFlip: 0.06 },
    { orionLevel: 13, vesperLevel: 13, pendulumDrainPerSec: 2.15, eclipseChancePerFlip: 0.11 },
    { orionLevel: 16, vesperLevel: 16, pendulumDrainPerSec: 2.65, eclipseChancePerFlip: 0.15 },
    { orionLevel: 18, vesperLevel: 18, pendulumDrainPerSec: 3.1, eclipseChancePerFlip: 0.2 },
    { orionLevel: 20, vesperLevel: 20, pendulumDrainPerSec: 3.45, eclipseChancePerFlip: 0.24 },
  ],
};

// Base power drain in % per second per usage bar level (1..6)
// Tuned so 1 bar for 360s uses ~36% power, 2 bars ~64%, 3 bars ~102%, 4+ bars drains rapidly!
export const POWER_DRAIN_PER_SEC: Record<number, number> = {
  1: 0.095,
  2: 0.185,
  3: 0.305,
  4: 0.46,
  5: 0.65,
  6: 0.88,
};

export const BRIEFING_LINES: BriefingLine[] = [
  {
    id: 0,
    startSec: 2,
    endSec: 9,
    speaker: 'TAPE #04 — H. MARLOWE (OUTGOING WATCHMAN)',
    text: '"Uh—testing, testing. Hey! Welcome to your overnight shift at Alderbrook Observatory. Demolition crew rolls in at sunrise, so this is the very last night."',
  },
  {
    id: 1,
    startSec: 9.5,
    endSec: 17.5,
    speaker: 'TAPE #04 — H. MARLOWE',
    text: '"Look, the underwriters only care about one thing: keep the backup generator alive until 6:00 AM. Everything in that booth—doors, hall lights, cameras—pulls straight off the battery."',
  },
  {
    id: 2,
    startSec: 18,
    endSec: 27,
    speaker: 'TAPE #04 — H. MARLOWE',
    text: '"Now, about Mr. Vance\'s old clockwork performers on Stage 01... their magnetic memory reels never fully wiped after the \'89 blackout. At night, they still run the Stargazer Protocol."',
  },
  {
    id: 3,
    startSec: 27.5,
    endSec: 36.5,
    speaker: 'TAPE #04 — H. MARLOWE',
    text: '"Orion—the big brass owl—sticks to the West Wing. Vesper—the porcelain moth—sweeps the East side and hates loud power spikes. Check your hall lights before slamming a blast door."',
  },
  {
    id: 4,
    startSec: 37,
    endSec: 46.5,
    speaker: 'TAPE #04 — H. MARLOWE',
    text: '"Oh! And DO NOT forget CAM 08—the Clockwork Shaft above your head. Keep the Orrery Chime wound up. If it stops, Pendulum drops into your ceiling vent... seal the hatch fast if you hear scraping."',
  },
  {
    id: 5,
    startSec: 47,
    endSec: 55.5,
    speaker: 'TAPE #04 — H. MARLOWE',
    text: '"One last thing... if you ever see a blackened sun-frame sitting in the corner of your booth—Unit Zero—don\'t stare at it. Flip your monitor up immediately. Good luck... see you at six."',
  },
];

export const LORE_DOCUMENTS: LoreDocument[] = [
  {
    id: 'alderbrook-brochure',
    title: 'EXHIBITION PAMPHLET — GRAND OPENING',
    date: 'OCTOBER 12, 1984',
    classification: 'PUBLIC ARCHIVE',
    body: [
      'Welcome to Alderbrook Family Planetarium & Clockwork Menagerie — where horologist Arthur Vance brings the night sky indoors!',
      'Meet ORION THE BRASS OWL, master of the constellations; VESPER THE VELVET MOTH, guide of the Nebula Banquet Hall; and PENDULUM, our aerial timekeeper suspended inside the grand Orrery Shaft.',
      'Please keep flash photography off inside the Star Dome. Our brass-lens performers calibrate to low light.',
    ],
  },
  {
    id: 'eclipse-incident',
    title: 'COUNTY FIRE MARSHAL — INCIDENT REPORT #89-114',
    date: 'NOVEMBER 14, 1989',
    classification: 'SEALED / UNDERWRITER COPY',
    body: [
      'At 21:42 during the "Total Eclipse Lock-In", primary substation transformers failed. Emergency dome locks engaged automatically.',
      'Three guests were recovered shaken from Nebula Dining at 01:15. Chief Maintenance Technician E. Keller, last seen entering the Clockwork Shaft to manually engage Unit-00 ("Solaris"), was never located.',
      'Inspectors noted wet lubricating oil and fresh brass scoring inside the unused Unit-00 casing. Facility ordered shuttered pending litigation.',
    ],
  },
  {
    id: 'vance-memo',
    title: 'HANDWRITTEN NOTE — A. VANCE WORKBENCH',
    date: 'UNDATED (FOUND 1993)',
    classification: 'EVIDENCE LOCKER B',
    body: [
      'The magnetic tape loops are not malfunctioning. They are remembering.',
      'I built the Orrery Chime to lull Pendulum back into rest posture, and I reinforced the security booth doors with quarter-inch steel—not to keep vandals out, but to keep the night watch inside until dawn.',
      'If the generator hits zero, do not run for the hallway. Wait for the bells. Orion always sings before he strikes.',
    ],
  },
];

export const DEATH_TIPS: Record<string, string> = {
  orion:
    'Orion stalks the West Wing (CAM 02 → 04 → 06). When you hear heavy footsteps on the left or see him vanish from CAM 06, flash the Left Hall Light and seal the Left Blast Door.',
  vesper:
    'Vesper hunts from the East Wing (CAM 03 → 05 → 07) and speeds up when power usage is high. Flash the Right Hall Light to spot her porcelain face at the glass, then seal the Right Blast Door.',
  pendulum:
    'Check CAM 08 regularly and hold WIND CHIME to keep the Orrery Chime above 0%. If Pendulum breaches the ceiling, immediately hit VENT SEAL [E] until the metallic thud passes.',
  eclipse:
    'Unit-00 (The Eclipse) appears in the corner of your booth after lowering the monitor late at night. Never stare at it—immediately flip the Security Monitor [SPACE] back up to banish it.',
  blackout:
    'Your backup generator hit 0%. Conserve power by keeping doors open unless an animatronic is actually at your window, and keep camera checks brief and purposeful.',
};

export function formatClockHour(hour: number): string {
  const displayHour = hour === 0 ? 12 : hour;
  return `${displayHour} AM`;
}

export function formatVHSTimestamp(elapsedSeconds: number): string {
  const clamped = Math.max(0, Math.min(NIGHT_DURATION_SECONDS, elapsedSeconds));
  const totalGameMinutes = Math.floor((clamped / NIGHT_DURATION_SECONDS) * 360);
  const hr = Math.floor(totalGameMinutes / 60);
  const min = totalGameMinutes % 60;
  const sec = Math.floor(((clamped / NIGHT_DURATION_SECONDS) * 360 - totalGameMinutes) * 60);
  const displayHr = hr === 0 ? 12 : hr;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `NOV 14 1993  ${pad(displayHr)}:${pad(min)}:${pad(sec)} AM`;
}
