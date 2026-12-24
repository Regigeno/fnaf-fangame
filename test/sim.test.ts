import { describe, expect, it } from 'vitest';
import { CANDLE_CAMS, HOUR_SECONDS, NIGHT_SECONDS, Sim, type SimEvent } from '../src/game/sim';
import { AVERAGE, NOVICE, SKILLED, winRate } from './bots';

const DT = 1 / 30;

function run(sim: Sim, seconds: number, each?: (s: Sim) => void): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < seconds / DT; i++) {
    each?.(sim);
    out.push(...sim.tick(DT));
    if (sim.phase === 'dead' || sim.phase === 'won') break;
  }
  return out;
}

/** A sim jumped to a given hour with every character parked, so one can be tested alone. */
function quiet(hour: number, seed = 7): Sim {
  const sim = new Sim({ seed });
  sim.t = hour * HOUR_SECONDS + 0.01;
  sim.hour = hour;
  sim.tallow.timer = 1e9;
  sim.wick.heat = -1e9;
  sim.moth.awake = true;
  sim.moth.light = -1e9;
  sim.snuff.awake = true;
  sim.snuff.timer = 1e9;
  return sim;
}

describe('the night', () => {
  it('ends in a win at 6AM and announces each hour once', () => {
    const sim = new Sim({ seed: 1 });
    const hours: number[] = [];
    let won = false;
    for (let i = 0; i < (NIGHT_SECONDS + 1) / DT; i++) {
      sim.power = 100;
      sim.tallow.timer = 99;
      sim.wick.heat = 0;
      sim.moth.light = 0;
      sim.snuff.timer = 99;
      for (const e of sim.tick(DT)) {
        if (e.type === 'hour') hours.push(e.hour);
        if (e.type === 'win') won = true;
      }
    }
    expect(hours).toEqual([1, 2, 3, 4, 5]);
    expect(won).toBe(true);
    expect(sim.phase).toBe('won');
  });

  it('kills a player who does nothing', () => {
    for (let seed = 0; seed < 50; seed++) {
      const sim = new Sim({ seed });
      run(sim, NIGHT_SECONDS + 5);
      expect(sim.phase).toBe('dead');
      expect(sim.t).toBeGreaterThan(HOUR_SECONDS * 0.8);
    }
  });

  it('runs out of power, and then of time, if both doors stay shut', () => {
    for (let seed = 0; seed < 30; seed++) {
      const sim = new Sim({ seed });
      sim.toggleDoor('L');
      sim.toggleDoor('R');
      const events = run(sim, NIGHT_SECONDS + 5);
      expect(sim.phase).toBe('dead');
      const kinds = events.map((e) => e.type);
      if (kinds.includes('powerOut')) {
        expect(kinds.indexOf('blackoutSong')).toBeGreaterThan(kinds.indexOf('powerOut'));
        expect(kinds.indexOf('blackoutBlow')).toBeGreaterThan(kinds.indexOf('blackoutSong'));
      }
    }
  });

  it('ignores controls once the power is gone', () => {
    const sim = quiet(1);
    sim.power = 0.001;
    run(sim, 0.2);
    expect(sim.phase).toBe('blackout');
    expect(sim.toggleDoor('L')).toBe(false);
    expect(sim.toggleLamp()).toBe(false);
    expect(sim.setMonitor(true)).toBe(false);
    expect(sim.doors).toEqual({ L: false, R: false });
  });
});

describe('Mother Tallow', () => {
  it('does not move while watched, and does when unwatched', () => {
    const sim = quiet(2);
    sim.tallow.timer = 1;
    sim.setMonitor(true);
    sim.setCam('stage');
    run(sim, 20);
    expect(sim.tallow.node).toBe('stage');
    sim.setCam('west');
    run(sim, 2);
    expect(sim.tallow.node).toBe('dining');
  });

  it('is turned away by the right door and kills through an open one', () => {
    const shut = quiet(2);
    shut.tallow.node = 'east';
    shut.tallow.timer = 0.1;
    shut.toggleDoor('R');
    const events = run(shut, 12);
    expect(events.some((e) => e.type === 'tallowLeave')).toBe(true);
    expect(shut.phase).toBe('playing');

    const open = quiet(2);
    open.tallow.node = 'east';
    open.tallow.timer = 0.1;
    open.toggleDoor('L');
    run(open, 12);
    expect(open.killer).toBe('tallow');
  });

  it('is slowed by the floodlight', () => {
    const sim = quiet(2);
    sim.tallow.timer = 5;
    sim.setMonitor(true);
    sim.setFlood(true);
    run(sim, 3);
    expect(sim.tallow.timer).toBeGreaterThan(8);
    expect(sim.tallow.melt).toBeGreaterThan(0.8);
  });
});

