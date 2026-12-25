import { DESK_Y, DOOR_W, OFFICE_CLICK, PANEL_H, PANEL_W, PANEL_Y, VIEW_H, VIEW_W } from "../config";
import type { GameSnapshot } from "../types";
import { drawAnimatronic } from "./animatronics";
import { drawGlow, drawNoise, drawScanlines, drawVignette, roundRect } from "./fx";

const W = VIEW_W;
const H = VIEW_H;

const DOOR_TOP = 72;
const DOOR_H = 476;
const DOOR_BOTTOM = DOOR_TOP + DOOR_H;

/** Horizontal parallax offset for the current look position. */
export function officePan(lookX: number) {
  return (lookX - 0.5) * 46;
}

// ---------------------------------------------------------------------- wall

function drawWall(ctx: CanvasRenderingContext2D) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#100e0d");
  g.addColorStop(0.16, "#2b251e");
  g.addColorStop(0.6, "#352e24");
  g.addColorStop(0.78, "#2a241c");
  g.addColorStop(1, "#14100d");
  ctx.fillStyle = g;
  ctx.fillRect(-60, 0, W + 120, H);

  // Painted dado rail and lower panel band.
  ctx.fillStyle = "#1c2a2c";
  ctx.fillRect(-60, H * 0.665, W + 120, H * 0.36);
  ctx.fillStyle = "#243d3f";
  ctx.fillRect(-60, H * 0.665, W + 120, 9);
  ctx.fillStyle = "rgba(140,38,32,0.45)";
  ctx.fillRect(-60, H * 0.65, W + 120, 4);

  // Vertical panelling.
  for (let i = -1; i < 26; i++) {
    const x = (i / 24) * (W + 120) - 60;
    ctx.fillStyle = i % 2 ? "rgba(0,0,0,0.09)" : "rgba(255,240,210,0.022)";
    ctx.fillRect(x, 0, (W + 120) / 48, H * 0.665);
  }

  // Water damage bleeding down from the ceiling.
  ctx.save();
  ctx.globalAlpha = 0.14;
  for (let i = 0; i < 14; i++) {
    const x = ((i * 617) % (W + 80)) - 40;
    const h = 70 + ((i * 131) % 150);
    const grad = ctx.createLinearGradient(x, 0, x, h);
    grad.addColorStop(0, "rgba(58,42,24,0.95)");
    grad.addColorStop(1, "rgba(58,42,24,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 26, 0);
    ctx.quadraticCurveTo(x, h, x + 26, 0);
    ctx.fill();
  }
  ctx.restore();

  // Ceiling slab.
  ctx.fillStyle = "#0a0807";
  ctx.fillRect(-60, 0, W + 120, 58);
  ctx.fillStyle = "#1b1916";
  ctx.fillRect(-60, 56, W + 120, 7);
}

