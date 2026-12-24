import { describe, expect, it } from 'vitest';
import { NIGHT_DURATION_SECONDS, SECONDS_PER_HOUR } from './constants';
import {
  computeUsageLevel,
  createInitialState,
  selectCamera,
  setWindingChime,
  stepGameState,
  toggleLeftDoor,
  toggleLeftLight,
  toggleMonitor,
  toggleRightDoor,
  toggleVentSeal,
  triggerBobblehead,
  triggerPosterInspect,
} from './engine';

const alwaysZero = () => 0;
const alwaysHigh = () => 0.99;

describe('Alderbrook Observatory Game Engine', () => {
  it('computes generator usage bars accurately across active systems', () => {
    let state = createInitialState('standard');
    expect(computeUsageLevel(state)).toBe(1);

    state = toggleLeftDoor(state).state;
    expect(state.usageLevel).toBe(2);

    state = toggleRightDoor(state).state;
    expect(state.usageLevel).toBe(3);

    state = toggleVentSeal(state).state;
    expect(state.usageLevel).toBe(4);

    state = toggleLeftLight(state).state;
    expect(state.usageLevel).toBe(5);

    // Opening monitor turns off lights and adds monitor draw -> still 5
    state = toggleMonitor(state, alwaysHigh).state;
    expect(state.leftLightOn).toBe(false);
    expect(state.usageLevel).toBe(5);

    // Winding CAM 08 chime adds +1 -> caps at 6
    state = selectCamera(state, 'CAM_08').state;
    state = setWindingChime(state, true);
    expect(state.usageLevel).toBe(6);
  });

  it('progresses from 12 AM to 6 AM victory when surviving full shift', () => {
    let state = createInitialState('standard');
    // Disable enemy movement with high RNG and keep chime topped up
    for (let i = 0; i < NIGHT_DURATION_SECONDS * 10 + 5; i++) {
      state.pendulum.chimeTension = 100;
      const res = stepGameState(state, 0.1, alwaysHigh);
      state = res.state;
      if (state.phase === 'victory') break;
    }
    expect(state.phase).toBe('victory');
    expect(state.hour).toBe(6);
    expect(state.power).toBeGreaterThan(50); // Base 1-bar draw leaves ample power
  });

  it('repels Orion when West Blast Door is sealed, and jumpscares when left open', () => {
    // Repel case
    let state = createInitialState('standard');
    state.orion.location = 'LEFT_DOOR';
    state.orion.routeIndex = 4;
    state.orion.doorPatience = 0.05;
    state = toggleLeftDoor(state).state;

    const repelled = stepGameState(state, 0.1, alwaysHigh);
    expect(repelled.state.phase).toBe('playing');
    expect(repelled.state.orion.location).not.toBe('LEFT_DOOR');
    expect(repelled.state.stats.orionRepels).toBe(1);
    expect(repelled.events.some((e) => e.type === 'door_repel')).toBe(true);

    // Open door attack case
    let openState = createInitialState('standard');
    openState.orion.location = 'LEFT_DOOR';
    openState.orion.routeIndex = 4;
    openState.orion.doorPatience = 0.05;

    const attacked = stepGameState(openState, 0.1, alwaysHigh);
    expect(attacked.state.phase).toBe('jumpscare');
    expect(attacked.state.jumpscare?.attacker).toBe('orion');
  });

  it('repels Vesper when East Blast Door is sealed, and jumpscares when left open', () => {
    let state = createInitialState('standard');
    state.vesper.location = 'RIGHT_DOOR';
    state.vesper.routeIndex = 4;
    state.vesper.doorPatience = 0.05;
    state = toggleRightDoor(state).state;

    const repelled = stepGameState(state, 0.1, alwaysHigh);
    expect(repelled.state.phase).toBe('playing');
    expect(repelled.state.stats.vesperRepels).toBe(1);

    let openState = createInitialState('standard');
    openState.vesper.location = 'RIGHT_DOOR';
    openState.vesper.routeIndex = 4;
    openState.vesper.doorPatience = 0.05;

    const attacked = stepGameState(openState, 0.1, alwaysHigh);
    expect(attacked.state.phase).toBe('jumpscare');
    expect(attacked.state.jumpscare?.attacker).toBe('vesper');
  });

  it('handles Pendulum chime unwinding, winding, vent breach, and vent seal repel', () => {
    let state = createInitialState('standard');
    state.hour = 3;
    state.pendulum.chimeTension = 1;

    // Drain to 0 -> breaches overhead vent (stage 3)
    let res = stepGameState(state, 0.1, alwaysHigh);
    state = res.state;
    // Step until breach
    for (let i = 0; i < 10 && state.pendulum.stage < 3; i++) {
      res = stepGameState(state, 0.1, alwaysHigh);
      state = res.state;
    }
    expect(state.pendulum.stage).toBe(3);

    // Seal vent before timer expires -> repels Pendulum!
    state = toggleVentSeal(state).state;
    state.pendulum.ventTimer = 0.05;
    res = stepGameState(state, 0.1, alwaysHigh);
    expect(res.state.phase).toBe('playing');
    expect(res.state.pendulum.stage).toBe(1);
    expect(res.state.stats.pendulumRepels).toBe(1);

    // Winding chime increases tension
    let windState = createInitialState('standard');
    windState.pendulum.chimeTension = 40;
    windState = toggleMonitor(windState, alwaysHigh).state;
    windState = selectCamera(windState, 'CAM_08').state;
    windState = setWindingChime(windState, true);
    const wound = stepGameState(windState, 0.1, alwaysHigh).state;
    expect(wound.pendulum.chimeTension).toBeGreaterThan(40);
  });

  it('banishes Unit-00 (The Eclipse) when flipping monitor up, or jumpscares on stare', () => {
    let state = createInitialState('standard');
    state.hour = 4;
    state.eclipse.cooldown = 0;

    // Flip monitor up then down with rng = 0 -> Eclipse manifests
    state = toggleMonitor(state, alwaysHigh).state;
    const lowered = toggleMonitor(state, alwaysZero);
    expect(lowered.state.eclipse.activeInOffice).toBe(true);

    // Flipping monitor up banishes it safely
    const banished = toggleMonitor(lowered.state, alwaysHigh);
    expect(banished.state.eclipse.activeInOffice).toBe(false);
    expect(banished.state.stats.eclipseBanishes).toBe(1);

    // Staring too long triggers jumpscare
    let stareState = lowered.state;
    stareState.eclipse.stareTimer = 3.15;
    const scared = stepGameState(stareState, 0.1, alwaysHigh);
    expect(scared.state.phase).toBe('jumpscare');
    expect(scared.state.jumpscare?.attacker).toBe('eclipse');
  });

  it('triggers blackout sequence at 0% power and allows 6 AM survival save during blackout', () => {
    let state = createInitialState('standard');
    state = toggleLeftDoor(state).state;
    state.power = 0.002;
    state.elapsedSeconds = SECONDS_PER_HOUR * 5 + 59.95;
    state.hour = 5;

    const outage = stepGameState(state, 0.04, alwaysHigh);
    expect(outage.state.phase).toBe('blackout');
    expect(outage.state.leftDoorClosed).toBe(false);

    // Next tick hits 6:00 AM during blackout -> miracle survival victory!
    const saved = stepGameState(outage.state, 0.05, alwaysHigh);
    expect(saved.state.phase).toBe('victory');
  });

  it('tracks easter eggs for Orion bobblehead honks and Stargazer poster inspection', () => {
    let state = createInitialState('standard');
    for (let i = 0; i < 5; i++) {
      state = triggerBobblehead(state).state;
    }
    expect(state.stats.bobbleheadHonks).toBe(5);
    expect(state.stats.secretsFound).toContain('BRASS_BEAK_HONK');
    expect(state.stats.secretsFound).toContain('VANCE_CODE_1989');

    state = triggerPosterInspect(state).state;
    expect(state.stats.secretsFound).toContain('STAR_CHART_SCRATCH');
  });
});
