import { CAM_ASSET, type AssetMap } from "./assets";
import { CAMERAS, hourLabel, occupants, type AnimId, type GameState } from "./sim";
import { EASTER_EGGS } from "./lore";

export interface View {
  w: number;
  h: number;
}

const PORTRAIT: Record<AnimId, keyof AssetMap> = {
  vela: "vela",
  bram: "bram",
  pip: "pip",
  curator: "curator",
};

export function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  darken = 0,
): void {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  if (darken > 0) {
    ctx.fillStyle = `rgba(0,0,0,${darken})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawCamCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
): void {
  const sx = img.width * 0.04;
  const sy = img.height * 0.12;
  const sw = img.width * 0.92;
  const sh = img.height * 0.74;
  const scale = Math.max(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(img, sx, sy, sw, sh, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function officeImage(assets: AssetMap, state: GameState): HTMLImageElement {
  if (state.power <= 0) return assets.officeBlackout;
  if (state.curator === "office" && !state.lampOn) return assets.officeCurator;
  if (state.look < 0.34) {
    if (state.leftDoor) return assets.officeLeftClosed;
    if (state.leftLight && state.vela === "leftDoor") return assets.officeLeftVela;
    return assets.officeLeftOpen;
  }
  if (state.look > 0.66) {
    if (state.rightDoor) return assets.officeRightClosed;
    if (state.rightLight && state.bram === "rightDoor") return assets.officeRightBram;
    return assets.officeRightOpen;
  }
  return assets.officeCenter;
}

function drawNoise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number): void {
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  for (let i = 0; i < data.length; i += 16) {
    const n = (Math.random() - 0.5) * 80 * amount;
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
  }
  ctx.putImageData(image, 0, 0);
}

function drawScanlines(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
}

function drawPortrait(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  height: number,
  alpha: number,
): void {
  const width = height * (img.width / img.height);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y + height * 0.48, width * 0.38, height * 0.48, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, x, y, width, height);
  ctx.restore();
}

function drawCamera(ctx: CanvasRenderingContext2D, assets: AssetMap, state: GameState, view: View): void {
  const { w, h } = view;
  const key = CAM_ASSET[state.currentCam];
  drawCamCover(ctx, assets[key], w, h);
  ctx.fillStyle = "rgba(20, 40, 36, 0.18)";
  ctx.fillRect(0, 0, w, h);

  const present = occupants(state, state.currentCam);
  present.forEach((id, index) => {
    const img = assets[PORTRAIT[id]];
    const height = id === "pip" ? h * 0.58 : h * 0.72;
    const x = w * (0.16 + index * 0.26);
    const y = h - height - 108;
    drawPortrait(ctx, img, x, y, height, 0.95);
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(x + 20, y + height - 28, 120, 22);
    ctx.fillStyle = "#f0e2b8";
    ctx.font = "14px 'Special Elite', monospace";
    ctx.fillText(id.toUpperCase(), x + 28, y + height - 12);
  });

  if (state.currentCam === "collection" && state.curator !== "case") {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(w * 0.38, h * 0.28, w * 0.24, h * 0.42);
    ctx.fillStyle = "#c9a45a";
    ctx.font = "18px 'Special Elite', monospace";
    ctx.fillText("CASE EMPTY", w * 0.42, h * 0.5);
  }

  if (state.currentCam === "vent" && state.pip === "vent") {
    ctx.fillStyle = "#e8dcc0";
    ctx.font = "16px 'Special Elite', monospace";
    ctx.fillText(`VENT DEPTH ${state.pipVent}/3`, 36, h - 78);
  }

  if (state.currentCam === "boiler") {
    ctx.fillStyle = "rgba(232,220,192,0.8)";
    ctx.font = "15px 'Special Elite', monospace";
    ctx.fillText(EASTER_EGGS.boilerHint, 36, h - 128);
  }
  if (state.currentCam === "entrance") {
    ctx.fillStyle = "rgba(232,220,192,0.8)";
    ctx.font = "15px 'Special Elite', monospace";
    ctx.fillText(EASTER_EGGS.entranceHint, 36, h - 128);
  }

  if (state.mothOnLens > 0) {
    ctx.fillStyle = `rgba(201,164,90,${0.25 * state.mothOnLens})`;
    ctx.beginPath();
    ctx.ellipse(w * 0.72, h * 0.3, 46, 22, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawScanlines(ctx, w, h);
  if (state.camStatic > 0) drawNoise(ctx, w, h, state.camStatic * 1.6);

  ctx.fillStyle = "rgba(0,0,0,0.92)";
  ctx.fillRect(0, 0, w, 54);
  ctx.fillRect(0, h - 100, w, 100);
  const cam = CAMERAS.find((c) => c.id === state.currentCam);
  ctx.fillStyle = "#d7f3ea";
  ctx.font = "20px 'Special Elite', monospace";
  ctx.fillText(`${cam?.short ?? "CAM"}  ${cam?.label ?? ""}`, 250, 34);
  ctx.fillStyle = "#e8dcc0";
  ctx.font = "18px Cinzel, serif";
  ctx.fillText(hourLabel(state.hour), 24, 34);
  ctx.fillStyle = Math.floor(performance.now() / 500) % 2 === 0 ? "#d45454" : "#6a2020";
  ctx.beginPath();
  ctx.arc(w - 36, 28, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d7f3ea";
  ctx.fillText("REC", w - 86, 34);
  ctx.fillStyle = "rgba(8,12,14,0.82)";
  ctx.fillRect(w / 2 - 90, 64, 180, 32);
  ctx.strokeStyle = "#c9a45a";
  ctx.strokeRect(w / 2 - 90, 64, 180, 32);
  ctx.fillStyle = "#e8dcc0";
  ctx.font = "14px 'Special Elite', monospace";
  ctx.fillText("LOWER  [C]", w / 2 - 52, 85);

  CAMERAS.forEach((camBtn, i) => {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const x = 280 + col * 118;
    const y = h - 92 + row * 38;
    const active = camBtn.id === state.currentCam;
    ctx.fillStyle = active ? "rgba(201,164,90,0.85)" : "rgba(10,16,18,0.8)";
    ctx.fillRect(x, y, 108, 32);
    ctx.strokeStyle = "rgba(215,243,234,0.4)";
    ctx.strokeRect(x, y, 108, 32);
    ctx.fillStyle = active ? "#1a120c" : "#d7f3ea";
    ctx.font = "13px 'Special Elite', monospace";
    ctx.fillText(camBtn.short, x + 10, y + 21);
  });

  ctx.fillStyle = "rgba(8,12,14,0.82)";
  ctx.fillRect(w - 250, 70, 226, 168);
  ctx.strokeStyle = "rgba(201,164,90,0.45)";
  ctx.strokeRect(w - 250, 70, 226, 168);
  ctx.fillStyle = "#c9a45a";
  ctx.font = "14px Cinzel, serif";
  ctx.fillText("PARLOUR MAP", w - 232, 92);
  const rooms: { id: string; x: number; y: number; label: string }[] = [
    { id: "stage", x: 70, y: 28, label: "ST" },
    { id: "westGallery", x: 28, y: 62, label: "WG" },
    { id: "dining", x: 112, y: 62, label: "DN" },
    { id: "collection", x: 70, y: 62, label: "CL" },
    { id: "westHall", x: 28, y: 96, label: "WH" },
    { id: "eastHall", x: 112, y: 96, label: "EH" },
    { id: "atelier", x: 28, y: 128, label: "AT" },
    { id: "vent", x: 70, y: 128, label: "VT" },
    { id: "boiler", x: 112, y: 128, label: "BR" },
    { id: "entrance", x: 70, y: 150, label: "IN" },
  ];
  rooms.forEach((room) => {
    const occupied = occupants(state, room.id as GameState["currentCam"]).length > 0;
    ctx.fillStyle = room.id === state.currentCam ? "#c9a45a" : occupied ? "#a33b3b" : "#243033";
    ctx.fillRect(w - 250 + room.x, 70 + room.y, 36, 22);
    ctx.fillStyle = room.id === state.currentCam ? "#1a120c" : "#e8dcc0";
    ctx.font = "11px 'Special Elite', monospace";
    ctx.fillText(room.label, w - 242 + room.x, 85 + room.y);
  });
}

function drawHud(ctx: CanvasRenderingContext2D, state: GameState, view: View, debug: boolean): void {
  const { w, h } = view;
  if (!state.cameraUp) {
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(0, 0, 280, 86);
    ctx.fillStyle = "#e8dcc0";
    ctx.font = "28px Cinzel, serif";
    ctx.fillText(hourLabel(state.hour), 20, 38);
    ctx.font = "16px 'Special Elite', monospace";
    ctx.fillStyle = "#7ea8a0";
    ctx.fillText(`NIGHT ${state.night}`, 20, 64);
  }

  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(16, h - 92, 250, 74);
  ctx.fillStyle = "#e8dcc0";
  ctx.font = "16px 'Special Elite', monospace";
  ctx.fillText(`POWER ${Math.ceil(state.power)}%`, 28, h - 64);
  ctx.fillStyle = "#243033";
  ctx.fillRect(28, h - 52, 180, 12);
  ctx.fillStyle = state.power < 20 ? "#a33b3b" : "#c9a45a";
  ctx.fillRect(28, h - 52, 180 * (state.power / 100), 12);
  ctx.fillStyle = "#7ea8a0";
  ctx.fillText(`USAGE ${"▮".repeat(Math.max(0, state.usage))}`, 28, h - 24);

  if (!state.cameraUp && state.power > 0) {
    ctx.fillStyle = "rgba(8,12,14,0.8)";
    ctx.fillRect(w / 2 - 90, h - 58, 180, 40);
    ctx.strokeStyle = "#c9a45a";
    ctx.strokeRect(w / 2 - 90, h - 58, 180, 40);
    ctx.fillStyle = "#e8dcc0";
    ctx.font = "16px 'Special Elite', monospace";
    ctx.fillText("CAMERA  [C]", w / 2 - 62, h - 32);

    ctx.fillStyle = state.ventShut ? "rgba(163,59,59,0.85)" : "rgba(8,12,14,0.8)";
    ctx.fillRect(w - 210, h - 58, 190, 40);
    ctx.strokeStyle = "#c9a45a";
    ctx.strokeRect(w - 210, h - 58, 190, 40);
    ctx.fillStyle = "#e8dcc0";
    ctx.fillText(state.ventShut ? "VENT SEALED [V]" : "SEAL VENT [V]", w - 198, h - 32);
  }

  if (state.look < 0.34 && !state.cameraUp && state.power > 0) {
    drawSideButtons(ctx, 36, h * 0.42, state.leftDoor, state.leftLight, "LEFT");
  }
  if (state.look > 0.66 && !state.cameraUp && state.power > 0) {
    drawSideButtons(ctx, w - 150, h * 0.42, state.rightDoor, state.rightLight, "RIGHT");
  }

  if (state.curator === "office") {
    ctx.fillStyle = "rgba(201,164,90,0.9)";
    ctx.font = "18px 'Special Elite', monospace";
    ctx.fillText("THE LAMP. NOW.  [SPACE]", w / 2 - 130, 80);
  }

  if (state.pip === "office") {
    ctx.fillStyle = "#d45454";
    ctx.font = "18px 'Special Elite', monospace";
    ctx.fillText("VENT BREACH — SEAL IT", w / 2 - 120, 108);
  }

  if (debug && !state.cameraUp) {
    ctx.fillStyle = "#9f9";
    ctx.font = "12px monospace";
    ctx.fillText(
      `V:${state.vela} B:${state.bram} P:${state.pip}/${state.pipVent} C:${state.curator}`,
      20,
      110,
    );
  }
}

function drawSideButtons(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  door: boolean,
  light: boolean,
  side: string,
): void {
  ctx.fillStyle = door ? "rgba(163,59,59,0.9)" : "rgba(8,12,14,0.82)";
  ctx.fillRect(x, y, 114, 40);
  ctx.strokeStyle = "#c9a45a";
  ctx.strokeRect(x, y, 114, 40);
  ctx.fillStyle = "#e8dcc0";
  ctx.font = "14px 'Special Elite', monospace";
  ctx.fillText(door ? "DOOR SHUT" : "CLOSE DOOR", x + 10, y + 25);

  ctx.fillStyle = light ? "rgba(201,164,90,0.9)" : "rgba(8,12,14,0.82)";
  ctx.fillRect(x, y + 50, 114, 40);
  ctx.strokeRect(x, y + 50, 114, 40);
  ctx.fillStyle = light ? "#1a120c" : "#e8dcc0";
  ctx.fillText(light ? "LIGHT ON" : "HALL LIGHT", x + 12, y + 75);
  ctx.fillStyle = "#7ea8a0";
  ctx.fillText(side, x + 8, y - 8);
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  assets: AssetMap,
  state: GameState,
  view: View,
  debug: boolean,
): void {
  const { w, h } = view;
  ctx.clearRect(0, 0, w, h);

  if (state.screen === "jumpscare") {
    const scare =
      state.killer === "bram"
        ? assets.scareBram
        : state.killer === "pip"
          ? assets.scarePip
          : state.killer === "curator"
            ? assets.scareCurator
            : assets.scareVela;
    const shake = (Math.random() - 0.5) * 18;
    ctx.save();
    ctx.translate(shake, shake);
    drawCover(ctx, scare, w, h);
    ctx.restore();
    drawNoise(ctx, w, h, 0.35);
    return;
  }

  if (state.cameraUp && state.power > 0) {
    drawCamera(ctx, assets, state, view);
  } else {
    const img = officeImage(assets, state);
    let dark = 0.08;
    if (!state.lampOn) dark += 0.28;
    if (state.flicker > 0) dark += 0.25;
    if (state.power <= 0) dark = 0.05;
    if (state.look < 0.34 && !state.leftLight && !state.leftDoor) dark += 0.12;
    if (state.look > 0.66 && !state.rightLight && !state.rightDoor) dark += 0.12;
    drawCover(ctx, img, w, h, dark);

    if (state.curator === "office" && state.lampOn) {
      drawPortrait(ctx, assets.curator, w * 0.58, h * 0.12, h * 0.8, 0.55);
    }
    if (state.pip === "office") {
      drawPortrait(ctx, assets.pip, w * 0.08, h * 0.28, h * 0.55, 0.9);
    }
    if (
      state.screen === "playing" &&
      state.ventShut &&
      state.look > 0.34 &&
      state.look < 0.66
    ) {
      ctx.fillStyle = "rgba(20,24,26,0.55)";
      ctx.fillRect(w * 0.38, 18, w * 0.24, 46);
      ctx.strokeStyle = "#8a9094";
      for (let i = 0; i < 8; i += 1) {
        ctx.beginPath();
        ctx.moveTo(w * 0.38, 22 + i * 5);
        ctx.lineTo(w * 0.62, 22 + i * 5);
        ctx.stroke();
      }
    }

    if (state.screen === "playing" && state.look > 0.34 && state.look < 0.66) {
      ctx.fillStyle = "rgba(12,10,8,0.72)";
      ctx.fillRect(w * 0.445, h * 0.755, 78, 22);
      ctx.fillStyle = "#f0e2b8";
      ctx.font = "14px 'Special Elite', monospace";
      ctx.fillText("NOTES", w * 0.46, h * 0.775);
    }
  }

  if (state.screen === "playing" || state.screen === "nightIntro") {
    drawHud(ctx, state, view, debug);
  }

  if (state.power > 0 && state.power < 18 && state.screen === "playing") {
    ctx.fillStyle = `rgba(80,0,0,${0.08 + Math.sin(performance.now() / 180) * 0.05})`;
    ctx.fillRect(0, 0, w, h);
  }
}

export function cameraButtonAt(x: number, y: number, view: View): string | null {
  for (let i = 0; i < CAMERAS.length; i += 1) {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const bx = 280 + col * 118;
    const by = view.h - 92 + row * 38;
    if (x >= bx && x <= bx + 108 && y >= by && y <= by + 32) return CAMERAS[i].id;
  }
  return null;
}
