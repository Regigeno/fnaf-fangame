import "./style.css";
import { loadAssets, type AssetMap } from "./assets";
import { AudioBus } from "./audio";
import { DESK_NOTES, PHONE_CALLS } from "./lore";
import { cameraButtonAt, drawCover, renderGame } from "./render";
import { loadSave, unlockNext, writeSave, type SaveData } from "./save";
import {
  createGame,
  selectCam,
  setLeftLight,
  setRightLight,
  tick,
  toggleCamera,
  toggleLamp,
  toggleLeftDoor,
  toggleRightDoor,
  toggleVent,
  type CamId,
  type GameState,
} from "./sim";


const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const overlay = document.querySelector<HTMLDivElement>("#overlay")!;
const ctx = canvas.getContext("2d")!;
const audio = new AudioBus();
const debug = new URLSearchParams(location.search).has("debug");

let assets: AssetMap;
let save: SaveData = loadSave();
let state: GameState | null = null;
let last = performance.now();
let pointer = { x: 0.5, y: 0.5, down: false };
let noteIndex = 0;
let phoneShown = 0;
let lastHour = 0;
let lastPower = 100;
let lastScreen = "";
let lightHold: "left" | "right" | null = null;

audio.setMuted(save.muted);

function view() {
  return { w: canvas.width, h: canvas.height };
}

function canvasPoint(ev: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
    y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
    nx: (ev.clientX - rect.left) / rect.width,
    ny: (ev.clientY - rect.top) / rect.height,
  };
}

function startNight(night: number) {
  state = createGame({
    night,
    hourSeconds: debug ? 8 : 52,
    seed: Date.now() % 100000,
  });
  lastHour = 0;
  lastPower = 100;
  phoneShown = 0;
  noteIndex = 0;
  overlay.innerHTML = "";
  audio.phone();
}

function showTitle() {
  state = null;
  overlay.innerHTML = `
    <div class="menu">
      <h1>THE MOTHGLASS<br/>PARLOUR</h1>
      <p class="sub">NIGHT WATCH · 12 AM TO 6 AM</p>
      <div>
        <button data-act="new">NEW NIGHT</button>
        <button data-act="continue">CONTINUE · NIGHT ${save.unlockedNight}</button>
        <button data-act="howto">HOW TO PLAY</button>
        <button data-act="mute">${save.muted ? "UNMUTE" : "MUTE"}</button>
      </div>
    </div>
  `;
}

function showHowto() {
  overlay.innerHTML = `
    <div class="panel">
      <h2>How to keep the watch</h2>
      <p>Survive from 12 AM to 6 AM. The Keepers walk the Parlour after hours.</p>
      <ul>
        <li>Move the mouse left and right to look at the doors. A / D also work.</li>
        <li>Hold a hall light to see who is waiting. Close the door if a Keeper is there.</li>
        <li>Press C or the camera bar to raise the tablet. Watch the rooms. Watching Vela can make her retreat.</li>
        <li>Bram follows noise. Camera flips and door slams draw him east.</li>
        <li>If Pip leaves the atelier, seal the vent with V before she reaches the office.</li>
        <li>Check Collection Hall. If the Curator's case is empty, keep the desk lamp on with SPACE.</li>
        <li>Every device drains power. At 0%, the Parlour goes dark.</li>
      </ul>
      <p>Click the papers on the desk for notes. Survive the night to unlock the next.</p>
      <button data-act="title">BACK</button>
    </div>
  `;
}

function killerLine(killer: GameState["killer"]): string {
  if (killer === "vela") return "VELA LEFT THE WEST HALL";
  if (killer === "bram") return "BRAM FOLLOWED THE NOISE";
  if (killer === "pip") return "PIP CAME THROUGH THE VENT";
  if (killer === "curator") return "THE CURATOR LEFT HIS CASE";
  if (killer === "blackout") return "THE PARLOUR WENT DARK";
  return "THE WATCH ENDED BEFORE 6 AM";
}

function showGameOver() {
  overlay.innerHTML = `
    <div class="banner">
      <div>
        <h2>SIGNAL LOST</h2>
        <p>${killerLine(state?.killer ?? null)}</p>
        <button data-act="retry">TRY AGAIN</button>
        <button data-act="title">TITLE</button>
      </div>
    </div>
  `;
}

function showVictory() {
  const night = state?.night ?? 1;
  save = unlockNext(night);
  const lastNight = night >= 5;
  overlay.innerHTML = `
    <div class="banner">
      <div>
        <h2>6:00 AM</h2>
        <p>${lastNight ? "THE PARLOUR IS CLOSED. THE MOTHS STAY." : `NIGHT ${night} COMPLETE`}</p>
        ${lastNight ? "<p>A final ledger notes: four Keepers returned to inventory. One lamp was left burning.</p>" : ""}
        <button data-act="${lastNight ? "title" : "next"}">${lastNight ? "TITLE" : "NEXT NIGHT"}</button>
        <button data-act="title">TITLE</button>
      </div>
    </div>
  `;
}