function drawPoster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((kind % 2 ? 1 : -1) * 0.013);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#3a3226");
  g.addColorStop(1, "#221c15");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, w, h);
  // Tape corners
  ctx.fillStyle = "rgba(200,190,160,0.16)";
  ctx.fillRect(-6, -5, 22, 9);
  ctx.fillRect(w - 16, -5, 22, 9);

  if (kind === 0) {
    ctx.fillStyle = "rgba(210,168,64,0.55)";
    ctx.font = `700 ${Math.round(w * 0.17)}px "Courier New", monospace`;
    ctx.textAlign = "center";
    ctx.fillText("PINPALS", w / 2, h * 0.22);
    ctx.font = `400 ${Math.round(w * 0.072)}px "Courier New", monospace`;
    ctx.fillStyle = "rgba(190,172,140,0.42)";
    ctx.fillText("LIVE AT THE", w / 2, h * 0.31);
    ctx.fillText("BANDSTAND", w / 2, h * 0.38);
    for (let i = 0; i < 3; i++) {
      const px = w * (0.26 + i * 0.24);
      ctx.fillStyle = ["rgba(214,200,170,0.5)", "rgba(60,180,170,0.45)", "rgba(180,60,70,0.45)"][i];
      ctx.beginPath();
      ctx.ellipse(px, h * 0.62, w * 0.058, h * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px - w * 0.072, h * 0.9);
      ctx.quadraticCurveTo(px, h * 0.56, px + w * 0.072, h * 0.9);
      ctx.fill();
    }
  } else if (kind === 1) {
    ctx.fillStyle = "rgba(190,160,96,0.5)";
    ctx.font = `700 ${Math.round(w * 0.14)}px "Courier New", monospace`;
    ctx.textAlign = "center";
    ctx.fillText("NOTICE", w / 2, h * 0.24);
    ctx.fillStyle = "rgba(160,148,124,0.3)";
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(w * 0.12, h * (0.36 + i * 0.08), w * (0.5 + ((i * 7) % 3) * 0.1), 3);
    }
  } else {
    // A child's drawing. Four friends. One scratched out.
    ctx.fillStyle = "rgba(220,214,196,0.44)";
    ctx.fillRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
    const cols = ["#c0442e", "#2e7d8a", "#b8942e", "#2b2b2b"];
    for (let i = 0; i < 4; i++) {
      const px = w * (0.2 + i * 0.2);
      const py = h * 0.46;
      ctx.strokeStyle = cols[i];
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px, py - h * 0.12, w * 0.05, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px, py - h * 0.06);
      ctx.lineTo(px, py + h * 0.12);
      ctx.moveTo(px - w * 0.055, py + h * 0.01);
      ctx.lineTo(px + w * 0.055, py + h * 0.01);
      ctx.stroke();
      if (i === 3) {
        ctx.strokeStyle = "rgba(18,8,8,0.92)";
        ctx.lineWidth = 3;
        for (let k = 0; k < 7; k++) {
          ctx.beginPath();
          ctx.moveTo(px - w * 0.085 + k * 3.5, py - h * 0.17);
          ctx.lineTo(px + w * 0.085 - k * 3.5, py + h * 0.15);
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = "rgba(60,40,30,0.55)";
    ctx.font = `600 ${Math.round(w * 0.085)}px "Comic Sans MS", cursive`;
    ctx.textAlign = "center";
    ctx.fillText("my frends", w / 2, h * 0.82);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ doorway

function drawDoorway(
  ctx: CanvasRenderingContext2D,
  side: "left" | "right",
  snap: GameSnapshot,
  occupant: { id: "spare" | "dolly" | "gutter" } | null,
) {
  const isLeft = side === "left";
  const x = isLeft ? 0 : W - DOOR_W;

  // Recess frame.
  ctx.fillStyle = "#100e0d";
  ctx.fillRect(x - 12, DOOR_TOP - 14, DOOR_W + 24, DOOR_H + 28);

  // Corridor beyond the frame.
  const hallG = ctx.createLinearGradient(x, 0, x + DOOR_W, 0);
  hallG.addColorStop(0, "#050505");
  hallG.addColorStop(0.5, "#0a0908");
  hallG.addColorStop(1, "#050505");
  ctx.fillStyle = hallG;
  ctx.fillRect(x, DOOR_TOP, DOOR_W, DOOR_H);

  const lightOn = isLeft ? snap.leftLight : snap.rightLight;
  const flicker = snap.lightsFlicker > 0 ? 0.45 + Math.random() * 0.55 : 1;
  const dead = snap.powerOut;

  if (lightOn && !dead) {
    const cx = x + DOOR_W / 2;
    const lg = ctx.createRadialGradient(cx, DOOR_TOP + 90, 8, cx, DOOR_TOP + 200, DOOR_W * 1.35);
    lg.addColorStop(0, `rgba(255,226,172,${0.6 * flicker})`);
    lg.addColorStop(0.35, `rgba(148,118,78,${0.26 * flicker})`);
    lg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = lg;
    ctx.fillRect(x, DOOR_TOP, DOOR_W, DOOR_H);

    // Floor receding into the corridor.
    ctx.fillStyle = `rgba(58,48,36,${0.72 * flicker})`;
    ctx.beginPath();
    ctx.moveTo(x, DOOR_BOTTOM);
    ctx.lineTo(x + DOOR_W, DOOR_BOTTOM);
    ctx.lineTo(x + DOOR_W * 0.78, DOOR_TOP + DOOR_H * 0.6);
    ctx.lineTo(x + DOOR_W * 0.22, DOOR_TOP + DOOR_H * 0.6);
    ctx.closePath();
    ctx.fill();

    // Perspective seams on the floor.
    ctx.strokeStyle = `rgba(0,0,0,${0.34 * flicker})`;
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      const px = x + (DOOR_W * i) / 4;
      ctx.beginPath();
      ctx.moveTo(px, DOOR_BOTTOM);
      ctx.lineTo(x + DOOR_W / 2 + (px - x - DOOR_W / 2) * 0.22, DOOR_TOP + DOOR_H * 0.6);
      ctx.stroke();
    }

    // Bare bulb on a flex.
    const bx = cx;
    const by = DOOR_TOP + 74;
    drawGlow(ctx, bx, by, 62 * flicker, "rgba(255,220,160,0.62)", 0.75 * flicker);
    ctx.strokeStyle = "rgba(30,26,20,0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, DOOR_TOP);
    ctx.lineTo(bx, by - 6);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,244,214,${flicker})`;
    ctx.beginPath();
    ctx.ellipse(bx, by, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Scrawled warning on the corridor wall.
    ctx.save();
    ctx.globalAlpha = 0.4 * flicker;
    ctx.fillStyle = "#0a0705";
    ctx.font = '700 13px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.translate(cx, DOOR_TOP + DOOR_H * 0.42);
    ctx.rotate(-0.05);
    ctx.fillText(isLeft ? "HE COUNTS" : "DO NOT SING", 0, 0);
    ctx.restore();
  }

  // The thing standing in the hall, only visible under the light.
  if (occupant && lightOn && !dead) {
    const cx = x + DOOR_W / 2;
    const scale = DOOR_H * (occupant.id === "dolly" ? 0.6 : 0.56);
    drawAnimatronic(ctx, occupant.id, cx, DOOR_BOTTOM - 6, scale, {
      t: performance.now() / 1000,
      light: 0.88 * flicker,
      eyes: 1,
      seed: isLeft ? 1 : 2,
    });
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(cx, DOOR_BOTTOM - 4, DOOR_W * 0.28, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Shutter, when the door is shut.
  const closed = isLeft ? snap.leftDoor : snap.rightDoor;
  if (closed) {
    const dg = ctx.createLinearGradient(x, 0, x + DOOR_W, 0);
    dg.addColorStop(0, "#3f4044");
    dg.addColorStop(0.22, "#6b6b70");
    dg.addColorStop(0.55, "#55555a");
    dg.addColorStop(1, "#343438");
    ctx.fillStyle = dg;
    ctx.fillRect(x, DOOR_TOP, DOOR_W, DOOR_H);

    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const px = x + (DOOR_W * i) / 12;
      ctx.beginPath();
      ctx.moveTo(px, DOOR_TOP);
      ctx.lineTo(px, DOOR_BOTTOM);
      ctx.stroke();
    }
    // Rivet rows.
    ctx.fillStyle = "rgba(190,190,200,0.28)";
    for (let r = 0; r < 7; r++) {
      for (const rx of [x + 13, x + DOOR_W - 13]) {
        ctx.beginPath();
        ctx.arc(rx, DOOR_TOP + 34 + r * (DOOR_H / 7), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Placard.
    ctx.fillStyle = "rgba(196,158,44,0.42)";
    ctx.fillRect(x + DOOR_W * 0.18, DOOR_TOP + DOOR_H * 0.42, DOOR_W * 0.64, 28);
    ctx.fillStyle = "rgba(18,12,6,0.85)";
    ctx.font = '700 12px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.fillText("KEEP SHUT", x + DOOR_W / 2, DOOR_TOP + DOOR_H * 0.42 + 19);
    // Shadow it throws into the room.
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(isLeft ? x + DOOR_W : x - 14, DOOR_TOP, 14, DOOR_H);
  }

  // Frame lip drawn last so it overlaps the shutter.
  ctx.strokeStyle = "#0a0808";
  ctx.lineWidth = 9;
  ctx.strokeRect(x - 4, DOOR_TOP - 4, DOOR_W + 8, DOOR_H + 8);
  ctx.strokeStyle = "rgba(150,130,90,0.14)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 6, DOOR_TOP + 6, DOOR_W - 12, DOOR_H - 12);
}

// ------------------------------------------------------------------- panels

function drawPanel(ctx: CanvasRenderingContext2D, side: "left" | "right", snap: GameSnapshot) {
  const isLeft = side === "left";
  const px = isLeft ? OFFICE_CLICK.leftPanel.x : OFFICE_CLICK.rightPanel.x;
  const py = PANEL_Y;

  ctx.fillStyle = "#191b1f";
  roundRect(ctx, px, py, PANEL_W, PANEL_H, 6);
  ctx.fill();
  ctx.strokeStyle = "#2c3037";
  ctx.lineWidth = 2;
  ctx.stroke();

  const button = (
    bx: number,
    by: number,
    w: number,
    h: number,
    on: boolean,
    label: string,
    color: string,
  ) => {
    if (on) drawGlow(ctx, bx + w / 2, by + h / 2, 52, color, 0.75);
    ctx.fillStyle = on ? color : "#282b31";
    roundRect(ctx, bx, by, w, h, 5);
    ctx.fill();
    ctx.strokeStyle = on ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.1)";
    ctx.lineWidth = 2;
    roundRect(ctx, bx, by, w, h, 5);
    ctx.stroke();
    // Bevel
    ctx.fillStyle = on ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.05)";
    roundRect(ctx, bx + 3, by + 3, w - 6, 6, 3);
    ctx.fill();
    ctx.fillStyle = on ? "rgba(10,10,12,0.9)" : "rgba(180,190,200,0.42)";
    ctx.font = '700 13px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.fillText(label, bx + w / 2, by + h / 2 + 5);
  };

  const doorOn = isLeft ? snap.leftDoor : snap.rightDoor;
  const lightOn = isLeft ? snap.leftLight : snap.rightLight;
  button(px + 12, py + 12, 96, 52, doorOn, "DOOR", "#c8412e");
  button(px + 12, py + 76, 96, 52, lightOn, "LIGHT", "#e0a63a");

  ctx.fillStyle = "rgba(160,170,180,0.28)";
  ctx.font = '600 10px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.fillText(isLeft ? "WEST" : "EAST", px + PANEL_W / 2, py + PANEL_H - 6);
}

// -------------------------------------------------------------------- hatch

function drawCeilingHatch(ctx: CanvasRenderingContext2D, snap: GameSnapshot, gutterThere: boolean) {
  const { x, y, w, h } = OFFICE_CLICK.hatch;

  ctx.fillStyle = "#060505";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#2a2521";
  ctx.lineWidth = 9;
  ctx.strokeRect(x, y, w, h);

  if (!snap.hatch) {
    // Ladder rungs disappearing up into the dark.
    ctx.strokeStyle = "rgba(88,82,72,0.42)";
    ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x + w / 2 - 44, y + 22 + i * 28);
      ctx.lineTo(x + w / 2 + 44, y + 22 + i * 28);
      ctx.stroke();
    }
    if (gutterThere) {
      drawGlow(ctx, x + w / 2, y + h * 0.62, 90, "rgba(255,170,40,0.55)", 0.9);
      // The eye looking down at you.
      ctx.fillStyle = "rgba(255,182,52,0.92)";
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h * 0.62, 13, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0e0903";
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h * 0.62, 4, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // A pin dangling down into the room.
      ctx.fillStyle = "rgba(222,212,188,0.8)";
      ctx.beginPath();
      ctx.moveTo(x + w * 0.72, y + h * 0.5);
      ctx.lineTo(x + w * 0.75, y + h * 1.22);
      ctx.lineTo(x + w * 0.79, y + h * 1.22);
      ctx.lineTo(x + w * 0.76, y + h * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, "#56565a");
    g.addColorStop(0.45, "#7a7a7e");
    g.addColorStop(1, "#3c3c40");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgba(0,0,0,0.42)";
    ctx.lineWidth = 2;
    for (let i = 1; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(x + (w * i) / 9, y);
      ctx.lineTo(x + (w * i) / 9, y + h);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(28,28,30,0.9)";
    for (const bx of [x + 18, x + w - 18]) {
      for (const by of [y + 18, y + h - 18]) {
        ctx.beginPath();
        ctx.arc(bx, by, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = "rgba(196,158,44,0.35)";
    ctx.font = '700 11px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.fillText("BOLTED", x + w / 2, y + h / 2 + 4);
  }
}

// --------------------------------------------------------------------- desk

function drawDesk(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  const y = DESK_Y;
  const g = ctx.createLinearGradient(0, y, 0, H);
  g.addColorStop(0, "#33241a");
  g.addColorStop(0.16, "#46301f");
  g.addColorStop(1, "#130d08");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-40, y + 18);
  ctx.lineTo(W + 40, y + 18);
  ctx.lineTo(W + 40, H);
  ctx.lineTo(-40, H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(206,166,112,0.18)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-40, y + 18);
  ctx.lineTo(W + 40, y + 18);
  ctx.stroke();

  // Wood grain.
  ctx.save();
  ctx.globalAlpha = 0.085;
  ctx.strokeStyle = "#000";
  for (let i = 0; i < 16; i++) {
    const gy = y + 30 + i * 11;
    ctx.beginPath();
    ctx.moveTo(-40, gy);
    for (let x = -40; x < W + 40; x += 40) ctx.lineTo(x, gy + Math.sin(x * 0.011 + i) * 2.6);
    ctx.stroke();
  }
  ctx.restore();

  // ---- Fan, turning.
  const fanX = 150;
  const fanY = y + 6;
  ctx.fillStyle = "#1e2228";
  ctx.fillRect(fanX - 7, fanY + 34, 14, 46);
  ctx.beginPath();
  ctx.ellipse(fanX, fanY + 82, 36, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(fanX, fanY);
  ctx.strokeStyle = "#3a4048";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.stroke();
  const spin = performance.now() * 0.0045;
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate(spin + (i * Math.PI * 2) / 3);
    ctx.fillStyle = "rgba(120,130,140,0.3)";
    ctx.beginPath();
    ctx.ellipse(0, -18, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#4a5058";
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ---- Phone, message light pulsing.
  const phX = 244;
  const phY = y + 44;
  ctx.fillStyle = "#131519";
  roundRect(ctx, phX - 32, phY - 13, 64, 27, 5);
  ctx.fill();
  ctx.fillStyle = "#090a0c";
  roundRect(ctx, phX - 36, phY - 25, 72, 15, 6);
  ctx.fill();
  if (Math.sin(performance.now() * 0.0038) > 0.25) {
    drawGlow(ctx, phX + 24, phY + 2, 16, "rgba(255,90,60,0.95)", 0.95);
    ctx.fillStyle = "#ff6a4a";
    ctx.beginPath();
    ctx.arc(phX + 24, phY + 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Papers.
  ctx.save();
  ctx.translate(330, y + 52);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i - 1.5) * 0.055);
    ctx.fillStyle = `rgba(${176 + i * 9},${168 + i * 7},${146},0.82)`;
    ctx.fillRect(-46, -13 + i * 3, 92, 23);
    ctx.restore();
  }
  ctx.restore();

  // ---- Coffee mug with a ring stain.
  const mugX = 412;
  const mugY = y + 62;
  ctx.fillStyle = "rgba(28,16,9,0.45)";
  ctx.beginPath();
  ctx.ellipse(mugX + 4, mugY + 18, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#8a8074";
  roundRect(ctx, mugX - 16, mugY - 18, 32, 34, 4);
  ctx.fill();
  ctx.fillStyle = "#221810";
  ctx.beginPath();
  ctx.ellipse(mugX, mugY - 17, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a8074";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(mugX + 19, mugY, 8, -1.15, 1.15);
  ctx.stroke();

  // ---- Monitor.
  drawMonitor(ctx, snap);

  // ---- Jukebox.
  drawJukebox(ctx, snap);

  // ---- Shift note taped to the desk edge.
  ctx.save();
  ctx.translate(1010, y + 66);
  ctx.rotate(-0.07);
  ctx.fillStyle = "rgba(198,190,166,0.78)";
  ctx.fillRect(-54, -20, 108, 40);
  ctx.fillStyle = "rgba(28,20,14,0.6)";
  ctx.font = '600 11px "Courier New", monospace';
  ctx.textAlign = "left";
  ctx.fillText("SHIFT 12-6", -46, -4);
  ctx.fillText("KEEP IT WOUND", -46, 12);
  ctx.restore();

  // ---- Welcome card, propped against the mug. Clicking it opens the first file.
  const wc = OFFICE_CLICK.welcomeCard;
  ctx.save();
  ctx.translate(wc.x + wc.w / 2, wc.y + wc.h / 2);
  ctx.rotate(-0.07);
  ctx.fillStyle = "rgba(212,204,182,0.9)";
  ctx.fillRect(-wc.w / 2, -wc.h / 2, wc.w, wc.h);
  ctx.strokeStyle = "rgba(60,44,28,0.5)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-wc.w / 2, -wc.h / 2, wc.w, wc.h);
  ctx.fillStyle = "rgba(30,22,14,0.75)";
  ctx.font = '700 9px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.fillText("WELCOME TO", 0, -16);
  ctx.font = '700 12px "Courier New", monospace';
  ctx.fillStyle = "rgba(140,30,26,0.85)";
  ctx.fillText("LULLABY", 0, -2);
  ctx.fillText("LANES", 0, 11);
  ctx.fillStyle = "rgba(30,22,14,0.55)";
  ctx.font = '600 7px "Courier New", monospace';
  ctx.fillText("the pinpals say hi", 0, 24);
  // A tiny pencil-pin doodle.
  ctx.fillStyle = "rgba(60,48,34,0.5)";
  ctx.beginPath();
  ctx.ellipse(0, 32, 3.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ---- Pin, standing on the desk, alone.
  ctx.save();
  ctx.translate(1150, y + 46);
  const pg = ctx.createLinearGradient(-14, 0, 14, 0);
  pg.addColorStop(0, "#5d564c");
  pg.addColorStop(0.4, "#cdc4ae");
  pg.addColorStop(1, "#4c463f");
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-14, -34, -7, -58);
  ctx.quadraticCurveTo(0, -68, 7, -58);
  ctx.quadraticCurveTo(14, -34, 0, 0);
  ctx.fill();
  ctx.fillStyle = "rgba(150,26,26,0.9)";
  ctx.fillRect(-10, -48, 20, 5);
  ctx.restore();
}

function drawJukebox(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  const { x, y, w, h } = OFFICE_CLICK.crank;
  const cx = x + w / 2;
  ctx.save();

  // Cabinet.
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, "#241509");
  g.addColorStop(0.5, "#4a2d18");
  g.addColorStop(1, "#1d1008");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - 72, y + h);
  ctx.lineTo(cx - 62, y + 12);
  ctx.lineTo(cx + 62, y + 12);
  ctx.lineTo(cx + 72, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(190,150,80,0.34)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // The arch glows with how much lullaby is left in the spring.
  const lvl = snap.silenceTimer > 0 ? 0 : snap.lullaby / 100;
  const pulse = 0.86 + Math.sin(performance.now() * 0.0022) * 0.14;
  if (lvl > 0.02) {
    const archG = ctx.createLinearGradient(0, y + 8, 0, y + 74);
    archG.addColorStop(0, `rgba(255,190,90,${0.1 + lvl * 0.45 * pulse})`);
    archG.addColorStop(1, `rgba(255,120,40,${0.06 + lvl * 0.2 * pulse})`);
    ctx.fillStyle = archG;
    ctx.beginPath();
    ctx.moveTo(cx - 48, y + 34);
    ctx.quadraticCurveTo(cx, y - 6, cx + 48, y + 34);
    ctx.lineTo(cx + 48, y + 74);
    ctx.lineTo(cx - 48, y + 74);
    ctx.closePath();
    ctx.fill();
    drawGlow(ctx, cx, y + 48, 86, `rgba(255,170,70,${0.46 * lvl})`, lvl * pulse);
  }

  // Speaker grille.
  ctx.fillStyle = "rgba(10,7,5,0.88)";
  for (let i = 0; i < 5; i++) ctx.fillRect(cx - 42, y + 84 + i * 7, 84, 3);

  // The crank. It turns while you wind.
  const angle = snap.cranking ? performance.now() * 0.013 : performance.now() * 0.0004;
  ctx.save();
  ctx.translate(cx + 56, y + 96);
  ctx.rotate(angle);
  ctx.strokeStyle = "#a89670";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(18, 0);
  ctx.stroke();
  ctx.fillStyle = "#c9b486";
  ctx.beginPath();
  ctx.arc(18, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#6b5b3c";
  ctx.beginPath();
  ctx.arc(cx + 56, y + 96, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Winding prompt.
  if (snap.lullaby < 55 && snap.silenceTimer === 0) {
    ctx.fillStyle = `rgba(255,180,90,${0.35 + Math.sin(performance.now() * 0.006) * 0.3})`;
    ctx.font = '600 10px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.fillText("WIND [S]", cx, y + h + 12);
  }

  ctx.restore();
}

function drawMonitor(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  const m = OFFICE_CLICK.monitor;
  ctx.save();

  // Stand.
  ctx.fillStyle = "#191b1f";
  ctx.beginPath();
  ctx.moveTo(m.x + m.w / 2 - 28, m.y + 60);
  ctx.lineTo(m.x + m.w / 2 + 28, m.y + 60);
  ctx.lineTo(m.x + m.w / 2 + 38, m.y + m.h);
  ctx.lineTo(m.x + m.w / 2 - 38, m.y + m.h);
  ctx.closePath();
  ctx.fill();

  // Bezel.
  ctx.fillStyle = "#21242a";
  roundRect(ctx, m.x, m.y - 6, m.w, 70, 7);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Screen.
  const sx = m.x + 8;
  const sy = m.y;
  const sw = m.w - 16;
  const sh = 56;
  ctx.fillStyle = "#0a1210";
  roundRect(ctx, sx, sy, sw, sh, 3);
  ctx.fill();

  ctx.save();
  roundRect(ctx, sx, sy, sw, sh, 3);
  ctx.clip();
  ctx.fillStyle = "rgba(110,255,190,0.05)";
  ctx.fillRect(sx, sy, sw, sh);
  ctx.fillStyle = "rgba(140,255,205,0.45)";
  ctx.font = '700 12px "Courier New", monospace';
  ctx.textAlign = "left";
  ctx.fillText(snap.camUp ? `CAM ${snap.camIndex}` : "STANDBY", sx + 7, sy + 16);
  const band = (performance.now() * 0.045) % sh;
  ctx.fillStyle = "rgba(160,255,210,0.07)";
  ctx.fillRect(sx, sy + band, sw, 4);
  ctx.restore();

  // Power LED.
  ctx.fillStyle = snap.powerOut ? "#3a0d0a" : "#43d17a";
  ctx.beginPath();
  ctx.arc(m.x + m.w - 12, m.y + 58, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// --------------------------------------------------------------------- main

export function drawOffice(ctx: CanvasRenderingContext2D, snap: GameSnapshot) {
  const t = performance.now() / 1000;
  const pan = officePan(snap.lookX);

  ctx.save();
  ctx.translate(-pan, 0);

  drawWall(ctx);

  // Ceiling tube.
  const flick = snap.lightsFlicker > 0 ? 0.3 + Math.random() * 0.7 : 1;
  const lit = snap.powerOut ? 0 : 1;
  drawGlow(ctx, W / 2, 62, 520, `rgba(255,226,172,${0.2 * flick * lit})`, 1);
  ctx.fillStyle = `rgba(255,242,206,${0.5 * flick * lit})`;
  roundRect(ctx, W / 2 - 96, 44, 192, 13, 4);
  ctx.fill();

  // Wall decor. The center band is the only wall not covered by a control panel.
  drawPoster(ctx, 392, 186, 110, 150, 0);
  drawPoster(ctx, 796, 190, 104, 132, 2);
  drawPoster(ctx, 706, 348, 88, 108, 1);

  // A rack of spare pins on the wall, one slot empty.
  ctx.save();
  ctx.translate(566, 196);
  ctx.fillStyle = "#1a1512";
  ctx.fillRect(-52, 66, 104, 8);
  for (let i = 0; i < 3; i++) {
    const px = -34 + i * 34;
    if (i === 2) {
      // Empty mount with a dust ring.
      ctx.strokeStyle = "rgba(200,190,170,0.1)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, 60, 12, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    const pg = ctx.createLinearGradient(px - 13, 0, px + 13, 0);
    pg.addColorStop(0, "#645d52");
    pg.addColorStop(0.4, "#cdc4ae");
    pg.addColorStop(1, "#514b44");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(px, 66);
    ctx.quadraticCurveTo(px - 12, 32, px - 7, 9);
    ctx.quadraticCurveTo(px, 0, px + 7, 9);
    ctx.quadraticCurveTo(px + 12, 32, px, 66);
    ctx.fill();
    ctx.fillStyle = "rgba(150,26,26,0.85)";
    ctx.fillRect(px - 9, 18, 18, 4);
  }
  ctx.restore();

  // Doorways and their control panels.
  const leftThing = snap.animatronics.find((a) => a.stage === "LEFT" && a.cooldown <= 0);
  const rightThing = snap.animatronics.find((a) => a.stage === "RIGHT" && a.cooldown <= 0);
  drawDoorway(ctx, "left", snap, leftThing ? { id: leftThing.id } : null);
  drawDoorway(ctx, "right", snap, rightThing ? { id: rightThing.id } : null);
  drawPanel(ctx, "left", snap);
  drawPanel(ctx, "right", snap);

  // Ceiling hatch.
  const gutter = snap.animatronics.find((a) => a.stage === "CEILING" && a.cooldown <= 0);
  drawCeilingHatch(ctx, snap, !!gutter);

  drawDesk(ctx, snap);

  // Desk shadow falloff.
  const ao = ctx.createLinearGradient(0, H * 0.72, 0, H);
  ao.addColorStop(0, "rgba(0,0,0,0)");
  ao.addColorStop(1, "rgba(0,0,0,0.62)");
  ctx.fillStyle = ao;
  ctx.fillRect(-40, H * 0.72, W + 80, H * 0.28);

  ctx.restore();

  // ------------------------------------------------------- screen lighting
  if (snap.powerOut) {
    const dark = 0.95 - Math.min(0.1, snap.powerOutTimer * 0.008);
    ctx.fillStyle = `rgba(0,0,0,${dark})`;
    ctx.fillRect(0, 0, W, H);
    if (snap.powerOutTimer > 2.2) {
      const a = Math.min(1, (snap.powerOutTimer - 2.2) * 0.7);
      const sway = Math.sin(t * 0.8) * 26;
      drawGlow(ctx, W / 2 - 86 + sway, H * 0.4, 44, `rgba(255,52,30,${a})`, a);
      drawGlow(ctx, W / 2 + 58 + sway, H * 0.42, 36, `rgba(255,52,30,${a})`, a);
    }
  } else {
    const warm = ctx.createRadialGradient(W / 2, H * 0.3, 40, W / 2, H * 0.48, W * 0.7);
    warm.addColorStop(0, `rgba(255,214,150,${0.12 * flick})`);
    warm.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, W, H);
  }

  drawVignette(ctx, 1);
  drawNoise(ctx, snap.powerOut ? 0.05 : 0.04);
  drawScanlines(ctx, 0.1);
}

// ------------------------------------------------------------------- camera tab

export function drawCameraTab(ctx: CanvasRenderingContext2D, snap: GameSnapshot, hover: boolean) {
  const r = OFFICE_CLICK.camTab;
  ctx.save();
  ctx.fillStyle = hover ? "rgba(60,180,150,0.92)" : "rgba(8,26,22,0.88)";
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,240,200,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = hover ? "#03120e" : "rgba(160,255,220,0.9)";
  ctx.font = '700 15px "Courier New", monospace';
  ctx.textAlign = "center";
  ctx.fillText("▴  CAMERAS", r.x + r.w / 2, r.y + 28);
  if (snap.lullaby < 30 && !snap.powerOut) {
    ctx.fillStyle = "rgba(255,120,80,0.8)";
    ctx.font = '600 10px "Courier New", monospace';
    ctx.fillText("LULLABY LOW", r.x + r.w / 2, r.y - 8);
  }
  ctx.restore();
}
