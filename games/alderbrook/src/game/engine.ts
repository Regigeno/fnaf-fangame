import {
  BRIEFING_LINES,
  DIFFICULTY_CURVES,
  NIGHT_DURATION_SECONDS,
  ORION_ROUTE,
  POWER_DRAIN_PER_SEC,
  SECONDS_PER_HOUR,
  VESPER_ROUTE,
} from './constants';
import {
  AnimatronicId,
  CameraId,
  DifficultyMode,
  GameEvent,
  GameState,
} from './types';

export type RngFn = () => number;

export function createInitialState(
  difficulty: DifficultyMode = 'standard',
  phase: GameState['phase'] = 'playing'
): GameState {
  return {
    phase,
    difficulty,
    paused: false,
    elapsedSeconds: 0,
    hour: 0,

    power: 100,
    usageLevel: 1,
    leftDoorClosed: false,
    rightDoorClosed: false,
    ventSealed: false,
    leftLightOn: false,
    rightLightOn: false,
    leftDoorAnim: 0,
    rightDoorAnim: 0,
    ventAnim: 0,

    officePan: 0,
    targetPan: 0,
    monitorOpen: false,
    monitorAnim: 0,
    activeCamera: 'CAM_01',
    camStaticTimer: 0,
    windingChime: false,

    orion: {
      routeIndex: 0,
      location: 'CAM_01',
      moveTimer: 16, // Brief atmospheric calm at start of 12 AM
      doorPatience: 0,
      repelledCount: 0,
      spottedAtDoor: false,
    },
    vesper: {
      routeIndex: 0,
      location: 'CAM_01',
      moveTimer: 22,
      doorPatience: 0,
      repelledCount: 0,
      spottedAtDoor: false,
    },
    pendulum: {
      chimeTension: 100,
      stage: 0,
      ventTimer: 0,
      breachCount: 0,
      warningPlayed: false,
    },
    eclipse: {
      activeInOffice: false,
      stareTimer: 0,
      cooldown: 45,
      appearances: 0,
    },

    briefingActive: true,
    briefingMuted: false,
    briefingElapsed: 0,
    hallucination: 'none',
    hallucinationTimer: 0,
    posterVariant: 'normal',
    ambientEventTimer: 18,
    lightFlicker: 0,
    fanAngle: 0,
    fanSpeed: 10,
    bobbleheadWobble: 0,
    recentNotice: null,
    recentNoticeTimer: 0,

    blackout: null,
    jumpscare: null,
    stats: {
      doorsClosedCount: 0,
      lightsUsedCount: 0,
      chimeWindsSeconds: 0,
      closeCalls: 0,
      bobbleheadHonks: 0,
      secretsFound: [],
      orionRepels: 0,
      vesperRepels: 0,
      pendulumRepels: 0,
      eclipseBanishes: 0,
    },
  };
}

export function computeUsageLevel(state: GameState): number {
  let bars = 1; // Base desk + booth power
  if (state.leftDoorClosed) bars++;
  if (state.rightDoorClosed) bars++;
  if (state.ventSealed) bars++;
  if (state.leftLightOn || state.rightLightOn) bars++;
  if (state.monitorOpen) bars++;
  if (state.monitorOpen && state.activeCamera === 'CAM_08' && state.windingChime) {
    bars++;
  }
  return Math.min(6, bars);
}

function triggerJumpscare(
  state: GameState,
  attacker: AnimatronicId,
  reason: string,
  events: GameEvent[]
): GameState {
  events.push({ type: 'jumpscare_start', attacker });
  return {
    ...state,
    phase: 'jumpscare',
    monitorOpen: false,
    monitorAnim: 0,
    windingChime: false,
    leftLightOn: false,
    rightLightOn: false,
    jumpscare: {
      attacker,
      elapsed: 0,
      duration: 1.45,
      reason,
    },
  };
}

function triggerBlackout(state: GameState, rng: RngFn, events: GameEvent[]): GameState {
  events.push({ type: 'power_outage' });
  return {
    ...state,
    phase: 'blackout',
    power: 0,
    usageLevel: 0,
    leftDoorClosed: false,
    rightDoorClosed: false,
    ventSealed: false,
    leftLightOn: false,
    rightLightOn: false,
    monitorOpen: false,
    windingChime: false,
    eclipse: { ...state.eclipse, activeInOffice: false, stareTimer: 0 },
    blackout: {
      stage: 'dark',
      timer: 3.0 + rng() * 2.2,
      eyesFlicker: 0,
      musicNoteIndex: 0,
      musicNoteTimer: 0.48,
    },
  };
}

