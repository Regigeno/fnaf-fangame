import { Sim, mulberry32, type Cam, type SimEvent } from '../src/game/sim';

/**
 * A scripted player that only uses information a human gets: sounds (events)
 * and whatever it is looking at. `reaction` and `lapse` model how good it is.
 */
export interface BotSkill {
  reaction: number;
  /** Chance of missing any one audio cue. */
  lapse: number;
  /** Seconds between Wick checks. */
  checkEvery: number;
}

export const SKILLED: BotSkill = { reaction: 0.8, lapse: 0.01, checkEvery: 17 };
export const AVERAGE: BotSkill = { reaction: 1.5, lapse: 0.06, checkEvery: 24 };
export const NOVICE: BotSkill = { reaction: 2.4, lapse: 0.2, checkEvery: 36 };

const DT = 1 / 20;

export interface NightResult {
  won: boolean;
  killer: string | null;
  t: number;
  power: number;
  blackedOut: boolean;
}

export function playNight(seed: number, skill: BotSkill, hard = false): NightResult {
  const sim = new Sim({ seed, hard });
  const rnd = mulberry32(seed ^ 0x5bd1e995);
  const todo: { at: number; run: () => void }[] = [];
  let blackedOut = false;
  let nextCheck = 15;
  let look: { cam: Cam; until: number; flood: boolean }[] = [];
  let hiding = false;

  const later = (delay: number, run: () => void) => todo.push({ at: sim.t + delay, run });
  const react = (run: () => void) => {
    const missed = rnd() < skill.lapse;
    later(skill.reaction * (0.7 + rnd() * 0.6) + (missed ? 6 : 0), run);
  };
  const close = (side: 'L' | 'R') => { if (!sim.doors[side]) sim.toggleDoor(side); };
  const open = (side: 'L' | 'R') => { if (sim.doors[side]) sim.toggleDoor(side); };
  const cancelLooking = () => { look = []; sim.setMonitor(false); };

  const onEvent = (e: SimEvent) => {
    switch (e.type) {
      case 'tallowDoor': react(() => close('R')); break;
      case 'tallowLeave': react(() => { if (sim.snuff.node !== 'doorR') open('R'); }); break;
      case 'wickStrike': react(() => { cancelLooking(); close('L'); }); break;
      case 'wickBang': react(() => { if (sim.snuff.node !== 'doorL') open('L'); }); break;
      case 'mothHatch': react(() => { hiding = true; cancelLooking(); if (sim.lamp) sim.toggleLamp(); }); break;
      case 'mothLeave': react(() => { hiding = false; if (!sim.lamp) sim.toggleLamp(); }); break;
      case 'snuffDoor': react(() => close(e.side)); break;
      case 'snuffLeave': react(() => {
        if (e.side === 'L' ? sim.wick.running < 0 : sim.tallow.node !== 'doorR') open(e.side);
      }); break;
      case 'snuffMove':
        if (e.to === 'west' || e.to === 'east') {
          const cam: Cam = e.to;
          if (rnd() < 0.5) react(() => { if (!hiding) look.push({ cam, until: 2.2, flood: true }); });
        }
        break;
      case 'powerOut': blackedOut = true; break;
    }
  };

  while (sim.phase === 'playing' || sim.phase === 'blackout') {
    for (const e of sim.tick(DT)) onEvent(e);
    for (let i = todo.length - 1; i >= 0; i--) {
      if (todo[i]!.at <= sim.t) todo.splice(i, 1)[0]!.run();
    }
    if (!hiding && sim.active) {
      if (sim.t > nextCheck) {
        nextCheck = sim.t + skill.checkEvery * (0.75 + rnd() * 0.5);
        look.push({ cam: 'nursery', until: 1.9, flood: false });
        look.push({ cam: rnd() < 0.5 ? 'east' : 'dining', until: 2.5, flood: false });
      }
      const current = look[0];
      if (current) {
        sim.setMonitor(true);
        sim.setCam(current.cam);
        sim.setFlood(current.flood);
        current.until -= DT;
        if (current.until <= 0) look.shift();
      } else {
        sim.setMonitor(false);
      }
    }
  }
  return { won: sim.phase === 'won', killer: sim.killer, t: sim.t, power: sim.power, blackedOut };
}

export function winRate(skill: BotSkill, nights: number, hard = false) {
  const results = Array.from({ length: nights }, (_, i) => playNight(i + 1, skill, hard));
  const deaths: Record<string, number> = {};
  for (const r of results) if (!r.won) deaths[r.blackedOut ? 'blackout' : r.killer!] = (deaths[r.blackedOut ? 'blackout' : r.killer!] ?? 0) + 1;
  const wins = results.filter((r) => r.won);
  return {
    rate: wins.length / nights,
    deaths,
    meanPowerLeft: wins.reduce((a, r) => a + r.power, 0) / Math.max(1, wins.length),
    meanDeathHour: results.filter((r) => !r.won).reduce((a, r) => a + r.t / 70, 0) / Math.max(1, nights - wins.length),
  };
}
