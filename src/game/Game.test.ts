import { describe, expect, it } from 'vitest';
import { Game, mulberry32 } from './Game';
import type { GameEvent } from './types';

function newGame(seed = 1) {
  const events: GameEvent[] = [];
  const game = new Game({ seed, onEvent: (e) => events.push(e) });
  game.startNight();
  game.beginShift();
  return { game, events };
}

function forceRng(game: Game, value: number): void {
  (game as unknown as { rng: () => number }).rng = () => value;
}

describe('night clock', () => {
  it('advances from 12 AM to 6 AM and wins', () => {
    const { game, events } = newGame();
    (game as unknown as { nightSeconds: number }).nightSeconds = 359.7;
    game.update(0.4);
    const snap = game.getSnapshot();
    expect(snap.scene).toBe('victory');
    expect(snap.hour).toBe(6);
    expect(events.some((e) => e.type === 'victory')).toBe(true);
  });
});

describe('power', () => {
  it('drains slowly at idle and faster with defenses engaged', () => {
    const { game } = newGame();
    game.update(10);
    const idle = game.getSnapshot().power.level;
    expect(idle).toBeLessThan(100);
    expect(idle).toBeGreaterThan(98);

    game.toggleLeftDoor();
    game.toggleRightDoor();
    game.toggleVent();
    game.toggleCamera();
    game.setLeftLight(true);
    game.update(10);
    const loaded = game.getSnapshot().power.level;
    expect(loaded).toBeLessThan(idle - 3);
  });

  it('forces defenses open and eventually attacks in the dark', () => {
    const { game, events } = newGame();
    game.toggleLeftDoor();
    (game as unknown as { power: { level: number } }).power.level = 0.01;
    game.update(1);
    let snap = game.getSnapshot();
    expect(snap.power.out).toBe(true);
    expect(snap.controls.leftDoor).toBe(false);
    expect(snap.controls.cameraUp).toBe(false);
    expect(events.some((e) => e.type === 'powerDown')).toBe(true);
    (game as unknown as { power: { attackAt: number } }).power.attackAt = 2;
    game.update(2.1);
    snap = game.getSnapshot();
    expect(snap.scene).toBe('jumpscare');
    expect(snap.killer).toBe('keeper');
  });
});

describe('Old Wick', () => {
  it('is blocked by a sealed left door', () => {
    const { game, events } = newGame();
    const anyGame = game as unknown as {
      keeper: { step: number; atDoor: boolean; doorTimer: number };
    };
    anyGame.keeper.step = 4;
    anyGame.keeper.atDoor = true;
    anyGame.keeper.doorTimer = 0;
    game.toggleLeftDoor();
    game.update(1.2);
    const snap = game.getSnapshot();
    expect(snap.keeper.atDoor).toBe(false);
    expect(snap.keeper.step).toBeLessThan(4);
    expect(events.some((e) => e.type === 'doorBlock')).toBe(true);
  });

  it('enters an unguarded office and attacks', () => {
    const { game } = newGame();
    const anyGame = game as unknown as {
      keeper: { step: number; atDoor: boolean; doorTimer: number };
    };
    anyGame.keeper.step = 4;
    anyGame.keeper.atDoor = true;
    anyGame.keeper.doorTimer = 0;
    game.update(7);
    expect(game.getSnapshot().keeper.step).toBe(5);
    game.update(3.5);
    const snap = game.getSnapshot();
    expect(snap.scene).toBe('jumpscare');
    expect(snap.killer).toBe('keeper');
  });
});

describe('Mur', () => {
  it('only moves while the camera is raised', () => {
    const { game } = newGame();
    const anyGame = game as unknown as {
      mur: { step: number; moveTimer: number };
      hour: number;
      nightSeconds: number;
    };
    anyGame.hour = 3;
    anyGame.nightSeconds = 180;
    anyGame.mur.step = 1;
    anyGame.mur.moveTimer = 0;
    forceRng(game, 0);
    game.update(0.1);
    expect(game.getSnapshot().mur.step).toBe(1);

    game.toggleCamera();
    game.update(0.1);
    expect(game.getSnapshot().mur.step).toBe(2);
  });

  it('is forced out of the vent by the seal', () => {
    const { game, events } = newGame();
    const anyGame = game as unknown as {
      mur: { step: number; atVent: boolean; ventTimer: number };
    };
    anyGame.mur.step = 3;
    anyGame.mur.atVent = true;
    anyGame.mur.ventTimer = 0;
    game.toggleVent();
    game.update(1);
    const snap = game.getSnapshot();
    expect(snap.mur.atVent).toBe(false);
    expect(snap.mur.step).toBe(1);
    expect(events.some((e) => e.type === 'ventBlock')).toBe(true);
  });
});