function lerpTowards(current: number, target: number, step: number): number {
  if (current < target) return Math.min(target, current + step);
  if (current > target) return Math.max(target, current - step);
  return current;
}

export function stepGameState(
  prev: GameState,
  rawDt: number,
  rng: RngFn = Math.random
): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  if (prev.paused) return { state: prev, events };

  const dt = Math.max(0, Math.min(0.1, rawDt));

  // Jumpscare animation phase
  if (prev.phase === 'jumpscare' && prev.jumpscare) {
    const nextElapsed = prev.jumpscare.elapsed + dt;
    if (nextElapsed >= prev.jumpscare.duration) {
      return {
        state: {
          ...prev,
          phase: 'gameover',
          jumpscare: { ...prev.jumpscare, elapsed: prev.jumpscare.duration },
        },
        events,
      };
    }
    return {
      state: {
        ...prev,
        jumpscare: { ...prev.jumpscare, elapsed: nextElapsed },
      },
      events,
    };
  }

  if (prev.phase !== 'playing' && prev.phase !== 'blackout') {
    return { state: prev, events };
  }

  let state: GameState = {
    ...prev,
    orion: { ...prev.orion },
    vesper: { ...prev.vesper },
    pendulum: { ...prev.pendulum },
    eclipse: { ...prev.eclipse },
    stats: { ...prev.stats },
  };

  // Advance night clock (even during blackout — classic 6 AM miracle saves!)
  state.elapsedSeconds += dt;
  const newHour = Math.min(6, Math.floor(state.elapsedSeconds / SECONDS_PER_HOUR));
  if (newHour > state.hour) {
    state.hour = newHour;
    if (newHour >= 6) {
      events.push({ type: 'victory' });
      state.phase = 'victory';
      state.monitorOpen = false;
      state.windingChime = false;
      return { state, events };
    }
    events.push({ type: 'hour_change', hour: newHour });
  }

  // Smooth mechanical animations
  state.leftDoorAnim = lerpTowards(state.leftDoorAnim, state.leftDoorClosed ? 1 : 0, dt * 7.5);
  state.rightDoorAnim = lerpTowards(state.rightDoorAnim, state.rightDoorClosed ? 1 : 0, dt * 7.5);
  state.ventAnim = lerpTowards(state.ventAnim, state.ventSealed ? 1 : 0, dt * 8.0);
  state.monitorAnim = lerpTowards(state.monitorAnim, state.monitorOpen ? 1 : 0, dt * 8.5);
  state.officePan += (state.targetPan - state.officePan) * Math.min(1, dt * 9.5);
  state.bobbleheadWobble = Math.max(0, state.bobbleheadWobble - dt * 2.4);

  if (state.recentNoticeTimer > 0) {
    state.recentNoticeTimer = Math.max(0, state.recentNoticeTimer - dt);
    if (state.recentNoticeTimer === 0) state.recentNotice = null;
  }

  // Blackout sequence
  if (state.phase === 'blackout' && state.blackout) {
    const b = { ...state.blackout };
    state.fanSpeed = Math.max(0, state.fanSpeed - dt * 3.8);
    state.fanAngle += state.fanSpeed * dt;
    b.timer -= dt;

    if (b.stage === 'dark') {
      if (b.timer <= 0) {
        b.stage = 'eyes';
        // Play ~10–14 notes of Orion's haunting melody (~5–7 seconds)
        b.timer = 4.8 + rng() * 2.4;
        b.musicNoteTimer = 0.05;
        b.eyesFlicker = 1;
        events.push({ type: 'blackout_eyes' });
      }
    } else if (b.stage === 'eyes') {
      b.musicNoteTimer -= dt;
      if (b.musicNoteTimer <= 0) {
        events.push({ type: 'blackout_note', noteIndex: b.musicNoteIndex });
        b.musicNoteIndex++;
        b.musicNoteTimer = 0.48;
        b.eyesFlicker = 0.55 + rng() * 0.45;
      } else {
        b.eyesFlicker = Math.max(0.2, b.eyesFlicker - dt * 0.9);
      }
      if (b.timer <= 0) {
        b.stage = 'silence';
        b.timer = 2.0 + rng() * 2.2;
        b.eyesFlicker = 0;
        events.push({ type: 'blackout_silence' });
      }
    } else if (b.stage === 'silence') {
      if (b.timer <= 0) {
        state.blackout = b;
        return {
          state: triggerJumpscare(
            state,
            'orion',
            'Backup generator depleted — Orion struck in the dark.',
            events
          ),
          events,
        };
      }
    }

    state.blackout = b;
    return { state, events };
  }

  // Playing phase updates
  state.fanAngle = (state.fanAngle + state.fanSpeed * dt) % (Math.PI * 2);

  // Cassette briefing timer
  if (state.briefingActive) {
    state.briefingElapsed += dt;
    const lastLineEnd = BRIEFING_LINES[BRIEFING_LINES.length - 1].endSec;
    if (state.briefingElapsed >= lastLineEnd + 1.5) {
      state.briefingActive = false;
    }
  }

  // Camera static decay
  if (state.camStaticTimer > 0) {
    state.camStaticTimer = Math.max(0, state.camStaticTimer - dt);
  }

  // Subtle office fluorescent light flicker (intensifies at low power or late hours)
  const flickerChance = state.power < 20 ? 0.08 : state.hour >= 3 ? 0.025 : 0.008;
  if (rng() < flickerChance) {
    state.lightFlicker = 0.25 + rng() * 0.55;
  } else {
    state.lightFlicker = Math.max(0, state.lightFlicker - dt * 4.5);
  }

  // Power calculation
  state.usageLevel = computeUsageLevel(state);
  const drainRate = POWER_DRAIN_PER_SEC[state.usageLevel] ?? 0.88;
  state.power = Math.max(0, state.power - drainRate * dt);
  if (state.power <= 0) {
    return { state: triggerBlackout(state, rng, events), events };
  }

  const curve = DIFFICULTY_CURVES[state.difficulty][Math.min(5, state.hour)];

  // --- 1. ORION THE BRASS OWL (West Wing -> Left Door) ---
  if (state.orion.location === 'LEFT_DOOR') {
    state.orion.doorPatience -= dt;
    if (state.leftLightOn && !state.monitorOpen && !state.orion.spottedAtDoor) {
      state.orion.spottedAtDoor = true;
      events.push({ type: 'door_spotted', animatronic: 'orion', side: 'left' });
    }
    if (state.orion.doorPatience <= 0) {
      if (state.leftDoorClosed) {
        // Repelled!
        state.orion.routeIndex = rng() < 0.65 ? 1 : 0; // Back to CAM_02 or CAM_01
        state.orion.location = ORION_ROUTE[state.orion.routeIndex];
        state.orion.moveTimer = state.difficulty === 'eclipse' ? 5.5 : 7.5;
        state.orion.spottedAtDoor = false;
        state.orion.repelledCount++;
        state.stats.orionRepels++;
        state.stats.closeCalls++;
        events.push({ type: 'door_repel', animatronic: 'orion', side: 'left' });
        if (state.monitorOpen && state.activeCamera === state.orion.location) {
          state.camStaticTimer = 0.65;
          events.push({ type: 'camera_static' });
        }
      } else {
        return {
          state: triggerJumpscare(
            state,
            'orion',
            'Orion entered through the open West Blast Door.',
            events
          ),
          events,
        };
      }
    }
  } else {
    state.orion.moveTimer -= dt;
    if (state.orion.moveTimer <= 0) {
      state.orion.moveTimer = state.difficulty === 'eclipse' ? 4.2 : 5.0;
      const watched = state.monitorOpen && state.activeCamera === state.orion.location;
      const effectiveLevel = watched ? curve.orionLevel * 0.58 : curve.orionLevel;
      if (rng() * 20 < effectiveLevel) {
        const oldCam = state.orion.location;
        // Occasional minor backtrack for unpredictability (15% if mid-route)
        const stepForward =
          state.orion.routeIndex > 1 && state.orion.routeIndex < 4 && rng() < 0.14 ? -1 : 1;
        state.orion.routeIndex = Math.max(
          0,
          Math.min(ORION_ROUTE.length - 1, state.orion.routeIndex + stepForward)
        );
        state.orion.location = ORION_ROUTE[state.orion.routeIndex];
        state.orion.spottedAtDoor = false;

        if (state.orion.location === 'LEFT_DOOR') {
          state.orion.doorPatience = state.difficulty === 'eclipse' ? 4.8 : 6.8;
          events.push({ type: 'footstep', side: 'left', intensity: 1.0 });
        } else if (state.orion.location === 'CAM_06') {
          events.push({ type: 'footstep', side: 'left', intensity: 0.65 });
        } else if (state.orion.location === 'CAM_04') {
          events.push({ type: 'footstep', side: 'left', intensity: 0.35 });
        }

        if (
          state.monitorOpen &&
          (state.activeCamera === oldCam || state.activeCamera === state.orion.location)
        ) {
          state.camStaticTimer = 0.7;
          events.push({ type: 'camera_static' });
        }
      }
    }
  }

  // --- 2. VESPER THE VELVET MOTH (East Wing -> Right Door, sound/power reactive) ---
  if (state.vesper.location === 'RIGHT_DOOR') {
    state.vesper.doorPatience -= dt;
    if (state.rightLightOn && !state.monitorOpen && !state.vesper.spottedAtDoor) {
      state.vesper.spottedAtDoor = true;
      events.push({ type: 'door_spotted', animatronic: 'vesper', side: 'right' });
    }
    if (state.vesper.doorPatience <= 0) {
      if (state.rightDoorClosed) {
        state.vesper.routeIndex = rng() < 0.65 ? 1 : 0; // Back to CAM_03 or CAM_01
        state.vesper.location = VESPER_ROUTE[state.vesper.routeIndex];
        state.vesper.moveTimer = state.difficulty === 'eclipse' ? 5.0 : 7.0;
        state.vesper.spottedAtDoor = false;
        state.vesper.repelledCount++;
        state.stats.vesperRepels++;
        state.stats.closeCalls++;
        events.push({ type: 'door_repel', animatronic: 'vesper', side: 'right' });
        if (state.monitorOpen && state.activeCamera === state.vesper.location) {
          state.camStaticTimer = 0.65;
          events.push({ type: 'camera_static' });
        }
      } else {
        return {
          state: triggerJumpscare(
            state,
            'vesper',
            'Vesper slipped through the open East Blast Door.',
            events
          ),
          events,
        };
      }
    }
  } else {
    state.vesper.moveTimer -= dt;
    if (state.vesper.moveTimer <= 0) {
      state.vesper.moveTimer = state.difficulty === 'eclipse' ? 3.9 : 4.6;
      const noiseBonus = state.usageLevel >= 3 ? 2.5 : 0;
      const watched = state.monitorOpen && state.activeCamera === state.vesper.location;
      const effectiveLevel = Math.max(
        0,
        (curve.vesperLevel + noiseBonus) * (watched ? 0.68 : 1)
      );
      if (rng() * 20 < effectiveLevel) {
        const oldCam = state.vesper.location;
        const stepForward =
          state.vesper.routeIndex > 1 && state.vesper.routeIndex < 4 && rng() < 0.12 ? -1 : 1;
        state.vesper.routeIndex = Math.max(
          0,
          Math.min(VESPER_ROUTE.length - 1, state.vesper.routeIndex + stepForward)
        );
        state.vesper.location = VESPER_ROUTE[state.vesper.routeIndex];
        state.vesper.spottedAtDoor = false;

        if (state.vesper.location === 'RIGHT_DOOR') {
          state.vesper.doorPatience = state.difficulty === 'eclipse' ? 4.4 : 6.2;
          events.push({ type: 'wing_flutter', side: 'right', intensity: 1.0 });
        } else if (state.vesper.location === 'CAM_07') {
          events.push({ type: 'wing_flutter', side: 'right', intensity: 0.65 });
        } else if (state.vesper.location === 'CAM_05') {
          events.push({ type: 'wing_flutter', side: 'right', intensity: 0.35 });
        }

        if (
          state.monitorOpen &&
          (state.activeCamera === oldCam || state.activeCamera === state.vesper.location)
        ) {
          state.camStaticTimer = 0.7;
          events.push({ type: 'camera_static' });
        }
      }
    }
  }

  // --- 3. PENDULUM (CAM 08 Clockwork Shaft -> Overhead Vent) ---
  const activelyWinding =
    state.monitorOpen &&
    state.activeCamera === 'CAM_08' &&
    state.windingChime &&
    state.pendulum.stage < 3;

  if (state.pendulum.stage === 3) {
    // Breached in overhead vent!
    state.pendulum.ventTimer -= dt;
    if (state.pendulum.ventTimer <= 0) {
      if (state.ventSealed) {
        // Blocked Pendulum! Retreats up shaft
        state.pendulum.stage = 1;
        state.pendulum.chimeTension = 58;
        state.pendulum.warningPlayed = false;
        state.stats.pendulumRepels++;
        state.stats.closeCalls++;
        events.push({ type: 'vent_repel' });
      } else {
        return {
          state: triggerJumpscare(
            state,
            'pendulum',
            'The Orrery Chime unwound — Pendulum dropped from the unsealed ceiling vent.',
            events
          ),
          events,
        };
      }
    }
  } else {
    if (activelyWinding) {
      const prevBucket = Math.floor(state.pendulum.chimeTension / 6);
      state.pendulum.chimeTension = Math.min(100, state.pendulum.chimeTension + 26 * dt);
      state.stats.chimeWindsSeconds += dt;
      const nextBucket = Math.floor(state.pendulum.chimeTension / 6);
      if (nextBucket > prevBucket) {
        events.push({ type: 'chime_note', tension: state.pendulum.chimeTension });
      }
      if (state.pendulum.chimeTension > 35) {
        state.pendulum.warningPlayed = false;
      }
    } else {
      // Observing CAM 08 slows unwind by 25%
      const slowFactor = state.monitorOpen && state.activeCamera === 'CAM_08' ? 0.75 : 1.0;
      state.pendulum.chimeTension = Math.max(
        0,
        state.pendulum.chimeTension - curve.pendulumDrainPerSec * slowFactor * dt
      );
    }

    if (state.pendulum.chimeTension <= 0) {
      state.pendulum.stage = 3;
      state.pendulum.ventTimer = state.difficulty === 'eclipse' ? 4.3 : 5.6;
      state.pendulum.breachCount++;
      state.windingChime = false;
      events.push({ type: 'vent_scrape' });
      if (state.monitorOpen && state.activeCamera === 'CAM_08') {
        state.camStaticTimer = 0.8;
        events.push({ type: 'camera_static' });
      }
    } else if (state.pendulum.chimeTension < 40) {
      state.pendulum.stage = 2;
      if (!state.pendulum.warningPlayed && state.pendulum.chimeTension < 28) {
        state.pendulum.warningPlayed = true;
        events.push({ type: 'chime_warning' });
      }
    } else if (state.pendulum.chimeTension < 70) {
      state.pendulum.stage = 1;
    } else {
      state.pendulum.stage = 0;
    }
  }

  // --- 4. THE ECLIPSE (UNIT-00 — Office Hallucination Threat) ---
  if (state.eclipse.cooldown > 0) {
    state.eclipse.cooldown = Math.max(0, state.eclipse.cooldown - dt);
  }
  if (state.eclipse.activeInOffice && !state.monitorOpen) {
    state.eclipse.stareTimer += dt;
    const limit = state.difficulty === 'eclipse' ? 2.4 : 3.2;
    if (state.eclipse.stareTimer >= limit) {
      return {
        state: triggerJumpscare(
          state,
          'eclipse',
          'You stared too long at Unit-00 (The Eclipse). Flip the monitor up to banish it.',
          events
        ),
        events,
      };
    }
  }

  // --- ATMOSPHERIC STINGS & ENVIRONMENTAL HALLUCINATIONS ---
  if (state.hallucinationTimer > 0) {
    state.hallucinationTimer = Math.max(0, state.hallucinationTimer - dt);
    if (state.hallucinationTimer === 0) {
      state.hallucination = 'none';
      state.posterVariant = 'normal';
    }
  }

  state.ambientEventTimer -= dt;
  if (state.ambientEventTimer <= 0) {
    state.ambientEventTimer = 14 + rng() * 18;
    const roll = rng();
    if (roll < 0.28) {
      events.push({ type: 'ambient_sting', kind: 'clang' });
    } else if (roll < 0.54) {
      events.push({ type: 'ambient_sting', kind: 'bell' });
    } else if (roll < 0.78 && state.hour >= 2) {
      events.push({ type: 'ambient_sting', kind: 'whisper' });
      if (state.hallucinationTimer === 0 && rng() < 0.55) {
        state.hallucination = rng() < 0.5 ? 'poster_eyes' : 'poster_eclipse';
        state.posterVariant = state.hallucination === 'poster_eclipse' ? 'eclipse' : 'eyes';
        state.hallucinationTimer = 4.5;
        if (!state.stats.secretsFound.includes('SHIFTING_POSTER')) {
          state.stats.secretsFound = [...state.stats.secretsFound, 'SHIFTING_POSTER'];
        }
      }
    } else {
      events.push({ type: 'ambient_sting', kind: 'tick' });
    }
  }

  return { state, events };
}

