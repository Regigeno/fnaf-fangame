import {
  AGGRESSION,
  DOOR_WINDOW,
  HOUR_SECONDS,
  LULLABY_DRAIN,
  LULLABY_WIND,
  MOVE_INTERVAL,
  NIGHT_SECONDS,
  PATHS,
  POWER_DRAIN,
  SILENCE_LIMIT,
} from "./config";
import type { AnimatronicId, AnimatronicState, GameSnapshot, Jumpscare, StageId, Toast } from "./types";
import { audio } from "./audio";

const TERMINALS: StageId[] = ["LEFT", "RIGHT", "CEILING"];

function rand(a: number, b: number) {
  return a + Math.random() * (b - a);
}

function clamp(v: number, a: number, b: number) {
  return v < a ? a : v > b ? b : v;
}

export interface InputState {
  camUp: boolean;
  camIndex: number;
  leftDoor: boolean;
  rightDoor: boolean;
  leftLight: boolean;
  rightLight: boolean;
  hatch: boolean;
  crank: boolean;
}

export class Game {
  snap: GameSnapshot;
  input: InputState = {
    camUp: false,
    camIndex: 1,
    leftDoor: false,
    rightDoor: false,
    leftLight: false,
    rightLight: false,
    hatch: false,
    crank: false,
  };
  private toasts: Toast[] = [];
  private ambientCooldown = 12;
  private staticTimer = 0;
  private footstepTimer = 0;
  private calloutTimer = 0;
  private lastHour = 0;
  private onPhaseChange: (phase: GameSnapshot["phase"]) => void;
  private onLoreUnlock: (id: string) => void;
  private unlocked: Set<string>;

  constructor(
    opts: {
      onPhaseChange: (p: GameSnapshot["phase"]) => void;
      onLoreUnlock: (id: string) => void;
      unlocked: string[];
      startHour?: number;
      deaths?: number;
    },
  ) {
    this.onPhaseChange = opts.onPhaseChange;
    this.onLoreUnlock = opts.onLoreUnlock;
    this.unlocked = new Set(opts.unlocked);
    this.snap = this.freshSnapshot(opts.startHour ?? 0, opts.deaths ?? 0);
    this.lastHour = opts.startHour ?? 0;
  }

  private freshSnapshot(startHour: number, deaths: number): GameSnapshot {
    const mk = (id: AnimatronicId, stage: StageId): AnimatronicState => ({
      id,
      stage,
      moveTimer: rand(MOVE_INTERVAL[id] * 0.7, MOVE_INTERVAL[id] * 1.4),
      threatTimer: 0,
      holdTimer: 0,
      cooldown: 0,
      visible: 0,
    });
    return {
      phase: "phone",
      time: startHour * HOUR_SECONDS,
      hour: startHour,
      power: 100,
      lullaby: 100,
      camUp: false,
      camIndex: 1,
      leftDoor: false,
      rightDoor: false,
      leftLight: false,
      rightLight: false,
      hatch: false,
      cranking: false,
      powerOut: false,
      powerOutTimer: 0,
      silenceTimer: 0,
      lookX: 0.5,
      animatronics: [mk("spare", 1), mk("dolly", 5), mk("gutter", 8)],
      jumpscare: null,
      toasts: [],
      secretCamUnlocked: false,
      lightsFlicker: 0,
      heartbeat: 0,
      ambientEvent: null,
      ambientEventT: 0,
      phone: null,
      startHour,
      deaths,
    };
  }

  get s() {
    return this.snap;
  }

  beginNight() {
    this.snap.phase = "playing";
    this.onPhaseChange("playing");
    audio.startAmbience();
    audio.setAmbienceLevel(0.55);
    audio.startLullaby();
  }

