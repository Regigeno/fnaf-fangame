import { CAMERAS, MAP_BOUNDS, MAP_LAYOUT, MAP_ORIGIN, MAP_SCALE, VIEW_H, VIEW_W } from "../config";
import type { GameSnapshot } from "../types";
import { drawAnimatronic, pinPath } from "./animatronics";
import { drawGlow, drawNoise, drawScanlines, drawVignette, roundRect } from "./fx";

const t = () => performance.now() / 1000;

function seed(i: number) {
  const s = Math.sin(i * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

function roomShell(
  ctx: CanvasRenderingContext2D,
  opts: { ceil: string; floor: string; wall: string; back: string; horizon?: number },
) {
  const hz = opts.horizon ?? 0.55;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, opts.ceil);
  g.addColorStop(hz * 0.85, opts.wall);
  g.addColorStop(hz, opts.back);
  g.addColorStop(hz + 0.02, opts.floor);
  g.addColorStop(1, "#050505");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function perspectiveFloor(
  ctx: CanvasRenderingContext2D,
  horizon: number,
  color: string,
  lines = 10,
  depth = 22,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  // Receding lines toward a vanishing point.
  const vpX = VIEW_W / 2;
  for (let i = -depth; i <= depth; i++) {
    ctx.beginPath();
    ctx.moveTo(vpX + i * (VIEW_W / depth) * 0.5, VIEW_H + 40);
    ctx.lineTo(vpX + i * 26, horizon * VIEW_H);
    ctx.stroke();
  }
  // Horizontal lines, spaced by perspective.
  for (let i = 1; i < lines; i++) {
    const p = i / lines;
    const y = horizon * VIEW_H + Math.pow(p, 2.4) * (VIEW_H - horizon * VIEW_H);
    ctx.globalAlpha = 0.35 + p * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
  }
  ctx.restore();
}

function laneLight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  hue: number,
  intensity = 1,
) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, `hsla(${hue},70%,60%,${0.35 * intensity})`);
  g.addColorStop(1, `hsla(${hue},70%,40%,0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

// ---------------------------------------------------------------------------
// CAM 1 — PINPALS BANDSTAND
// ---------------------------------------------------------------------------
function drawBandstand(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  roomShell(ctx, { ceil: "#07080a", wall: "#131318", back: "#0a0a0e", floor: "#100d0c", horizon: 0.62 });

  // Curtain
  const cg = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.66);
  cg.addColorStop(0, "#2b0f18");
  cg.addColorStop(1, "#160810");
  ctx.fillStyle = cg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H * 0.66);
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 34; i++) {
    const x = (i / 34) * VIEW_W;
    ctx.fillStyle = i % 2 ? "rgba(0,0,0,0.5)" : "rgba(120,40,60,0.18)";
    ctx.fillRect(x, 0, VIEW_W / 68, VIEW_H * 0.66);
  }
  ctx.restore();

  // Stage platform
  ctx.fillStyle = "#1a1210";
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H * 0.66);
  ctx.lineTo(VIEW_W, VIEW_H * 0.66);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();
  perspectiveFloor(ctx, 0.66, "rgba(120,90,60,0.16)", 7, 16);

  // Footlights
  for (let i = 0; i < 7; i++) {
    const x = 90 + i * 180;
    drawGlow(ctx, x, VIEW_H * 0.665, 70, "rgba(255,190,90,0.5)", 0.8);
  }

  // Microphone stands, empty.
  for (const mx of [VIEW_W * 0.34, VIEW_W * 0.66]) {
    ctx.strokeStyle = "#2a2a2e";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(mx, VIEW_H * 0.66);
    ctx.lineTo(mx, VIEW_H * 0.3);
    ctx.stroke();
    ctx.fillStyle = "#3a3a40";
    ctx.beginPath();
    ctx.ellipse(mx, VIEW_H * 0.29, 9, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Three pedestals where the band should be. Two are empty.
  for (let i = 0; i < 3; i++) {
    const px = VIEW_W * (0.22 + i * 0.28);
    ctx.fillStyle = "#241a16";
    roundRect(ctx, px - 62, VIEW_H * 0.62, 124, 44, 5);
    ctx.fill();
    ctx.strokeStyle = "rgba(160,130,80,0.25)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Mister Spare on his pedestal.
  const spare = snap.animatronics.find((a) => a.id === "spare");
  if (spare && spare.stage === 1) {
    drawAnimatronic(ctx, "spare", VIEW_W * 0.5, VIEW_H * 0.63, VIEW_H * 0.5, {
      t: t(),
      light: 0.85,
      eyes: 0.75,
      seed: 1,
    });
  }

  // Big sign above
  ctx.save();
  ctx.translate(VIEW_W / 2, 92);
  ctx.fillStyle = "rgba(10,6,4,0.75)";
  roundRect(ctx, -230, -46, 460, 92, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(200,160,70,0.5)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "rgba(230,190,90,0.75)";
  ctx.font = '700 46px Georgia, serif';
  ctx.textAlign = "center";
  ctx.fillText("PINPALS", 0, 10);
  ctx.font = '600 15px "Courier New", monospace';
  ctx.fillStyle = "rgba(180,160,120,0.5)";
  ctx.fillText("LIVE • NIGHTLY • 12 - 6", 0, 34);
  ctx.restore();

  // Bulbs around the sign that are mostly dead.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const x = VIEW_W / 2 + Math.cos(a) * 250;
    const y = 92 + Math.sin(a) * 62;
    const on = seed(i + 3) > 0.55 && Math.sin(t() * 3 + i) > -0.6;
    ctx.fillStyle = on ? "rgba(255,200,90,0.85)" : "rgba(50,44,36,0.8)";
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    if (on) drawGlow(ctx, x, y, 16, "rgba(255,200,90,0.5)", 0.6);
  }
}

// ---------------------------------------------------------------------------
// CAM 2 — LANES 1-4
// ---------------------------------------------------------------------------
function drawLanes(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  roomShell(ctx, { ceil: "#05060a", wall: "#0e1016", back: "#080a0e", floor: "#0d0b09", horizon: 0.4 });

  // Ceiling beams
  ctx.fillStyle = "#0a0b0f";
  for (let i = 0; i < 5; i++) {
    const w = 60 - i * 8;
    ctx.fillRect(VIEW_W / 2 - w * 4, 10 + i * 8, w * 8, 10);
  }

  // Four lanes receding to a vanishing point.
  const vpX = VIEW_W / 2;
  const vpY = VIEW_H * 0.4;
  for (let i = 0; i < 4; i++) {
    const nearL = -0.1 + i * 0.32;
    const nearR = nearL + 0.28;
    const farL = 0.34 + i * 0.075;
    const farR = farL + 0.062;
    const hue = [190, 300, 40, 140][i];
    const lit = i === 1 ? 1 : i === 3 ? 0.7 : 0.25;
    // Lane bed
    ctx.beginPath();
    ctx.moveTo(VIEW_W * nearL, VIEW_H + 20);
    ctx.lineTo(VIEW_W * nearR, VIEW_H + 20);
    ctx.lineTo(VIEW_W * farR, vpY);
    ctx.lineTo(VIEW_W * farL, vpY);
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, VIEW_H, 0, vpY);
    lg.addColorStop(0, `hsla(${hue},40%,${8 + lit * 10}%,1)`);
    lg.addColorStop(1, "rgba(6,8,10,1)");
    ctx.fillStyle = lg;
    ctx.fill();

    // Neon edge strips
    ctx.strokeStyle = `hsla(${hue},80%,60%,${0.12 + lit * 0.55})`;
    ctx.lineWidth = 2 + lit * 2;
    ctx.beginPath();
    ctx.moveTo(VIEW_W * nearL, VIEW_H + 20);
    ctx.lineTo(VIEW_W * farL, vpY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(VIEW_W * nearR, VIEW_H + 20);
    ctx.lineTo(VIEW_W * farR, vpY);
    ctx.stroke();

    // Arrows and dots on the lane
    if (lit > 0.5) {
      ctx.save();
      ctx.globalAlpha = 0.25 * lit;
      ctx.strokeStyle = `hsla(${hue},90%,70%,1)`;
      for (let k = 1; k < 6; k++) {
        const p = k / 6;
        const y = VIEW_H + 20 - p * (VIEW_H + 20 - vpY);
        const xl = VIEW_W * nearL + (VIEW_W * farL - VIEW_W * nearL) * p;
        const xr = VIEW_W * nearR + (VIEW_W * farR - VIEW_W * nearR) * p;
        ctx.beginPath();
        ctx.moveTo(xl, y);
        ctx.lineTo(xr, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Pin deck glow at the far end
    drawGlow(ctx, vpX + (farL + farR - 1) * 220, vpY + 6, 46 * lit + 8, `hsla(${hue},80%,60%,0.5)`, lit);
  }

  // Lane numbers
  ctx.save();
  ctx.font = '700 30px Georgia, serif';
  ctx.textAlign = "center";
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = `hsla(${[190, 300, 40, 140][i]},70%,60%,0.28)`;
    ctx.fillText(String(i + 1), VIEW_W * (0.06 + i * 0.32), VIEW_H * 0.86);
  }
  ctx.restore();

  // Pins on the far deck of lane 2
  ctx.save();
  ctx.globalAlpha = 0.8;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c <= r; c++) {
      const px = VIEW_W * 0.482 + (c - r / 2) * 7;
      const py = vpY - 4 + r * 4;
      ctx.fillStyle = "rgba(210,200,178,0.7)";
      pinPath(ctx, px, py - 12, 13, 5);
      ctx.fill();
    }
  }
  ctx.restore();

  // Ball return hood, foreground left
  ctx.fillStyle = "#141214";
  ctx.beginPath();
  ctx.moveTo(-20, VIEW_H);
  ctx.lineTo(200, VIEW_H);
  ctx.lineTo(150, VIEW_H * 0.72);
  ctx.lineTo(-20, VIEW_H * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(140,120,90,0.2)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Mister Spare, if he's here.
  const spare = snap.animatronics.find((a) => a.id === "spare");
  if (spare && spare.stage === 2) {
    drawAnimatronic(ctx, "spare", VIEW_W * 0.63, VIEW_H * 0.86, VIEW_H * 0.42, {
      t: t(),
      light: 0.55,
      eyes: 0.9,
      seed: 1,
    });
  }

  // Hanging lane monitor
  ctx.save();
  ctx.translate(VIEW_W * 0.82, 120);
  ctx.fillStyle = "#15171a";
  roundRect(ctx, -90, -40, 180, 100, 6);
  ctx.fill();
  ctx.fillStyle = "rgba(60,255,180,0.12)";
  roundRect(ctx, -82, -32, 164, 84, 3);
  ctx.fill();
  ctx.fillStyle = "rgba(60,255,180,0.5)";
  ctx.font = '700 22px "Courier New", monospace';
  ctx.textAlign = "center";
  const score = Math.floor(Math.sin(t() * 0.4) * 100 + 130);
  ctx.fillText(String(score), 0, 8);
  ctx.font = '600 11px "Courier New", monospace';
  ctx.fillText("FRAME 9", 0, 30);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// CAM 3 — WEST HALL
// ---------------------------------------------------------------------------
function drawWestHall(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  drawHall(ctx, snap, -1);
}

// ---------------------------------------------------------------------------
// CAM 7 — EAST HALL
// ---------------------------------------------------------------------------
function drawEastHall(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  drawHall(ctx, snap, 1);
}

function drawHall(ctx: CanvasRenderingContext2D, snap: GameSnapshot, dir: -1 | 1) {
  roomShell(ctx, { ceil: "#04050a", wall: "#101018", back: "#05060a", floor: "#0a0908", horizon: 0.46 });

  const vpX = VIEW_W * (0.5 + dir * 0.13);
  const vpY = VIEW_H * 0.46;

  // Corridor walls converging.
  ctx.fillStyle = "#141420";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(VIEW_W, 0);
  ctx.lineTo(vpX + 90, vpY);
  ctx.lineTo(vpX - 90, vpY);
  ctx.closePath();
  ctx.fill();

  // Wall panels in perspective
  ctx.save();
  ctx.strokeStyle = "rgba(80,80,110,0.14)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const p = Math.pow(i / 9, 1.6);
    const yTop = p * vpY;
    const yBot = vpY + (1 - p) * 0;
    const left = p * (vpX - 90) + (1 - p) * 0;
    const right = VIEW_W - (1 - p) * 0 - p * (VIEW_W - vpX - 90);
    ctx.beginPath();
    ctx.moveTo(0, yTop);
    ctx.lineTo(VIEW_W, yTop);
    ctx.stroke();
  }
  ctx.restore();

  // Floor
  ctx.fillStyle = "#0b0a0a";
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(vpX + 90, vpY);
  ctx.lineTo(vpX - 90, vpY);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.strokeStyle = "rgba(90,80,70,0.13)";
  ctx.lineWidth = 2;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(vpX + i * (VIEW_W / 8) * 0.5, VIEW_H + 20);
    ctx.lineTo(vpX + i * 12, vpY);
    ctx.stroke();
  }
  ctx.restore();

  // Ceiling light strips, some dead.
  for (let i = 0; i < 4; i++) {
    const p = 1 - i / 4.6;
    const y = 24 + i * 46;
    const w = 90 + p * 220;
    const on = i !== 2 && Math.sin(t() * 2.5 + i * 2) > -0.75;
    if (on) {
      drawGlow(ctx, vpX, y + 10, w * 0.8, "rgba(200,215,255,0.16)", 0.7);
      ctx.fillStyle = "rgba(215,225,255,0.32)";
    } else {
      ctx.fillStyle = "rgba(40,44,56,0.5)";
    }
    roundRect(ctx, vpX - w / 2, y, w, 9, 4);
    ctx.fill();
  }

  // A door at the far end — the office door.
  ctx.fillStyle = "#020203";
  ctx.fillRect(vpX - 46, vpY - 96, 92, 96);
  drawGlow(ctx, vpX, vpY - 40, 70, "rgba(255,180,90,0.14)", 0.6);

  // Locker bank along the wall.
  const lockerX = dir < 0 ? VIEW_W * 0.06 : VIEW_W * 0.66;
  for (let i = 0; i < 4; i++) {
    const lx = lockerX + i * 62;
    ctx.fillStyle = i % 2 ? "#15181c" : "#191d22";
    ctx.fillRect(lx, VIEW_H * 0.28, 58, VIEW_H * 0.42);
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 2;
    ctx.strokeRect(lx, VIEW_H * 0.28, 58, VIEW_H * 0.42);
    // Vent slits
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    for (let k = 0; k < 4; k++) ctx.fillRect(lx + 10, VIEW_H * 0.32 + k * 8, 38, 3);
    // One locker hangs open.
    if (i === 2 && dir > 0) {
      ctx.fillStyle = "#050505";
      ctx.fillRect(lx + 4, VIEW_H * 0.29, 50, VIEW_H * 0.4);
      ctx.fillStyle = "#0d0f12";
      ctx.beginPath();
      ctx.moveTo(lx + 54, VIEW_H * 0.29);
      ctx.lineTo(lx + 96, VIEW_H * 0.31);
      ctx.lineTo(lx + 96, VIEW_H * 0.68);
      ctx.lineTo(lx + 54, VIEW_H * 0.69);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Children's drawings taped along the wall.
  for (let i = 0; i < 3; i++) {
    const dx = dir < 0 ? VIEW_W * 0.72 + i * 70 : VIEW_W * 0.18 - i * 70;
    const dy = VIEW_H * 0.24 + i * 12;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate((seed(i) - 0.5) * 0.24);
    ctx.fillStyle = "rgba(190,182,160,0.32)";
    ctx.fillRect(-22, -28, 44, 56);
    ctx.strokeStyle = "rgba(120,50,40,0.4)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -12, 8, 0, Math.PI * 2);
    ctx.moveTo(0, -4);
    ctx.lineTo(0, 14);
    ctx.moveTo(-9, 4);
    ctx.lineTo(9, 4);
    ctx.stroke();
    ctx.restore();
  }

  // The animatronic standing in the hall.
  const who = snap.animatronics.find((a) => (dir < 0 ? a.stage === 3 : a.stage === 7));
  if (who) {
    const id = who.id;
    drawAnimatronic(ctx, id, vpX + dir * 26, vpY + 96, VIEW_H * 0.52, {
      t: t(),
      light: 0.5,
      eyes: 0.95,
      seed: dir < 0 ? 1 : 2,
    });
    drawGlow(ctx, vpX + dir * 26, vpY + 40, 90, "rgba(255,60,40,0.14)", 0.5);
  }

  // Ceiling pipe running the length of the hall.
  ctx.strokeStyle = "rgba(70,70,80,0.35)";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(vpX, vpY - 110);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(VIEW_W, 30);
  ctx.lineTo(vpX, vpY - 104);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// CAM 4 — BALL RETURN
// ---------------------------------------------------------------------------
function drawBallReturn(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  roomShell(ctx, { ceil: "#050507", wall: "#101014", back: "#07070a", floor: "#0c0a09", horizon: 0.5 });

  // Close-up of the return rack: a wall of rails and balls.
  ctx.fillStyle = "#141210";
  ctx.fillRect(0, VIEW_H * 0.2, VIEW_W, VIEW_H * 0.5);

  // Rails
  for (let row = 0; row < 3; row++) {
    const y = VIEW_H * 0.26 + row * 108;
    ctx.strokeStyle = "rgba(120,110,90,0.28)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
    // Balls resting on the rail
    for (let i = 0; i < 9; i++) {
      const bx = 60 + i * 142 + (seed(row * 9 + i) - 0.5) * 20;
      const by = y - 30;
      const hue = [250, 200, 20, 340, 160][(row * 9 + i) % 5];
      const bg = ctx.createRadialGradient(bx - 10, by - 12, 3, bx, by, 34);
      bg.addColorStop(0, `hsla(${hue},45%,42%,1)`);
      bg.addColorStop(0.5, `hsla(${hue},55%,20%,1)`);
      bg.addColorStop(1, "#050508");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, 33, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.09)";
      ctx.beginPath();
      ctx.ellipse(bx - 10, by - 12, 10, 6, -0.6, 0, Math.PI * 2);
      ctx.fill();
      // Finger holes
      ctx.fillStyle = "#030305";
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(bx + 4 + k * 8, by - 4, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // The sub-floor grate at the bottom. Something is behind it.
  ctx.fillStyle = "#080807";
  ctx.fillRect(0, VIEW_H * 0.72, VIEW_W, VIEW_H * 0.28);
  ctx.save();
  ctx.strokeStyle = "rgba(90,86,76,0.4)";
  ctx.lineWidth = 5;
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 52, VIEW_H * 0.74);
    ctx.lineTo(i * 52 - 40, VIEW_H);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H * 0.75 + i * 30);
    ctx.lineTo(VIEW_W, VIEW_H * 0.75 + i * 30);
    ctx.stroke();
  }
  ctx.restore();

  // Something pale behind the grate.
  const gutter = snap.animatronics.find((a) => a.id === "gutter");
  const gutterHere = gutter && gutter.stage === 4;
  if (gutterHere) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    drawGlow(ctx, VIEW_W * 0.55, VIEW_H * 0.86, 130, "rgba(255,170,40,0.5)", 1);
    ctx.restore();
    drawAnimatronic(ctx, "gutter", VIEW_W * 0.55, VIEW_H * 0.99, VIEW_H * 0.36, {
      t: t(),
      light: 0.35,
      eyes: 1,
      seed: 3,
    });
  } else {
    // Just a shape that could be anything.
    ctx.fillStyle = "rgba(180,175,160,0.09)";
    ctx.beginPath();
    ctx.ellipse(VIEW_W * 0.32, VIEW_H * 0.9, 90, 40, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Graffiti scratched into the return hood
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = "#0a0605";
  ctx.font = '700 22px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.fillText("HE IS IN THE GUTTER", VIEW_W * 0.5, VIEW_H * 0.7);
  ctx.restore();

  // A single pin standing upright on top of the rack, where no pin should be.
  ctx.fillStyle = "rgba(225,215,190,0.7)";
  pinPath(ctx, VIEW_W * 0.86, VIEW_H * 0.16, 76, 28);
  ctx.fill();
  ctx.fillStyle = "rgba(150,26,26,0.8)";
  ctx.fillRect(VIEW_W * 0.86 - 13, VIEW_H * 0.16 + 22, 26, 5);
}

// ---------------------------------------------------------------------------
// CAM 5 — PARTY ROOM
// ---------------------------------------------------------------------------
function drawPartyRoom(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  roomShell(ctx, { ceil: "#08060a", wall: "#151018", back: "#0b080d", floor: "#0e0b0b", horizon: 0.58 });

  // Party table, long, with party hats and a half-eaten cake.
  ctx.fillStyle = "#1d1414";
  ctx.beginPath();
  ctx.moveTo(VIEW_W * 0.1, VIEW_H * 0.66);
  ctx.lineTo(VIEW_W * 0.9, VIEW_H * 0.66);
  ctx.lineTo(VIEW_W, VIEW_H * 0.9);
  ctx.lineTo(0, VIEW_H * 0.9);
  ctx.closePath();
  ctx.fill();
  // Tablecloth checker
  ctx.save();
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 ? "#d04a52" : "#f0e6d0";
    ctx.beginPath();
    const x0 = (i / 14) * VIEW_W;
    ctx.moveTo(x0, VIEW_H * 0.66);
    ctx.lineTo(x0 + VIEW_W / 14, VIEW_H * 0.66);
    ctx.lineTo(x0 + VIEW_W / 10, VIEW_H * 0.9);
    ctx.lineTo(x0 - VIEW_W / 60, VIEW_H * 0.9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Party hats on the table
  for (let i = 0; i < 6; i++) {
    const hx = VIEW_W * (0.16 + i * 0.14);
    const hy = VIEW_H * 0.72 + (seed(i) - 0.5) * 20;
    const hue = [45, 340, 180, 280, 20, 200][i];
    ctx.fillStyle = `hsla(${hue},55%,42%,0.75)`;
    ctx.beginPath();
    ctx.moveTo(hx - 14, hy + 20);
    ctx.lineTo(hx, hy - 22);
    ctx.lineTo(hx + 14, hy + 20);
    ctx.closePath();
    ctx.fill();
  }

  // Cake, candles long burnt out.
  ctx.save();
  ctx.translate(VIEW_W * 0.5, VIEW_H * 0.73);
  ctx.fillStyle = "#d8c9ac";
  roundRect(ctx, -58, -22, 116, 44, 8);
  ctx.fill();
  ctx.fillStyle = "#8e2b3a";
  ctx.fillRect(-58, -22, 116, 12);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = "#4a3a2a";
    ctx.fillRect(-40 + i * 20, -38, 4, 18);
  }
  // A slice missing
  ctx.fillStyle = "#0b080d";
  ctx.beginPath();
  ctx.moveTo(30, -22);
  ctx.lineTo(58, -22);
  ctx.lineTo(58, 22);
  ctx.lineTo(34, 22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Streamers hanging dead from the ceiling.
  for (let i = 0; i < 12; i++) {
    const x = (i / 12) * VIEW_W + 20;
    const len = 60 + seed(i) * 140;
    ctx.strokeStyle = `hsla(${(i * 47) % 360},40%,40%,0.35)`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 20, len * 0.6, x + 8, len);
    ctx.stroke();
  }

  // Banner
  ctx.save();
  ctx.translate(VIEW_W / 2, 70);
  ctx.fillStyle = "rgba(200,170,60,0.14)";
  roundRect(ctx, -260, -34, 520, 68, 6);
  ctx.fill();
  ctx.fillStyle = "rgba(230,200,110,0.45)";
  ctx.font = '700 34px Georgia, serif';
  ctx.textAlign = "center";
  ctx.fillText("HAPPY BIRTHDAY, TOMMY", 0, 10);
  ctx.restore();

  // Dolly Drop at the head of the table.
  const dolly = snap.animatronics.find((a) => a.id === "dolly");
  if (dolly && dolly.stage === 5) {
    drawAnimatronic(ctx, "dolly", VIEW_W * 0.5, VIEW_H * 0.64, VIEW_H * 0.6, {
      t: t(),
      light: 0.8,
      eyes: 0.85,
      seed: 2,
    });
    drawGlow(ctx, VIEW_W * 0.5, VIEW_H * 0.34, 130, "rgba(90,255,235,0.12)", 0.7);
  } else {
    // Her chair, still turned out.
    ctx.fillStyle = "#1a1414";
    roundRect(ctx, VIEW_W * 0.5 - 60, VIEW_H * 0.52, 120, 110, 8);
    ctx.fill();
  }

  // A birthday card on the table, addressed to nobody.
  ctx.save();
  ctx.translate(VIEW_W * 0.78, VIEW_H * 0.79);
  ctx.rotate(-0.12);
  ctx.fillStyle = "rgba(210,200,180,0.55)";
  ctx.fillRect(-40, -26, 80, 52);
  ctx.fillStyle = "rgba(30,20,16,0.6)";
  ctx.font = '600 10px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.fillText("TOMMY, AGE 7", 0, -8);
  ctx.fillText("DO NOT", 0, 6);
  ctx.fillText("LOOK UP", 0, 20);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// CAM 6 — ARCADE
// ---------------------------------------------------------------------------
function drawArcade(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  roomShell(ctx, { ceil: "#04040a", wall: "#0a0812", back: "#06040c", floor: "#0a0809", horizon: 0.6 });

  const colors = [190, 320, 60, 140, 260, 20];
  for (let i = 0; i < 6; i++) {
    const x = 40 + i * 210;
    const w = 170;
    const h = 380;
    const y = VIEW_H * 0.62 - h * 0.5;
    const hue = colors[i];
    const alive = i === 2 || i === 4;

    // Cabinet
    ctx.fillStyle = "#121016";
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = `hsla(${hue},70%,50%,${alive ? 0.5 : 0.16})`;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Marquee
    const mg = ctx.createLinearGradient(x, y, x + w, y + 70);
    mg.addColorStop(0, `hsla(${hue},70%,${alive ? 40 : 14}%,1)`);
    mg.addColorStop(1, `hsla(${hue + 30},70%,${alive ? 18 : 8}%,1)`);
    ctx.fillStyle = mg;
    roundRect(ctx, x + 8, y + 8, w - 16, 62, 5);
    ctx.fill();
    if (alive) drawGlow(ctx, x + w / 2, y + 40, 90, `hsla(${hue},90%,60%,0.4)`, 0.8);
    ctx.fillStyle = `hsla(${hue},90%,85%,${alive ? 0.7 : 0.2})`;
    ctx.font = '700 15px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.fillText(["PIN PALACE", "GUTTER RUN", "STRIKE 9", "TILT", "BOWL-O", "SPARE ME"][i], x + w / 2, y + 46);

    // Screen
    ctx.fillStyle = "#050508";
    roundRect(ctx, x + 18, y + 84, w - 36, 120, 4);
    ctx.fill();
    if (alive) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      // Moving pixel noise
      for (let k = 0; k < 40; k++) {
        ctx.fillStyle = `hsla(${hue + (k % 3) * 30},90%,${40 + (k % 4) * 12}%,0.9)`;
        const px = x + 22 + ((k * 37 + t() * 60) % (w - 44));
        const py = y + 88 + ((k * 53 + t() * 30) % 112);
        ctx.fillRect(px, py, 6, 5);
      }
      ctx.restore();
      // Reflection of the screen on the glass
      drawGlow(ctx, x + w / 2, y + 144, 70, `hsla(${hue},90%,60%,0.25)`, 0.7);
    }

    // Control panel
    ctx.fillStyle = "#1a1620";
    roundRect(ctx, x + 6, y + 216, w - 12, 54, 5);
    ctx.fill();
    ctx.fillStyle = i % 2 ? "#c33" : "#3c6";
    ctx.beginPath();
    ctx.arc(x + 44, y + 240, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#222";
    ctx.beginPath();
    ctx.arc(x + 100, y + 240, 7, 0, Math.PI * 2);
    ctx.fill();
    // Joystick
    ctx.strokeStyle = "#333";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 136, y + 250);
    ctx.lineTo(x + 136, y + 230);
    ctx.stroke();
    ctx.fillStyle = "#b33";
    ctx.beginPath();
    ctx.arc(x + 136, y + 228, 7, 0, Math.PI * 2);
    ctx.fill();

    // Base
    ctx.fillStyle = "#0c0a10";
    ctx.fillRect(x + 10, y + 270, w - 20, h - 278);
  }

  // Reflections on the floor
  const floorG = ctx.createLinearGradient(0, VIEW_H * 0.78, 0, VIEW_H);
  floorG.addColorStop(0, "rgba(80,60,140,0.08)");
  floorG.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = floorG;
  ctx.fillRect(0, VIEW_H * 0.78, VIEW_W, VIEW_H * 0.22);

  // Dolly standing in the arcade, facing the cabinets.
  const dolly = snap.animatronics.find((a) => a.id === "dolly");
  if (dolly && dolly.stage === 6) {
    drawAnimatronic(ctx, "dolly", VIEW_W * 0.32, VIEW_H * 0.97, VIEW_H * 0.66, {
      t: t(),
      light: 0.32,
      eyes: 0.9,
      seed: 2,
    });
  }

  // An arcade token on the floor, catching light.
  drawGlow(ctx, VIEW_W * 0.86, VIEW_H * 0.92, 18, "rgba(255,220,120,0.4)", 0.5);
}

// ---------------------------------------------------------------------------
// CAM 8 — PINSETTERS
// ---------------------------------------------------------------------------
function drawPinsetters(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  roomShell(ctx, { ceil: "#030304", wall: "#0a0a0c", back: "#040404", floor: "#080808", horizon: 0.62 });

  // The machine wall: a lattice of steel and belts.
  ctx.fillStyle = "#0b0b0d";
  ctx.fillRect(0, VIEW_H * 0.1, VIEW_W, VIEW_H * 0.62);

  // Girders
  ctx.strokeStyle = "rgba(70,70,76,0.5)";
  ctx.lineWidth = 10;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H * 0.16 + i * 96);
    ctx.lineTo(VIEW_W, VIEW_H * 0.16 + i * 96);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 180, VIEW_H * 0.1);
    ctx.lineTo(i * 180, VIEW_H * 0.72);
    ctx.stroke();
  }

  // Hanging pin racks, swaying very slightly.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const bx = 90 + col * 250 + row * 40;
      const by = VIEW_H * 0.2 + row * 120;
      const sway = Math.sin(t() * 0.6 + row + col) * 3;
      ctx.save();
      ctx.translate(bx, by + sway);
      // Chain
      ctx.strokeStyle = "rgba(60,60,64,0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -by);
      ctx.lineTo(0, 0);
      ctx.stroke();
      // Rack bar
      ctx.fillStyle = "#1a1a1e";
      ctx.fillRect(-52, 0, 104, 7);
      // Pins
      for (let p = 0; p < 4; p++) {
        ctx.fillStyle = "rgba(196,188,166,0.55)";
        pinPath(ctx, -36 + p * 24, 8, 52, 20);
        ctx.fill();
        ctx.fillStyle = "rgba(140,26,26,0.6)";
        ctx.fillRect(-36 + p * 24 - 9, 22, 18, 4);
      }
      ctx.restore();
    }
  }

  // A conveyor belt at the bottom with pins riding up out of the dark.
  ctx.fillStyle = "#0d0d0f";
  ctx.fillRect(0, VIEW_H * 0.76, VIEW_W, VIEW_H * 0.24);
  ctx.strokeStyle = "rgba(90,90,96,0.3)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H * 0.8);
  ctx.lineTo(VIEW_W, VIEW_H * 0.8);
  ctx.stroke();
  const offset = (t() * 40) % 90;
  for (let i = -1; i < 16; i++) {
    const px = i * 90 + offset;
    ctx.fillStyle = "rgba(210,200,176,0.45)";
    pinPath(ctx, px, VIEW_H * 0.8 - 62, 62, 24);
    ctx.fill();
  }

  // Warning sign
  ctx.save();
  ctx.translate(VIEW_W * 0.5, VIEW_H * 0.42);
  ctx.fillStyle = "rgba(200,170,40,0.18)";
  ctx.fillRect(-120, -40, 240, 80);
  ctx.strokeStyle = "rgba(220,190,60,0.4)";
  ctx.lineWidth = 3;
  ctx.strokeRect(-120, -40, 240, 80);
  ctx.fillStyle = "rgba(240,210,80,0.55)";
  ctx.font = '700 20px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.fillText("DO NOT RUN", 0, -6);
  ctx.fillText("AFTER MIDNIGHT", 0, 20);
  ctx.restore();

  // Gutter, if it's up here.
  const gutter = snap.animatronics.find((a) => a.id === "gutter");
  if (gutter && gutter.stage === 8) {
    drawGlow(ctx, VIEW_W * 0.5, VIEW_H * 0.78, 200, "rgba(255,170,40,0.16)", 0.7);
    drawAnimatronic(ctx, "gutter", VIEW_W * 0.5, VIEW_H * 0.98, VIEW_H * 0.42, {
      t: t(),
      light: 0.3,
      eyes: 1,
      seed: 3,
    });
  }
}

// ---------------------------------------------------------------------------
// CAM 9 — BACK ROOM (secret)
// ---------------------------------------------------------------------------
function drawBackRoom(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  roomShell(ctx, { ceil: "#020203", wall: "#060607", back: "#030304", floor: "#050505", horizon: 0.6 });

  // Shelves of spare parts, all facing you.
  for (let row = 0; row < 3; row++) {
    const y = VIEW_H * 0.2 + row * 150;
    ctx.fillStyle = "#0d0c0c";
    ctx.fillRect(0, y + 96, VIEW_W, 12);
    // Heads on the shelf, in a row, turned to face the camera.
    for (let i = 0; i < 7; i++) {
      const hx = 80 + i * 170;
      ctx.fillStyle = "rgba(60,56,50,0.85)";
      pinPath(ctx, hx, y + 10, 86, 40);
      ctx.fill();
      // Eyes
      if ((i + row) % 3 !== 0) {
        ctx.fillStyle = `rgba(255,50,30,${0.25 + Math.abs(Math.sin(t() * 0.9 + i)) * 0.4})`;
        ctx.beginPath();
        ctx.arc(hx - 8, y + 44, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(hx + 8, y + 44, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // A workbench with tools and a stencil.
  ctx.fillStyle = "#141110";
  ctx.fillRect(0, VIEW_H * 0.78, VIEW_W, VIEW_H * 0.22);
  ctx.save();
  ctx.translate(VIEW_W * 0.3, VIEW_H * 0.82);
  ctx.fillStyle = "rgba(200,190,160,0.4)";
  ctx.fillRect(-90, -46, 180, 74);
  ctx.fillStyle = "rgba(20,14,12,0.7)";
  ctx.font = '700 26px Georgia, serif';
  ctx.textAlign = "center";
  ctx.fillText("STARLITE", 0, -14);
  ctx.font = '600 14px "Courier New", monospace';
  ctx.fillText("LANES · 1974", 0, 8);
  ctx.restore();

  // A single work lamp.
  drawGlow(ctx, VIEW_W * 0.3, VIEW_H * 0.7, 220, "rgba(255,210,140,0.16)", 0.8);

  // The fourth character. Not refurbished.
  ctx.save();
  ctx.globalAlpha = 0.5 + Math.sin(t() * 1.3) * 0.12;
  ctx.translate(VIEW_W * 0.72, VIEW_H * 0.86);
  const sc = VIEW_H * 0.5;
  ctx.scale(sc, sc);
  // A tall, melted thing that was once a mascot.
  const bodyG = ctx.createLinearGradient(-0.2, -1, 0.2, 0);
  bodyG.addColorStop(0, "#241a16");
  bodyG.addColorStop(0.5, "#3a2b22");
  bodyG.addColorStop(1, "#0c0908");
  ctx.fillStyle = bodyG;
  ctx.beginPath();
  ctx.moveTo(-0.16, 0);
  ctx.quadraticCurveTo(-0.2, -0.55, -0.1, -0.86);
  ctx.lineTo(0.1, -0.86);
  ctx.quadraticCurveTo(0.2, -0.55, 0.16, 0);
  ctx.closePath();
  ctx.fill();
  // Head, slumped
  ctx.fillStyle = "#3d2d24";
  ctx.beginPath();
  ctx.ellipse(0, -0.94, 0.1, 0.12, 0.22, 0, Math.PI * 2);
  ctx.fill();
  // One eye, still on.
  ctx.fillStyle = `rgba(255,120,30,${0.6 + Math.sin(t() * 2) * 0.3})`;
  ctx.beginPath();
  ctx.arc(0.03, -0.96, 0.018, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Scratched words on the back wall
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = "rgba(180,160,130,0.35)";
  ctx.font = '700 30px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.fillText("THERE WERE FOUR", VIEW_W / 2, VIEW_H * 0.13);
  ctx.restore();

  // Heavy static on this feed
  drawNoise(ctx, 0.2, 1.4);
}

const ROOMS: Record<number, (ctx: CanvasRenderingContext2D, s: GameSnapshot) => void> = {
  1: drawBandstand,
  2: drawLanes,
  3: drawWestHall,
  4: drawBallReturn,
  5: drawPartyRoom,
  6: drawArcade,
  7: drawEastHall,
  8: drawPinsetters,
  9: drawBackRoom,
};

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------

function drawMinimap(ctx: CanvasRenderingContext2D, snap: GameSnapshot, x: number, y: number) {
  const scale = MAP_SCALE;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Panel
  ctx.fillStyle = "rgba(4,8,8,0.86)";
  roundRect(ctx, MAP_BOUNDS.x - 16, MAP_BOUNDS.y - 16, MAP_BOUNDS.w + 32, MAP_BOUNDS.h + 32, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(80,200,170,0.28)";
  ctx.lineWidth = 2;
  ctx.stroke();

  for (const cell of MAP_LAYOUT) {
    if (cell.cam === 9 && !snap.secretCamUnlocked) continue;
    const { x: rx, y: ry, w, h } = cell.rect;
    const isOffice = cell.key === "office";
    const active = cell.cam === snap.camIndex && snap.camUp;

    ctx.fillStyle = isOffice
      ? "rgba(200,60,50,0.16)"
      : active
        ? "rgba(120,255,210,0.22)"
        : "rgba(60,120,110,0.10)";
    roundRect(ctx, rx, ry, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = isOffice
      ? "rgba(220,80,60,0.55)"
      : active
        ? "rgba(140,255,210,0.8)"
        : "rgba(90,170,150,0.35)";
    ctx.lineWidth = active ? 2.6 : 1.6;
    ctx.stroke();

    if (cell.label) {
      ctx.fillStyle = active ? "rgba(160,255,220,0.95)" : "rgba(120,190,170,0.5)";
      ctx.font = '700 24px "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.fillText(cell.label, rx + w / 2, ry + h / 2 + 9);
    } else {
      ctx.fillStyle = "rgba(220,90,70,0.7)";
      ctx.font = '700 18px "Courier New", monospace';
      ctx.textAlign = "center";
      ctx.fillText("YOU", rx + w / 2, ry + h / 2 + 7);
    }
  }

  // Connection lines
  ctx.strokeStyle = "rgba(80,160,140,0.18)";
  ctx.lineWidth = 1.4;
  const link = (a: string, b: string) => {
    const A = MAP_LAYOUT.find((c) => c.key === a)!.rect;
    const B = MAP_LAYOUT.find((c) => c.key === b)!.rect;
    ctx.beginPath();
    ctx.moveTo(A.x + A.w / 2, A.y + A.h / 2);
    ctx.lineTo(B.x + B.w / 2, B.y + B.h / 2);
    ctx.stroke();
  };
  link("stage", "lanes");
  link("party", "lanes");
  link("lanes", "arcade");
  link("party", "westhall");
  link("westhall", "office");
  link("office", "easthall");
  link("arcade", "easthall");
  link("office", "return");
  link("return", "basement");
  link("westhall", "backroom");

  // Blips for animatronics you can currently see
  for (const a of snap.animatronics) {
    if (typeof a.stage !== "number") continue;
    const cell = MAP_LAYOUT.find((c) => c.cam === a.stage);
    if (!cell) continue;
    const { x: rx, y: ry, w, h } = cell.rect;
    ctx.fillStyle = a.id === "dolly" ? "rgba(120,255,240,0.9)" : a.id === "gutter" ? "rgba(255,180,40,0.9)" : "rgba(255,70,50,0.9)";
    ctx.beginPath();
    ctx.arc(rx + w - 14, ry + 14, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPowerBar(ctx: CanvasRenderingContext2D, snap: GameSnapshot, x: number, y: number) {
  const w = 300;
  const h = 18;
  const pct = snap.power / 100;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  const col = pct > 0.5 ? "#5fd07a" : pct > 0.22 ? "#e0b03a" : "#e0452e";
  ctx.fillStyle = col;
  roundRect(ctx, x + 2, y + 2, (w - 4) * pct, h - 4, 2);
  ctx.fill();
  if (pct > 0.2) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = col;
    ctx.fillRect(x + 2, y + 2, (w - 4) * pct, h - 4);
    ctx.restore();
  }
  ctx.strokeStyle = "rgba(160,220,190,0.3)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 3);
  ctx.stroke();
  // Segment ticks
  ctx.strokeStyle = "rgba(0,0,0,0.5)";
  for (let i = 1; i < 10; i++) {
    ctx.beginPath();
    ctx.moveTo(x + (w / 10) * i, y + 1);
    ctx.lineTo(x + (w / 10) * i, y + h - 1);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(170,220,200,0.75)";
  ctx.font = '600 12px "Courier New", monospace';
  ctx.textAlign = "left";
  ctx.fillText(`POWER ${Math.ceil(snap.power)}%`, x, y - 6);
  ctx.restore();
}

function drawLullabyBar(ctx: CanvasRenderingContext2D, snap: GameSnapshot, x: number, y: number) {
  const w = 300;
  const h = 18;
  const pct = snap.lullaby / 100;
  const silent = snap.silenceTimer > 0;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  roundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  const col = silent ? (Math.sin(t() * 14) > 0 ? "#e02a2a" : "#7a1414") : "#c9a24a";
  ctx.fillStyle = col;
  roundRect(ctx, x + 2, y + 2, (w - 4) * pct, h - 4, 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(220,190,120,0.3)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 3);
  ctx.stroke();
  ctx.fillStyle = "rgba(230,205,150,0.75)";
  ctx.font = '600 12px "Courier New", monospace';
  ctx.textAlign = "left";
  ctx.fillText(silent ? "LULLABY — SILENT" : "LULLABY", x, y - 6);
  ctx.restore();
}

export function drawCameraView(ctx: CanvasRenderingContext2D, snap: GameSnapshot, staticT: number, reveal: number) {
  const room = ROOMS[snap.camIndex] ?? ROOMS[1];
  ctx.save();
  room(ctx, snap);
  ctx.restore();

  // Green phosphor grade
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "rgba(150,220,190,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = "rgba(40,120,90,0.18)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();

  // Static and interference
  drawNoise(ctx, 0.1 + staticT * 0.5);
  drawScanlines(ctx, 0.2, 3);
  drawVignette(ctx, 1.1);

  // Rolling horizontal tear
  const tearY = ((performance.now() * 0.09) % (VIEW_H + 200)) - 100;
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = "#bfffe6";
  ctx.fillRect(0, tearY, VIEW_W, 6);
  ctx.restore();

  // Static wipe on switch
  if (reveal < 1) {
    ctx.fillStyle = `rgba(200,255,235,${0.75 * (1 - reveal)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawNoise(ctx, 0.9 * (1 - reveal), 2);
  }

  // HUD
  const cam = CAMERAS.find((c) => c.id === snap.camIndex);
  ctx.save();
  ctx.fillStyle = "rgba(170,255,220,0.9)";
  ctx.font = '700 30px "Courier New", monospace';
  ctx.textAlign = "left";
  ctx.fillText(cam?.code ?? "CAM 1", 42, 56);
  ctx.font = '600 16px "Courier New", monospace';
  ctx.fillStyle = "rgba(150,230,200,0.6)";
  ctx.fillText(cam?.name ?? "", 42, 82);

  // Recording dot
  const rec = Math.sin(performance.now() * 0.004) > 0;
  if (rec) {
    ctx.fillStyle = "rgba(255,60,50,0.9)";
    ctx.beginPath();
    ctx.arc(VIEW_W - 64, 48, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(170,240,210,0.55)";
  ctx.font = '600 14px "Courier New", monospace';
  ctx.textAlign = "right";
  ctx.fillText("REC", VIEW_W - 82, 53);

  // Timecode
  const total = Math.floor(snap.time);
  const mm = String(Math.floor(total / 60) % 60).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  ctx.fillText(`00:${mm}:${ss}:${String(Math.floor((performance.now() / 10) % 24)).padStart(2, "0")}`, VIEW_W - 42, 82);
  ctx.restore();

  // Camera map
  drawMinimap(ctx, snap, MAP_ORIGIN.x, MAP_ORIGIN.y);

  // Bottom status strip
  ctx.fillStyle = "rgba(3,10,8,0.85)";
  ctx.fillRect(0, VIEW_H - 62, VIEW_W, 62);
  drawPowerBar(ctx, snap, 40, VIEW_H - 42);
  drawLullabyBar(ctx, snap, 40 + 330, VIEW_H - 42);

  // Hint
  ctx.fillStyle = "rgba(150,230,200,0.4)";
  ctx.font = '600 13px "Courier New", monospace';
  ctx.textAlign = "right";
  ctx.fillText("SPACE / CLICK ▾ TO CLOSE", VIEW_W - 42, VIEW_H - 20);
  ctx.restore();
}

/** Screen-space camera button that drops the feed. */