// --- PLAYER ACTIONS ---

export function toggleLeftDoor(state: GameState): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing' || state.paused || state.monitorOpen) {
    return { state, events: [] };
  }
  const closed = !state.leftDoorClosed;
  const next: GameState = {
    ...state,
    leftDoorClosed: closed,
    stats: {
      ...state.stats,
      doorsClosedCount: state.stats.doorsClosedCount + (closed ? 1 : 0),
    },
  };
  next.usageLevel = computeUsageLevel(next);
  return { state: next, events: [{ type: 'door_toggle', side: 'left', closed }] };
}

export function toggleRightDoor(state: GameState): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing' || state.paused || state.monitorOpen) {
    return { state, events: [] };
  }
  const closed = !state.rightDoorClosed;
  const next: GameState = {
    ...state,
    rightDoorClosed: closed,
    stats: {
      ...state.stats,
      doorsClosedCount: state.stats.doorsClosedCount + (closed ? 1 : 0),
    },
  };
  next.usageLevel = computeUsageLevel(next);
  return { state: next, events: [{ type: 'door_toggle', side: 'right', closed }] };
}

export function toggleVentSeal(state: GameState): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing' || state.paused || state.monitorOpen) {
    return { state, events: [] };
  }
  const closed = !state.ventSealed;
  const next: GameState = {
    ...state,
    ventSealed: closed,
    stats: {
      ...state.stats,
      doorsClosedCount: state.stats.doorsClosedCount + (closed ? 1 : 0),
    },
  };
  next.usageLevel = computeUsageLevel(next);
  return { state: next, events: [{ type: 'vent_toggle', closed }] };
}

