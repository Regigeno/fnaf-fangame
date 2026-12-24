import { clamp, drawGrain, drawKeeper, drawMur, drawBellow, drawScanlines, drawVignette, lerp, rgba } from './art';
import type { GameSnapshot } from './types';

export interface VisualState {
  leftDoor: number;
  rightDoor: number;
  vent: number;
  leftLight: number;
  rightLight: number;
  fanAngle: number;
  posterVariant: number;
}

export function createVisualState(): VisualState {
  return {
    leftDoor: 0,
    rightDoor: 0,
    vent: 0,
    leftLight: 0,
    rightLight: 0,
    fanAngle: 0,
    posterVariant: 0,
  };
}

export function updateVisuals(v: VisualState, snap: GameSnapshot, dt: number): void {
  const speed = dt * 3.4;
  v.leftDoor = approach(v.leftDoor, snap.controls.leftDoor ? 1 : 0, speed);
  v.rightDoor = approach(v.rightDoor, snap.controls.rightDoor ? 1 : 0, speed);
  v.vent = approach(v.vent, snap.controls.ventSealed ? 1 : 0, speed * 1.4);
  v.leftLight = approach(v.leftLight, snap.controls.leftLight ? 1 : 0, dt * 8);
  v.rightLight = approach(v.rightLight, snap.controls.rightLight ? 1 : 0, dt * 8);
  if (!snap.power.out) v.fanAngle += dt * 9;
}

function approach(value: number, target: number, amount: number): number {
  if (value < target) return Math.min(target, value + amount);
  return Math.max(target, value - amount);
}

const LEFT_DOOR = { x: 78, y: 132, w: 246, h: 458 };
const RIGHT_DOOR = { x: 956, y: 132, w: 246, h: 458 };
const VENT = { x: 992, y: 548, w: 184, h: 92 };