  toast(text: string, life = 3.4) {
    this.toasts.push({ text, t: 0, life });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  // ------------------------------------------------------------------ input

  setCamUp(up: boolean) {
    if (this.snap.phase !== "playing") return;
    if (up === this.snap.camUp) return;
    this.snap.camUp = up;
    audio.click(up ? 0.2 : -0.2);
    if (up) {
      audio.startStatic();
      this.snap.leftLight = false;
      this.snap.rightLight = false;
      this.input.leftLight = false;
      this.input.rightLight = false;
      audio.stopHeartbeat();
    } else {
      audio.stopStatic();
    }
    this.staticTimer = 0.28;
  }

  selectCam(id: number) {
    if (this.snap.phase !== "playing") return;
    if (id === this.snap.camIndex) return;
    if (id === 9 && !this.snap.secretCamUnlocked) return;
    this.snap.camIndex = id;
    this.staticTimer = 0.3;
    audio.camSwitch();
  }

  setLook(x: number) {
    this.snap.lookX = clamp(x, 0, 1);
  }

  toggleDoor(side: "left" | "right") {
    if (this.snap.phase !== "playing" || this.snap.camUp || this.snap.powerOut) return;
    const key = side === "left" ? "leftDoor" : "rightDoor";
    const next = !this.input[key];
    this.input[key] = next;
    this.snap[key] = next;
    if (next) audio.metalSlam(side === "left" ? -0.7 : 0.7);
    else audio.doorOpen(side === "left" ? -0.7 : 0.7);
  }

  toggleLight(side: "left" | "right") {
    if (this.snap.phase !== "playing" || this.snap.camUp || this.snap.powerOut) return;
    const key = side === "left" ? "leftLight" : "rightLight";
    const next = !this.input[key];
    // Only one light at a time (the office breaker can't handle both).
    this.input.leftLight = side === "left" ? next : false;
    this.input.rightLight = side === "right" ? next : false;
    this.snap.leftLight = this.input.leftLight;
    this.snap.rightLight = this.input.rightLight;
    audio.click(side === "left" ? -0.6 : 0.6);
    if (next) {
      const b = this.bumpFor(side);
      if (b) audio.breathe(side === "left" ? -0.6 : 0.6);
    }
  }

  private bumpFor(side: "left" | "right") {
    return this.snap.animatronics.find(
      (a) => a.stage === (side === "left" ? "LEFT" : "RIGHT") && a.cooldown <= 0,
    );
  }

  toggleHatch() {
    if (this.snap.phase !== "playing" || this.snap.powerOut) return;
    this.input.hatch = !this.input.hatch;
    this.snap.hatch = this.input.hatch;
    audio.hatchRattle();
  }

  setCrank(on: boolean) {
    if (this.snap.phase !== "playing" || this.snap.powerOut) return;
    this.input.crank = on;
    this.snap.cranking = on;
  }

  // ----------------------------------------------------------------- update

  update(dt: number) {
    const s = this.snap;
    dt = Math.min(dt, 0.05);

    // The scare plays out even after the phase flips.
    if (s.jumpscare) {
      s.jumpscare.t += dt;
      if (s.jumpscare.t > 1.15 && s.phase === "playing") {
        s.phase = "gameover";
        this.onPhaseChange("gameover");
      }
      return;
    }

    if (s.phase !== "playing" && s.phase !== "phone") return;

    // Toasts always tick.
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter((t) => t.t < t.life);
    s.toasts = this.toasts;

    if (s.phase === "phone") {
      // The office is live behind the call; only the clock and ambience run.
      s.time += dt * 0.34;
      this.tickAmbient(dt);
      this.updateHour();
      return;
    }

    s.time += dt;
    this.updateHour();

    // -------------------------------------------------------------- power
    if (!s.powerOut) {
      let drain = POWER_DRAIN.base;
      if (s.leftDoor) drain += POWER_DRAIN.door;
      if (s.rightDoor) drain += POWER_DRAIN.door;
      if (s.leftLight) drain += POWER_DRAIN.light;
      if (s.rightLight) drain += POWER_DRAIN.light;
      if (s.camUp) drain += POWER_DRAIN.cam;
      if (s.hatch) drain += POWER_DRAIN.door * 0.8;
      if (s.cranking) drain += POWER_DRAIN.crank;
      s.power = Math.max(0, s.power - drain * dt);
      if (s.power <= 0) this.powerOut();
    }

    // ------------------------------------------------------------ lullaby
    if (!s.powerOut) {
      if (s.cranking) {
        const before = s.lullaby;
        s.lullaby = Math.min(100, s.lullaby + LULLABY_WIND * dt);
        if (Math.floor(before / 6) !== Math.floor(s.lullaby / 6)) audio.crank();
        s.silenceTimer = 0;
      } else {
        s.lullaby = Math.max(0, s.lullaby - LULLABY_DRAIN * dt);
      }
      if (s.lullaby <= 0) {
        if (s.silenceTimer === 0) {
          audio.stopLullaby();
          audio.whisper(0);
          this.toast("the lullaby stopped", 4);
        }
        s.silenceTimer += dt;
        if (s.silenceTimer > SILENCE_LIMIT) {
          this.kill("dolly", "lullaby");
          return;
        }
      } else {
        if (s.silenceTimer > 0) audio.startLullaby();
        s.silenceTimer = 0;
      }
    }

    // ------------------------------------------------------- camera static
    if (this.staticTimer > 0) this.staticTimer = Math.max(0, this.staticTimer - dt);

    // ---------------------------------------------------------- animatrons
    this.updateAnimatronics(dt);

    // ------------------------------------------------------------- tension
    this.updateTension(dt);
    this.tickAmbient(dt);

    // Lights flicker while something is at a door.
    if (s.lightsFlicker > 0) s.lightsFlicker = Math.max(0, s.lightsFlicker - dt);

    // ------------------------------------------------------------- victory
    if (s.time >= NIGHT_SECONDS && s.phase === "playing") {
      s.phase = "victory";
      audio.stopHeartbeat();
      audio.stopStatic();
      audio.stopLullaby();
      this.onPhaseChange("victory");
    }
  }

  private updateHour() {
    const h = Math.floor(this.snap.time / HOUR_SECONDS);
    if (h !== this.lastHour) {
      this.lastHour = h;
      this.snap.hour = Math.min(h, 6);
      if (h === 2 && !this.unlocked.has("note-2")) {
        this.unlocked.add("note-2");
        this.onLoreUnlock("note-2");
      }
      if (h === 4 && !this.unlocked.has("note-3")) {
        this.unlocked.add("note-3");
        this.onLoreUnlock("note-3");
      }
      if (h >= 1) audio.distantRumble(0);
    }
  }

  private updateAnimatronics(dt: number) {
    const s = this.snap;
    const hour = clamp(s.hour, 0, 5);
    for (const a of s.animatronics) {
      if (a.cooldown > 0) {
        a.cooldown = Math.max(0, a.cooldown - dt);
        continue;
      }
      const path = PATHS[a.id];
      const idx = path.indexOf(a.stage);
      const atTerminal = TERMINALS.includes(a.stage);

      if (atTerminal) {
        const defended = this.isDefended(a.stage);
        const window = DOOR_WINDOW[a.id][hour];
          if (defended) {
          a.holdTimer += dt;
          if (a.holdTimer > 2.0) {
            // Repelled: fall back down the path.
            const back = Math.max(0, idx - 1 - Math.floor(Math.random() * 2));
            a.stage = path[back];
            a.holdTimer = 0;
            a.threatTimer = 0;
            a.cooldown = rand(6.5, 10.5);
            a.visible = 0;
            audio.thud(a.stage === "RIGHT" ? 0.7 : -0.7, 0.28);
          }
        } else {
          a.holdTimer = Math.max(0, a.holdTimer - dt * 0.7);
          a.threatTimer += dt;
          if (a.threatTimer >= window) {
            this.kill(a.id, a.stage === "CEILING" ? "ceiling" : "door");
            return;
          }
          // The lights are the early warning. This text cue is the last resort.
          const p = a.threatTimer / window;
          if (p > 0.86 && a.visible === 0) {
            a.visible = 1;
            this.toast(this.warningFor(a.id), 2.4);
            if (a.id === "gutter") audio.hatchRattle();
            else audio.breathe(a.stage === "LEFT" ? -0.7 : 0.7);
            s.lightsFlicker = 1.4;
          }
          if (a.id === "gutter" && p > 0.25) {
            this.footstepTimer -= dt;
            if (this.footstepTimer <= 0) {
              this.footstepTimer = 0.55;
              audio.pinCrash(0);
            }
          }
        }
      } else {
        a.visible = 0;
        a.moveTimer -= dt * this.moveSpeedMultiplier(a);
        if (a.moveTimer <= 0) {
          a.moveTimer = rand(MOVE_INTERVAL[a.id] * 0.72, MOVE_INTERVAL[a.id] * 1.32);
          const roll = Math.random() * 20;
          const aggro = AGGRESSION[a.id][hour] + (a.id === "dolly" ? this.dollyBonus() : 0);
          if (roll < aggro) {
            const next = path[idx + 1];
            if (next !== undefined) {
              a.stage = next;
              a.threatTimer = 0;
              a.holdTimer = 0;
              if (TERMINALS.includes(next)) {
                audio.footstep(next === "RIGHT" ? 0.8 : next === "LEFT" ? -0.8 : 0, 0.9);
                if (next === "CEILING") audio.hatchRattle();
                this.toast(this.arrivalFor(a.id), 2.8);
              }
            }
          }
        }
      }
    }
  }

  private moveSpeedMultiplier(a: AnimatronicState) {
    // They move faster while you are buried in the camera feed.
    let m = this.snap.camUp ? 1.35 : 1;
    if (a.id === "dolly" && this.snap.silenceTimer > 0) m *= 2.2;
    if (this.snap.power <= 20) m *= 1.15;
    return m;
  }

  private dollyBonus() {
    if (this.snap.lullaby <= 0) return 8;
    if (this.snap.lullaby < 35) return 3;
    return 0;
  }

  private isDefended(stage: StageId) {
    const s = this.snap;
    if (stage === "LEFT") return s.leftDoor;
    if (stage === "RIGHT") return s.rightDoor;
    if (stage === "CEILING") return s.hatch;
    return false;
  }

  private warningFor(id: AnimatronicId) {
    switch (id) {
      case "spare":
        return "something is at the left door";
      case "dolly":
        return "something is at the right door";
      case "gutter":
        return "the hatch is rattling";
    }
  }

  private arrivalFor(id: AnimatronicId) {
    switch (id) {
      case "spare":
        return "footsteps, west hall";
      case "dolly":
        return "a heavy roll, east hall";
      case "gutter":
        return "pins settling above the ceiling";
    }
  }

  private updateTension(dt: number) {
    const s = this.snap;
    let threat = 0;
    for (const a of s.animatronics) {
      if (TERMINALS.includes(a.stage)) {
        const w = DOOR_WINDOW[a.id][clamp(s.hour, 0, 5)];
        threat = Math.max(threat, a.threatTimer / w);
      }
    }
    if (s.silenceTimer > 0) threat = Math.max(threat, s.silenceTimer / SILENCE_LIMIT);
    s.heartbeat = threat;

    if (threat > 0.12 && !s.camUp) {
      audio.startHeartbeat(1.15 - threat * 0.78);
    } else {
      audio.stopHeartbeat();
    }
  }

  private tickAmbient(dt: number) {
    const s = this.snap;
    this.ambientCooldown -= dt;
    if (s.ambientEventT > 0) s.ambientEventT = Math.max(0, s.ambientEventT - dt);
    if (this.ambientCooldown <= 0) {
      this.ambientCooldown = rand(9, 22);
      const roll = Math.random();
      if (roll < 0.3) {
        s.ambientEvent = "rumble";
        s.ambientEventT = 3.2;
        audio.distantRumble(rand(-0.9, 0.9));
      } else if (roll < 0.5) {
        s.ambientEvent = "flicker";
        s.ambientEventT = 1.1;
        s.lightsFlicker = 1.1;
        audio.click(0);
      } else if (roll < 0.62) {
        s.ambientEvent = "whisper";
        s.ambientEventT = 1.4;
        audio.whisper(rand(-0.8, 0.8));
      } else if (roll < 0.74) {
        s.ambientEvent = "pins";
        s.ambientEventT = 1.8;
        audio.pinCrash(rand(-0.7, 0.7));
      } else if (roll < 0.86) {
        s.ambientEvent = "breathe";
        s.ambientEventT = 2.4;
        audio.breathe(rand(-0.9, 0.9));
      } else {
        s.ambientEvent = null;
      }
    }
  }

  private powerOut() {
    const s = this.snap;
    s.power = 0;
    s.powerOut = true;
    s.powerOutTimer = 0;
    s.leftDoor = false;
    s.rightDoor = false;
    s.hatch = false;
    s.leftLight = false;
    s.rightLight = false;
    s.camUp = false;
    s.cranking = false;
    this.input = {
      camUp: false,
      camIndex: s.camIndex,
      leftDoor: false,
      rightDoor: false,
      leftLight: false,
      rightLight: false,
      hatch: false,
      crank: false,
    };
    audio.stopStatic();
    audio.stopHeartbeat();
    audio.stopLullaby();
    audio.powerDown();
    audio.setAmbienceLevel(0.06);
    this.toast("POWER OUT", 6);
  }

  /** The dark sequence after the power dies. */
  updatePowerOut(dt: number) {
    const s = this.snap;
    if (!s.powerOut || s.jumpscare || s.phase !== "playing") return;
    s.powerOutTimer += dt;
    s.time += dt * 0.35;
    if (s.powerOutTimer > 6.5 && !this.powerOutMusic) {
      this.powerOutMusic = true;
      audio.startLullaby();
      audio.setLullabyTempo(0.46);
    }
    if (s.powerOutTimer > 15.5) {
      audio.setLullabyTempo(0.30);
      this.kill("spare", "powerout");
    }
  }

  private powerOutMusic = false;

  private kill(who: AnimatronicId, kind: Jumpscare["kind"]) {
    const s = this.snap;
    if (s.jumpscare) return;
    const j: Jumpscare = { who, t: 0, kind };
    s.jumpscare = j;
    s.deaths = (s.deaths ?? 0) + 1;
    audio.stopHeartbeat();
    audio.stopStatic();
    audio.stopLullaby();
    audio.jumpscare(who);
    s.camUp = false;
  }

  /** Unlock a lore file by id (used by in-world readable objects). */
  unlockNote(id: string) {
    if (this.unlocked.has(id)) return;
    this.unlocked.add(id);
    this.onLoreUnlock(id);
  }

  /** Unlock the secret camera — triggered by inspecting the far lanes. */
  unlockSecretCam() {
    if (this.snap.secretCamUnlocked) return;
    this.snap.secretCamUnlocked = true;
    this.toast("CAM 9 SIGNAL FOUND", 4);
    this.unlockNote("note-5");
    audio.whisper(0.1);
  }

  get unlockedNotes() {
    return Array.from(this.unlocked);
  }
}