export function toggleLeftLight(state: GameState): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing' || state.paused || state.monitorOpen) {
    return { state, events: [] };
  }
  const on = !state.leftLightOn;
  const next: GameState = {
    ...state,
    leftLightOn: on,
    rightLightOn: on ? false : state.rightLightOn,
    stats: {
      ...state.stats,
      lightsUsedCount: state.stats.lightsUsedCount + (on ? 1 : 0),
    },
  };
  next.usageLevel = computeUsageLevel(next);
  return { state: next, events: [{ type: 'light_toggle', side: 'left', on }] };
}

export function toggleRightLight(state: GameState): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing' || state.paused || state.monitorOpen) {
    return { state, events: [] };
  }
  const on = !state.rightLightOn;
  const next: GameState = {
    ...state,
    rightLightOn: on,
    leftLightOn: on ? false : state.leftLightOn,
    stats: {
      ...state.stats,
      lightsUsedCount: state.stats.lightsUsedCount + (on ? 1 : 0),
    },
  };
  next.usageLevel = computeUsageLevel(next);
  return { state: next, events: [{ type: 'light_toggle', side: 'right', on }] };
}

export function toggleMonitor(
  state: GameState,
  rng: RngFn = Math.random
): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing' || state.paused) {
    return { state, events: [] };
  }
  const open = !state.monitorOpen;
  const events: GameEvent[] = [{ type: 'monitor_toggle', open }];

  const next: GameState = {
    ...state,
    monitorOpen: open,
    leftLightOn: open ? false : state.leftLightOn,
    rightLightOn: open ? false : state.rightLightOn,
    windingChime: open ? state.windingChime : false,
    camStaticTimer: open ? 0.24 : state.camStaticTimer,
    eclipse: { ...state.eclipse },
    stats: { ...state.stats },
  };

  if (open && state.eclipse.activeInOffice) {
    // Flipping the monitor banishes Unit-00!
    next.eclipse.activeInOffice = false;
    next.eclipse.stareTimer = 0;
    next.eclipse.cooldown = 36;
    next.stats.eclipseBanishes++;
    next.stats.closeCalls++;
    events.push({ type: 'eclipse_banish' });
  } else if (!open && !state.eclipse.activeInOffice && state.eclipse.cooldown <= 0) {
    const curve = DIFFICULTY_CURVES[state.difficulty][Math.min(5, state.hour)];
    if (rng() < curve.eclipseChancePerFlip) {
      next.eclipse.activeInOffice = true;
      next.eclipse.stareTimer = 0;
      next.eclipse.appearances++;
      if (!next.stats.secretsFound.includes('UNIT_00_SIGHTING')) {
        next.stats.secretsFound = [...next.stats.secretsFound, 'UNIT_00_SIGHTING'];
      }
      events.push({ type: 'eclipse_appear' });
    }
  }

  next.usageLevel = computeUsageLevel(next);
  return { state: next, events };
}