describe('Bellow', () => {
  it('unwinds off-camera and rewinds on CAM 08', () => {
    const { game } = newGame();
    const anyGame = game as unknown as { bellow: { wind: number; hunting: boolean } };
    anyGame.bellow.wind = 50;
    game.update(10);
    expect(game.getSnapshot().bellow.wind).toBeLessThan(50);

    game.toggleCamera();
    game.selectCamera('cam08');
    const before = game.getSnapshot().bellow.wind;
    game.update(2);
    expect(game.getSnapshot().bellow.wind).toBeGreaterThan(before);
  });

  it('leaves the hold at zero pressure and is stopped by the right door', () => {
    const { game, events } = newGame();
    const anyGame = game as unknown as {
      bellow: { wind: number; hunting: boolean; atDoor: boolean; travelTimer: number };
    };
    anyGame.bellow.wind = 0.1;
    game.update(1);
    let snap = game.getSnapshot();
    expect(snap.bellow.hunting).toBe(true);
    anyGame.bellow.travelTimer = 0.1;
    game.update(0.2);
    snap = game.getSnapshot();
    expect(snap.bellow.atDoor).toBe(true);
    game.toggleRightDoor();
    game.update(1.2);
    snap = game.getSnapshot();
    expect(snap.bellow.atDoor).toBe(false);
    expect(snap.bellow.hunting).toBe(false);
    expect(events.some((e) => e.type === 'doorBlock')).toBe(true);
  });
});

describe('secrets and snapshots', () => {
  it('unlocks CAM 00 only after 3 AM', () => {
    const { game, events } = newGame();
    expect(game.discoverSecret()).toBe(false);
    (game as unknown as { hour: number }).hour = 3;
    expect(game.discoverSecret()).toBe(true);
    game.toggleCamera();
    game.selectCamera('cam00');
    expect(game.getSnapshot().controls.currentCam).toBe('cam00');
    expect(events.some((e) => e.type === 'secretFound')).toBe(true);
  });

  it('returns defensive copies of state', () => {
    const { game } = newGame();
    const a = game.getSnapshot();
    a.controls.leftDoor = true;
    a.stats.powerUsed = 999;
    const b = game.getSnapshot();
    expect(b.controls.leftDoor).toBe(false);
    expect(b.stats.powerUsed).not.toBe(999);
  });

  it('seeded rng is deterministic', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('balance smoke test', () => {
  it('a reactive defender can survive the night with power to spare', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { game } = newGame(seed);
      const dt = 0.1;
      while (game.getSnapshot().scene === 'office') {
        const s = game.getSnapshot();
        if (s.keeper.atDoor && !s.controls.leftDoor) game.toggleLeftDoor();
        if (!s.keeper.atDoor && s.controls.leftDoor) game.toggleLeftDoor();
        if (s.bellow.atDoor && !s.controls.rightDoor) game.toggleRightDoor();
        if (!s.bellow.atDoor && s.controls.rightDoor) game.toggleRightDoor();
        if (s.mur.atVent && !s.controls.ventSealed) game.toggleVent();
        if (!s.mur.atVent && s.controls.ventSealed) game.toggleVent();
        const shouldWatch =
          !s.bellow.hunting && s.bellow.wind < 55 && !s.mur.atVent && !s.keeper.atDoor;
        if (shouldWatch && !s.controls.cameraUp) {
          game.toggleCamera();
          game.selectCamera('cam08');
        } else if (!shouldWatch && s.controls.cameraUp && s.bellow.wind > 82) {
          game.toggleCamera();
        }
        game.update(dt);
      }
      const end = game.getSnapshot();
      expect(end.scene, `seed ${seed} ended in ${end.scene} at hour ${end.hour}`).toBe('victory');
      expect(end.power.level).toBeGreaterThan(0);
    }
  });
});