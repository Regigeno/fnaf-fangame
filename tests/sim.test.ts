import { describe, expect, it } from "vitest";
import {
  aiForNight,
  createGame,
  drainPerSecond,
  occupants,
  tick,
  toggleCamera,
  toggleLeftDoor,
  toggleVent,
  usageOf,
} from "../src/sim";

function play(night = 1, hourSeconds = 10) {
  const state = createGame({ night, hourSeconds, seed: 7 });
  state.screen = "playing";
  state.introTimer = 0;
  return state;
}

describe("Mothglass simulation", () => {
  it("starts a night at 12AM with full power", () => {
    const state = createGame({ night: 1, hourSeconds: 10, seed: 1 });
    expect(state.hour).toBe(0);
    expect(state.power).toBe(100);
    expect(state.vela).toBe("stage");
    expect(state.screen).toBe("nightIntro");
  });

  it("drains more power as usage rises", () => {
    const state = play();
    const base = usageOf(state);
    toggleCamera(state);
    expect(usageOf(state)).toBeGreaterThan(base);
    expect(drainPerSecond(4)).toBeGreaterThan(drainPerSecond(1));
  });

  it("lets a closed left door turn Vela away", () => {
    const state = play();
    state.vela = "leftDoor";
    state.velaDoorTimer = 0;
    toggleLeftDoor(state);
    expect(state.leftDoor).toBe(true);
    for (let i = 0; i < 80; i += 1) tick(state, 0.1);
    expect(state.screen).toBe("playing");
    expect(state.vela).not.toBe("leftDoor");
  });

  it("kills the player if Vela waits at an open door", () => {
    const state = play();
    state.vela = "leftDoor";
    state.velaDoorTimer = 0;
    state.leftDoor = false;
    for (let i = 0; i < 80; i += 1) tick(state, 0.1);
    expect(["jumpscare", "gameover"]).toContain(state.screen);
    expect(state.killer).toBe("vela");
  });

  it("blocks Pip with the vent shutter", () => {
    const state = play();
    state.pip = "vent";
    state.pipVent = 3;
    toggleVent(state);
    expect(state.ventShut).toBe(true);
    state.pip = "office";
    tick(state, 0.2);
    expect(state.pip).toBe("vent");
    expect(state.screen).toBe("playing");
  });

  it("reaches 6AM and wins", () => {
    const state = play(1, 1);
    for (let hour = 0; hour < 6; hour += 1) {
      tick(state, 1.05);
    }
    expect(state.hour).toBe(6);
    expect(state.screen).toBe("victory");
    expect(state.won).toBe(true);
  });

  it("raises AI across the night", () => {
    const early = aiForNight(1, 0);
    const late = aiForNight(1, 5);
    expect(late.vela).toBeGreaterThan(early.vela);
    expect(aiForNight(5, 5).bram).toBeGreaterThan(aiForNight(1, 5).bram);
  });

  it("shows stage occupants on CAM 01", () => {
    const state = play();
    expect(occupants(state, "stage")).toEqual(["vela", "bram"]);
  });

  it("does not let an unattended later night reach 6AM", () => {
    let died = 0;
    for (let seed = 1; seed <= 8; seed += 1) {
      const state = createGame({ night: 3, hourSeconds: 20, seed });
      state.screen = "playing";
      for (let i = 0; i < 2000 && state.screen === "playing"; i += 1) {
        tick(state, 0.1);
      }
      if (state.won === false) died += 1;
    }
    expect(died).toBeGreaterThanOrEqual(6);
  });

  it("blacks out and then ends the night", () => {
    const state = play();
    state.power = 0.01;
    tick(state, 0.2);
    expect(state.power).toBe(0);
    expect(state.leftDoor).toBe(false);
    for (let i = 0; i < 80; i += 1) tick(state, 0.1);
    expect(state.killer).toBe("blackout");
  });
});