export function selectCamera(
  state: GameState,
  camera: CameraId
): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing' || state.paused || !state.monitorOpen) {
    return { state, events: [] };
  }
  if (state.activeCamera === camera) return { state, events: [] };
  const next: GameState = {
    ...state,
    activeCamera: camera,
    windingChime: camera === 'CAM_08' ? state.windingChime : false,
    camStaticTimer: 0.22,
  };
  next.usageLevel = computeUsageLevel(next);
  return { state: next, events: [{ type: 'camera_switch', camera }] };
}

export function setWindingChime(state: GameState, winding: boolean): GameState {
  if (state.phase !== 'playing' || !state.monitorOpen || state.activeCamera !== 'CAM_08') {
    if (!state.windingChime) return state;
    const cleared = { ...state, windingChime: false };
    cleared.usageLevel = computeUsageLevel(cleared);
    return cleared;
  }
  const next = { ...state, windingChime: winding };
  next.usageLevel = computeUsageLevel(next);
  return next;
}

export function triggerBobblehead(state: GameState): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing' || state.monitorOpen) return { state, events: [] };
  const honks = state.stats.bobbleheadHonks + 1;
  const secrets = [...state.stats.secretsFound];
  let notice = state.recentNotice;
  let noticeTimer = state.recentNoticeTimer;
  const events: GameEvent[] = [{ type: 'bobblehead_honk' }];

  if (honks === 1 && !secrets.includes('BRASS_BEAK_HONK')) {
    secrets.push('BRASS_BEAK_HONK');
  }
  if (honks === 5 && !secrets.includes('VANCE_CODE_1989')) {
    secrets.push('VANCE_CODE_1989');
    notice = 'HIDDEN TAPE LOG UNLOCKED: "11-14-1989 // UNIT-00 WAS NEVER EMPTY"';
    noticeTimer = 5.0;
    events.push({ type: 'secret_chime', id: 'VANCE_CODE_1989' });
  }

  return {
    state: {
      ...state,
      bobbleheadWobble: 1.0,
      recentNotice: notice,
      recentNoticeTimer: noticeTimer,
      stats: {
        ...state.stats,
        bobbleheadHonks: honks,
        secretsFound: secrets,
      },
    },
    events,
  };
}