function drawDoorway(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  closed: number,
  light: number,
  t: number,
  side: 'left' | 'right',
): void {
  ctx.save();
  ctx.fillStyle = '#020407';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  if (light > 0.01) {
    const flicker = 0.82 + Math.sin(t * 31) * 0.08 + Math.random() * 0.08;
    const g = ctx.createRadialGradient(
      rect.x + rect.w / 2,
      rect.y + rect.h * 0.55,
      10,
      rect.x + rect.w / 2,
      rect.y + rect.h * 0.55,
      rect.w * 0.95,
    );
    g.addColorStop(0, rgba('#ffd9a0', 0.5 * light * flicker));
    g.addColorStop(0.55, rgba('#d69a55', 0.2 * light * flicker));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(rect.x - 40, rect.y - 20, rect.w + 80, rect.h + 60);
    ctx.fillStyle = rgba('#2a2118', light * 0.8);
    ctx.fillRect(rect.x + 18, rect.y + 30, rect.w - 36, rect.h - 30);
  }

  ctx.fillStyle = '#131a1e';
  ctx.fillRect(rect.x - 16, rect.y - 16, rect.w + 32, 18);
  ctx.fillRect(rect.x - 16, rect.y, 18, rect.h);
  ctx.fillRect(rect.x + rect.w - 2, rect.y, 18, rect.h);
  ctx.strokeStyle = '#2b353a';
  ctx.lineWidth = 3;
  ctx.strokeRect(rect.x - 16, rect.y - 16, rect.w + 32, rect.h + 16);

  if (closed > 0.001) {
    const doorH = rect.h * closed;
    const dy = rect.y + rect.h - doorH;
    const g = ctx.createLinearGradient(rect.x, dy, rect.x + rect.w, dy);
    g.addColorStop(0, '#20282d');
    g.addColorStop(0.5, '#3a454b');
    g.addColorStop(1, '#181f23');
    ctx.fillStyle = g;
    ctx.fillRect(rect.x, dy, rect.w, doorH);
    ctx.strokeStyle = '#101518';
    ctx.lineWidth = 3;
    for (let y = dy + 14; y < rect.y + rect.h; y += 20) {
      ctx.beginPath();
      ctx.moveTo(rect.x, y);
      ctx.lineTo(rect.x + rect.w, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#0c1013';
    ctx.fillRect(rect.x - 6, dy, rect.w + 12, 10);
    if (side === 'left') {
      ctx.fillStyle = rgba('#d8b36a', 0.6);
      ctx.font = '12px monospace';
      ctx.fillText('W-01', rect.x + 10, rect.y + rect.h - 14);
    } else {
      ctx.fillStyle = rgba('#d8b36a', 0.6);
      ctx.font = '12px monospace';
      ctx.fillText('E-02', rect.x + rect.w - 44, rect.y + rect.h - 14);
    }
  }
  ctx.restore();
}

export function renderOffice(
  ctx: CanvasRenderingContext2D,
  snap: GameSnapshot,
  v: VisualState,
  w: number,
  h: number,
  t: number,
  reducedFlashing: boolean,
): void {
  const sx = w / 1280;
  const sy = h / 720;
  ctx.save();
  ctx.scale(sx, sy);
  const W = 1280;
  const H = 720;

  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#0a141b');
  wall.addColorStop(0.6, '#0c1820');
  wall.addColorStop(1, '#05090d');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = rgba('#2b3a41', 0.35);
  ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 520);
    ctx.stroke();
  }
  ctx.fillStyle = '#0b1116';
  ctx.fillRect(0, 500, W, 24);
  ctx.fillStyle = '#111a20';
  ctx.fillRect(0, 524, W, H - 524);

  // Porthole window with the sea beyond.
  ctx.save();
  ctx.beginPath();
  ctx.arc(640, 156, 86, 0, Math.PI * 2);
  ctx.clip();
  const sea = ctx.createLinearGradient(0, 70, 0, 242);
  sea.addColorStop(0, '#060b14');
  sea.addColorStop(0.6, '#0a1826');
  sea.addColorStop(1, '#020407');
  ctx.fillStyle = sea;
  ctx.fillRect(554, 70, 172, 172);
  ctx.fillStyle = rgba('#9fb7c9', 0.25);
  for (let i = 0; i < 16; i++) {
    const wy = 150 + i * 6;
    ctx.fillRect(556, wy + Math.sin(t * 1.4 + i) * 2, 168, 1);
  }
  const beamX = 554 + ((t * 55) % 240) - 30;
  const beam = ctx.createLinearGradient(beamX - 20, 0, beamX + 20, 0);
  beam.addColorStop(0, 'rgba(255,236,190,0)');
  beam.addColorStop(0.5, 'rgba(255,236,190,0.24)');
  beam.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(beamX - 24, 70, 48, 172);
  ctx.restore();
  ctx.strokeStyle = '#3b3327';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(640, 156, 86, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = '#7a6440';
    ctx.beginPath();
    ctx.arc(640 + Math.cos(a) * 86, 156 + Math.sin(a) * 86, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wall poster (clickable easter egg).
  ctx.save();
  ctx.translate(738, 196);
  ctx.rotate(-0.03);
  ctx.fillStyle = '#c5b58a';
  ctx.fillRect(-70, -88, 140, 184);
  ctx.fillStyle = '#3b3223';
  ctx.fillRect(-60, -78, 120, 104);
  if (v.posterVariant === 2) {
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath();
    ctx.arc(0, -30, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8b36a';
    ctx.beginPath();
    ctx.arc(0, -30, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HE KEEPS', 0, 48);
    ctx.fillText('THE LIGHT', 0, 64);
  } else if (v.posterVariant === 1) {
    ctx.fillStyle = '#d8b36a';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EAT.', 0, -44);
    ctx.fillText('SING.', 0, -24);
    ctx.fillText('REPEAT.', 0, -4);
    ctx.fillStyle = '#2b2118';
    ctx.font = '11px monospace';
    ctx.fillText('THE CHOWDER CREW', 0, 48);
    ctx.fillText('LIVE NIGHTLY', 0, 64);
  } else {
    ctx.strokeStyle = '#7a8b80';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(-50, -60 + i * 18);
      ctx.bezierCurveTo(-20, -70 + i * 18, 20, -50 + i * 18, 50, -62 + i * 18);
      ctx.stroke();
    }
    ctx.fillStyle = '#2b2118';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TIDE CHART', 0, 46);
    ctx.font = '10px monospace';
    ctx.fillText('LOW TIDE 03:12', 0, 62);
    ctx.fillText('HIGH TIDE 09:47', 0, 76);
  }
  ctx.restore();

  drawDoorway(ctx, LEFT_DOOR, v.leftDoor, v.leftLight, t, 'left');
  drawDoorway(ctx, RIGHT_DOOR, v.rightDoor, v.rightLight, t, 'right');

  // Right vent.
  ctx.save();
  ctx.fillStyle = '#020405';
  ctx.fillRect(VENT.x, VENT.y, VENT.w, VENT.h);
  ctx.strokeStyle = '#2d383d';
  ctx.lineWidth = 4;
  ctx.strokeRect(VENT.x, VENT.y, VENT.w, VENT.h);
  ctx.strokeStyle = '#1b2327';
  ctx.lineWidth = 5;
  for (let y = VENT.y + 12; y < VENT.y + VENT.h; y += 14) {
    ctx.beginPath();
    ctx.moveTo(VENT.x + 4, y);
    ctx.lineTo(VENT.x + VENT.w - 4, y);
    ctx.stroke();
  }
  if (v.vent > 0.001) {
    ctx.fillStyle = '#2a3338';
    ctx.fillRect(VENT.x, VENT.y, VENT.w, VENT.h * v.vent);
    ctx.fillStyle = '#12181b';
    for (let y = VENT.y + 8; y < VENT.y + VENT.h * v.vent; y += 16) {
      ctx.fillRect(VENT.x, y, VENT.w, 4);
    }
  }
  ctx.restore();

  // Animatronics visible at the thresholds.
  if (snap.keeper.atDoor) {
    const visible = v.leftLight > 0.03;
    drawKeeper(ctx, 196, 566, 0.95, t, {
      light: visible ? v.leftLight : 0.05,
      glow: visible ? 1 : 0.35,
    });
  }
  if (snap.bellow.atDoor) {
    const visible = v.rightLight > 0.03;
    drawBellow(ctx, 1078, 574, 0.86, t, {
      light: visible ? v.rightLight : 0.04,
      glow: visible ? 1 : 0.25,
    });
  }
  if (snap.mur.atVent) {
    const visible = v.rightLight > 0.03;
    drawMur(ctx, 1084, 620, 0.36, t, {
      light: visible ? v.rightLight : 0.04,
      glow: visible ? 1 : 0.5,
      attack: 0.2,
    });
  }
  if (snap.keeper.step === 5 && !snap.power.out) {
    drawKeeper(ctx, 326, 610, 1.12, t, { light: 0.85, glow: 1.2, attack: 0.35 });
  }

  // Desk.
  const desk = ctx.createLinearGradient(0, 526, 0, 720);
  desk.addColorStop(0, '#1c2328');
  desk.addColorStop(1, '#080c0f');
  ctx.fillStyle = desk;
  ctx.beginPath();
  ctx.moveTo(280, 720);
  ctx.lineTo(396, 540);
  ctx.lineTo(884, 540);
  ctx.lineTo(1000, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b343a';
  ctx.fillRect(386, 530, 508, 16);

  // Papers and mug.
  ctx.save();
  ctx.translate(458, 566);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#a9a590';
  ctx.fillRect(-44, -10, 88, 60);
  ctx.fillStyle = '#3c3a30';
  for (let i = 0; i < 5; i++) ctx.fillRect(-34, 2 + i * 10, 66, 2);
  ctx.restore();
  ctx.fillStyle = '#3d3227';
  ctx.beginPath();
  ctx.ellipse(830, 576, 24, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(806, 540, 48, 36);
  ctx.strokeStyle = '#3d3227';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(856, 556, 14, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  // Fan.
  ctx.save();
  ctx.translate(640, 500);
  ctx.fillStyle = '#11171a';
  ctx.fillRect(-8, 0, 16, 46);
  ctx.beginPath();
  ctx.ellipse(0, 46, 48, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2f3a40';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -16, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.rotate(v.fanAngle);
  ctx.fillStyle = rgba('#6f828c', 0.55);
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.ellipse(0, -26, 12, 28, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#39454c';
  ctx.beginPath();
  ctx.arc(0, -16, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sweeping lighthouse beam across the room.
  const cycle = (t % 9) / 9;
  if (cycle < 0.32) {
    const p = cycle / 0.32;
    const bx = lerp(-260, 1400, p);
    const beamGrad = ctx.createLinearGradient(bx - 180, 0, bx + 180, 0);
    beamGrad.addColorStop(0, 'rgba(210,228,238,0)');
    beamGrad.addColorStop(0.5, `rgba(210,228,238,${snap.power.out ? 0.07 : 0.045})`);
    beamGrad.addColorStop(1, 'rgba(210,228,238,0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(640, 156);
    ctx.lineTo(bx - 180, 720);
    ctx.lineTo(bx + 180, 720);
    ctx.closePath();
    ctx.fill();
  }

  if (snap.power.out) {
    ctx.fillStyle = 'rgba(0,2,5,0.86)';
    ctx.fillRect(0, 0, W, H);
    const pulse = 0.4 + Math.sin(t * 1.7) * 0.2;
    if (snap.power.outTimer > 2.5) {
      ctx.save();
      ctx.shadowColor = '#ffd27a';
      ctx.shadowBlur = 22 * pulse;
      ctx.fillStyle = rgba('#ffd27a', 0.35 + pulse * 0.4);
      ctx.beginPath();
      ctx.arc(206, 300, 6, 0, Math.PI * 2);
      ctx.arc(238, 300, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawVignette(ctx, W, H, 0.72);
  drawScanlines(ctx, W, H, 0.05);
  if (!reducedFlashing) drawGrain(ctx, W, H, 0.055, t);
  ctx.restore();

  if (snap.staticBurst > 0 && !reducedFlashing) {
    ctx.save();
    ctx.globalAlpha = clamp(snap.staticBurst, 0, 1) * 0.4;
    ctx.fillStyle = '#d7eee4';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

export function officeHitTest(
  x: number,
  y: number,
  w: number,
  h: number,
): 'poster' | null {
  const px = (x / w) * 1280;
  const py = (y / h) * 720;
  if (px > 662 && px < 814 && py > 100 && py < 290) return 'poster';
  return null;
}