function bindOverlay() {
  overlay.onclick = async (ev) => {
    const target = ev.target as HTMLElement;
    const act = target.dataset.act;
    if (!act) return;
    await audio.start();
    audio.click();
    if (act === "new") startNight(1);
    if (act === "continue") startNight(save.unlockedNight);
    if (act === "howto") showHowto();
    if (act === "title") showTitle();
    if (act === "retry") startNight(state?.night ?? 1);
    if (act === "next") startNight((state?.night ?? 1) + 1);
    if (act === "mute") {
      save.muted = !save.muted;
      writeSave(save);
      audio.setMuted(save.muted);
      showTitle();
    }
  };
}

function handleOfficeClick(x: number, y: number) {
  if (!state || state.screen !== "playing") return;
  const { w, h } = view();
  if (state.cameraUp) {
    const cam = cameraButtonAt(x, y, view());
    if (cam) {
      selectCam(state, cam as CamId);
      audio.camera();
    }
    if (y > 64 && y < 96 && x > w / 2 - 90 && x < w / 2 + 90) {
      toggleCamera(state);
      audio.camera();
    }
    return;
  }

  if (y > h - 58 && x > w / 2 - 90 && x < w / 2 + 90) {
    toggleCamera(state);
    audio.camera();
    return;
  }
  if (y > h - 58 && x > w - 210 && x < w - 20) {
    toggleVent(state);
    audio.door(state.ventShut);
    return;
  }
  if (state.look < 0.34) {
    if (x >= 36 && x <= 150 && y >= h * 0.42 && y <= h * 0.42 + 40) {
      toggleLeftDoor(state);
      audio.door(state.leftDoor);
    }
  }
  if (state.look > 0.66) {
    if (x >= w - 150 && x <= w - 36 && y >= h * 0.42 && y <= h * 0.42 + 40) {
      toggleRightDoor(state);
      audio.door(state.rightDoor);
    }
  }
  if (state.look > 0.34 && state.look < 0.66 && y > h * 0.62 && y < h * 0.86 && x > w * 0.28 && x < w * 0.72) {
    noteIndex = noteIndex >= DESK_NOTES.length ? 1 : noteIndex + 1;
    audio.click();
  }
  if (state.look > 0.4 && state.look < 0.7 && x > w * 0.55 && x < w * 0.72 && y > h * 0.28 && y < h * 0.55) {
    toggleLamp(state);
    audio.light();
  }
}

function updateLightsFromPointer() {
  if (!state || state.screen !== "playing" || state.cameraUp || !pointer.down) {
    if (state && lightHold === "left") setLeftLight(state, false);
    if (state && lightHold === "right") setRightLight(state, false);
    lightHold = null;
    return;
  }
  const { w, h } = view();
  const x = pointer.x * w;
  const y = pointer.y * h;
  if (state.look < 0.34 && x >= 36 && x <= 150 && y >= h * 0.42 + 50 && y <= h * 0.42 + 90) {
    setLeftLight(state, true);
    if (lightHold !== "left") audio.light();
    lightHold = "left";
    return;
  }
  if (state.look > 0.66 && x >= w - 150 && x <= w - 36 && y >= h * 0.42 + 50 && y <= h * 0.42 + 90) {
    setRightLight(state, true);
    if (lightHold !== "right") audio.light();
    lightHold = "right";
    return;
  }
  if (lightHold === "left") setLeftLight(state, false);
  if (lightHold === "right") setRightLight(state, false);
  lightHold = null;
}

function drawPhone() {
  if (!state || state.screen !== "playing" || state.cameraUp) return;
  const lines = PHONE_CALLS[state.night] ?? PHONE_CALLS[1];
  const elapsed = state.phoneTimer;
  if (elapsed <= 0 || elapsed > lines.length * 4.2 + 1) return;
  const idx = Math.min(lines.length - 1, Math.floor(elapsed / 4.2));
  if (idx !== phoneShown) {
    phoneShown = idx;
  }
  ctx.fillStyle = "rgba(0,0,0,0.62)";
  ctx.fillRect(80, canvas.height - 168, canvas.width - 160, 64);
  ctx.fillStyle = "#e8dcc0";
  ctx.font = "18px 'Special Elite', monospace";
  ctx.fillText(lines[idx], 100, canvas.height - 130);
}