export function triggerPosterInspect(state: GameState): { state: GameState; events: GameEvent[] } {
  if (state.phase !== 'playing' || state.monitorOpen) return { state, events: [] };
  const secrets = [...state.stats.secretsFound];
  const alreadyFound = secrets.includes('STAR_CHART_SCRATCH');
  if (!alreadyFound) secrets.push('STAR_CHART_SCRATCH');

  return {
    state: {
      ...state,
      posterVariant: state.posterVariant === 'normal' ? 'eyes' : 'normal',
      hallucinationTimer: 3.5,
      recentNotice:
        'SCRATCHED BEHIND THE POSTER: "KELLER NEVER LEFT THE SHAFT — LISTEN FOR THE BELLS"',
      recentNoticeTimer: 5.0,
      stats: {
        ...state.stats,
        secretsFound: secrets,
      },
    },
    events: [{ type: 'secret_chime', id: 'STAR_CHART_SCRATCH' }],
  };
}

export function skipBriefing(state: GameState): GameState {
  return {
    ...state,
    briefingActive: false,
    briefingMuted: true,
  };
}

export function getActiveBriefingLine(state: GameState) {
  if (!state.briefingActive || state.briefingMuted) return null;
  return (
    BRIEFING_LINES.find(
      (line) =>
        state.briefingElapsed >= line.startSec && state.briefingElapsed <= line.endSec
    ) ?? null
  );
}

export function getNightProgress(state: GameState): number {
  return Math.max(0, Math.min(1, state.elapsedSeconds / NIGHT_DURATION_SECONDS));
}