describe('Wick', () => {
  const nursery = (heat: number) => {
    const sim = quiet(2);
    sim.wick.heat = heat;
    sim.setMonitor(true);
    sim.setCam('nursery');
    return sim;
  };

  it('is calmed by a glance and heated by a stare', () => {
    const sim = nursery(60);
    run(sim, 2);
    expect(sim.wick.heat).toBeLessThan(35);
    run(sim, 8);
    expect(sim.wick.heat).toBeGreaterThan(80);
  });

  it('is lit almost at once by the floodlight', () => {
    const sim = nursery(20);
    sim.setFlood(true);
    const events = run(sim, 3);
    expect(events.some((e) => e.type === 'wickStrike')).toBe(true);
  });

  it('bangs on a shut left door, costing power, and kills through an open one', () => {
    const shut = quiet(2);
    shut.wick.heat = 99.9;
    shut.toggleDoor('L');
    const events = run(shut, 6);
    expect(events.some((e) => e.type === 'wickBang')).toBe(true);
    expect(shut.phase).toBe('playing');

    const open = quiet(2);
    open.wick.heat = 99.9;
    run(open, 6);
    expect(open.killer).toBe('wick');
  });
});

describe('Dame Gossamer', () => {
  const hatch = () => {
    const sim = quiet(2);
    sim.moth.light = 99.9;
    run(sim, 1);
    expect(sim.moth.atHatch).toBe(true);
    return sim;
  };

  it('leaves if the player sits in total darkness', () => {
    const sim = hatch();
    sim.toggleLamp();
    const events = run(sim, 6);
    expect(events.some((e) => e.type === 'mothLeave')).toBe(true);
  });

  it('kills if any light stays on, including the monitor', () => {
    const lamp = hatch();
    run(lamp, 12);
    expect(lamp.killer).toBe('moth');

    const monitor = hatch();
    monitor.toggleLamp();
    monitor.setMonitor(true);
    run(monitor, 20);
    expect(monitor.killer).toBe('moth');
  });
});

describe('the Snuffer', () => {
  it('deadens the hall light on his side only', () => {
    const sim = quiet(3);
    sim.snuff.node = 'west';
    sim.snuff.timer = 0.05;
    run(sim, 0.2);
    sim.setHall('L', true);
    expect(sim.hallLit('L')).toBe(false);
    sim.setHall('L', false);
    sim.setHall('R', true);
    expect(sim.hallLit('R')).toBe(true);
  });

  it('is driven back a room by the floodlight', () => {
    const sim = quiet(3);
    sim.snuff.node = 'west';
    sim.setMonitor(true);
    sim.setCam('west');
    sim.setFlood(true);
    run(sim, 2);
    expect(sim.snuff.node).toBe('dining');
  });

  it('gives up on a shut door and enters an open one', () => {
    for (const shut of [true, false]) {
      const sim = quiet(3);
      sim.snuff.node = 'west';
      sim.snuff.timer = 0.05;
      if (shut) sim.toggleDoor('L');
      run(sim, 14);
      expect(sim.killer).toBe(shut ? null : 'snuff');
    }
  });
});

describe('birthday candles', () => {
  it('need the monitor, the right camera and the floodlight', () => {
    const sim = quiet(1);
    expect(sim.lightCandle(0)).toBe(false);
    sim.setMonitor(true);
    CANDLE_CAMS.forEach((cam, i) => {
      sim.setCam(cam);
      sim.setFlood(false);
      expect(sim.lightCandle(i)).toBe(false);
      sim.setFlood(true);
      expect(sim.lightCandle(i)).toBe(true);
      expect(sim.lightCandle(i)).toBe(false);
    });
    expect(sim.candlesLit).toBe(5);
  });
});

describe('balance, measured with scripted players', () => {
  it('rewards skill', () => {
    const skilled = winRate(SKILLED, 300);
    const average = winRate(AVERAGE, 300);
    const novice = winRate(NOVICE, 300);
    const skilledHard = winRate(SKILLED, 300, true);
    console.table({ skilled, average, novice, skilledHard });
    for (const r of [skilled, average, novice, skilledHard]) console.log(JSON.stringify(r.deaths));
    expect(skilled.rate).toBeGreaterThan(0.75);
    expect(average.rate).toBeGreaterThan(0.3);
    expect(average.rate).toBeLessThan(0.75);
    expect(novice.rate).toBeLessThan(0.2);
    expect(skilledHard.rate).toBeGreaterThan(0.1);
    expect(skilledHard.rate).toBeLessThan(skilled.rate);
  });
});