function drawNote() {
  if (!state || state.screen !== "playing" || noteIndex === 0) return;
  ctx.fillStyle = "rgba(20,16,10,0.82)";
  ctx.fillRect(canvas.width / 2 - 280, 120, 560, 70);
  ctx.fillStyle = "#e8dcc0";
  ctx.font = "15px 'Special Elite', monospace";
  wrapText(DESK_NOTES[noteIndex - 1] ?? DESK_NOTES[0], canvas.width / 2 - 260, 148, 520, 20);
}

function wrapText(text: string, x: number, y: number, max: number, line: number) {
  const words = text.split(" ");
  let lineText = "";
  let yy = y;
  for (const word of words) {
    const test = `${lineText}${word} `;
    if (ctx.measureText(test).width > max) {
      ctx.fillText(lineText, x, yy);
      lineText = `${word} `;
      yy += line;
    } else {
      lineText = test;
    }
  }
  ctx.fillText(lineText, x, yy);
}

function drawIntro() {
  if (!state || state.screen !== "nightIntro") return;
  ctx.fillStyle = "rgba(0,0,0,0.72)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#e8dcc0";
  ctx.font = "54px Cinzel, serif";
  ctx.textAlign = "center";
  ctx.fillText("12:00 AM", canvas.width / 2, canvas.height / 2 - 10);
  ctx.font = "22px 'Special Elite', monospace";
  ctx.fillStyle = "#7ea8a0";
  ctx.fillText(`NIGHT ${state.night}`, canvas.width / 2, canvas.height / 2 + 36);
  ctx.textAlign = "left";
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!state) {
    drawCover(ctx, assets.title, canvas.width, canvas.height, 0.25);
  } else {
    if (state.screen === "playing" || state.screen === "nightIntro") {
      state.look += (pointer.x - state.look) * Math.min(1, dt * 6);
    }
    tick(state, dt);
    updateLightsFromPointer();
    renderGame(ctx, assets, state, view(), debug);
    drawIntro();
    drawPhone();
    drawNote();

    if (state.hour !== lastHour && state.screen === "playing") {
      lastHour = state.hour;
      audio.hourChime();
    }
    if (lastPower > 0 && state.power <= 0) {
      audio.powerDown();
      audio.musicBox();
    }
    lastPower = state.power;
    audio.setOfficeTone(state.power, state.cameraUp, state.power <= 0);

    if (state.screen !== lastScreen) {
      if (state.screen === "jumpscare") audio.jumpscare();
      if (state.screen === "gameover") showGameOver();
      if (state.screen === "victory") {
        audio.sixAm();
        showVictory();
      }
      lastScreen = state.screen;
    }
  }

  requestAnimationFrame(frame);
}

async function boot() {
  overlay.innerHTML = `<div class="banner"><div><h2>LIGHTING THE LAMPS</h2><p>LOADING THE PARLOUR</p></div></div>`;
  assets = await loadAssets();
  bindOverlay();
  showTitle();
  lastScreen = "title";
  requestAnimationFrame(frame);
}

canvas.addEventListener("pointermove", (ev) => {
  const p = canvasPoint(ev);
  pointer.x = p.nx;
  pointer.y = p.ny;
});

canvas.addEventListener("pointerdown", async (ev) => {
  await audio.start();
  const p = canvasPoint(ev);
  pointer.x = p.nx;
  pointer.y = p.ny;
  pointer.down = true;
  handleOfficeClick(p.x, p.y);
});

canvas.addEventListener("pointerup", () => {
  pointer.down = false;
});

window.addEventListener("keydown", async (ev) => {
  if (!state) return;
  await audio.start();
  if (ev.key === "c" || ev.key === "C" || ev.key === "Control") {
    ev.preventDefault();
    toggleCamera(state);
    audio.camera();
  }
  if (ev.key === "v" || ev.key === "V") {
    toggleVent(state);
    audio.door(state.ventShut);
  }
  if (ev.key === " ") {
    ev.preventDefault();
    toggleLamp(state);
    audio.light();
  }
  if (ev.key === "a" || ev.key === "A" || ev.key === "ArrowLeft") pointer.x = 0.1;
  if (ev.key === "d" || ev.key === "D" || ev.key === "ArrowRight") pointer.x = 0.9;
  if (ev.key === "q" || ev.key === "Q") {
    toggleLeftDoor(state);
    audio.door(state.leftDoor);
  }
  if (ev.key === "e" || ev.key === "E") {
    toggleRightDoor(state);
    audio.door(state.rightDoor);
  }
  if (ev.key === "1") setLeftLight(state, true);
  if (ev.key === "2") setRightLight(state, true);
});

window.addEventListener("keyup", (ev) => {
  if (!state) return;
  if (ev.key === "1") setLeftLight(state, false);
  if (ev.key === "2") setRightLight(state, false);
});

void boot();
