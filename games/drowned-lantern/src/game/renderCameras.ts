import { drawBellow, drawKeeper, drawMur, drawScanlines, drawStatic, drawVignette, rgba, roundRect } from './art';
import { CAMERA_BY_ID } from './config';
import type { CameraId, GameSnapshot } from './types';

function baseRoom(ctx: CanvasRenderingContext2D, t: number, hue = '#0b1411'): void {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, hue);
  g.addColorStop(1, '#030605');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = rgba('#7b9a8c', 0.08);
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(640, 300);
    ctx.lineTo((i / 11) * 1280, 720);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#9db5a7', 0.04 + Math.sin(t * 2) * 0.01);
  ctx.fillRect(0, 540, 1280, 180);
}

function stageRoom(ctx: CanvasRenderingContext2D, t: number): void {
  baseRoom(ctx, t);
  ctx.fillStyle = '#1a1214';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(240, 0);
  ctx.quadraticCurveTo(150, 300, 220, 720);
  ctx.lineTo(0, 720);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 0);
  ctx.lineTo(1040, 0);
  ctx.quadraticCurveTo(1130, 300, 1060, 720);
  ctx.lineTo(1280, 720);
  ctx.fill();
  ctx.strokeStyle = '#2e2226';
  ctx.lineWidth = 10;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(60 + i * 36, 0);
    ctx.quadraticCurveTo(40 + i * 30, 320, 90 + i * 30, 700);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1220 - i * 36, 0);
    ctx.quadraticCurveTo(1240 - i * 30, 320, 1190 - i * 30, 700);
    ctx.stroke();
  }
  ctx.fillStyle = '#151c19';
  roundRect(ctx, 390, 92, 500, 96, 12);
  ctx.fill();
  ctx.strokeStyle = '#3c4a41';
  ctx.lineWidth = 3;
  roundRect(ctx, 390, 92, 500, 96, 12);
  ctx.stroke();
  ctx.fillStyle = '#8a9b8f';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('THE CHOWDER CREW', 640, 138);
  ctx.font = '18px monospace';
  ctx.fillText('SINGS FOR YOU', 640, 166);
  ctx.textAlign = 'start';
  for (const x of [430, 850]) {
    ctx.fillStyle = '#262e2a';
    ctx.beginPath();
    ctx.arc(x, 440, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 4, 440, 8, 170);
  }
  ctx.fillStyle = rgba('#d5e6da', 0.08);
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.arc(280 + ((i * 137) % 720), 60 + ((i * 83) % 300), 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function messRoom(ctx: CanvasRenderingContext2D, t: number): void {
  baseRoom(ctx, t);
  ctx.fillStyle = rgba('#8ca396', 0.06);
  for (let x = 0; x < 1280; x += 90) {
    for (let y = 540; y < 720; y += 45) {
      if ((x / 90 + y / 45) % 2 < 1) ctx.fillRect(x, y, 90, 45);
    }
  }
  for (const [x, y, s] of [
    [270, 430, 1],
    [700, 400, 1.15],
    [1030, 470, 0.85],
  ] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = '#232b27';
    ctx.beginPath();
    ctx.ellipse(0, 0, 110, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-8, 0, 16, 120);
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#1a211d';
      roundRect(ctx, side * 120 - 34, -40, 68, 80, 10);
      ctx.fill();
      ctx.fillRect(side * 120 - 26, 40, 8, 74);
      ctx.fillRect(side * 120 + 18, 40, 8, 74);
    }
    ctx.fillStyle = '#39443d';
    ctx.beginPath();
    ctx.moveTo(-34, -32);
    ctx.lineTo(34, -32);
    ctx.lineTo(0, -86);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#222b26';
  ctx.fillRect(0, 100, 1280, 20);
  ctx.fillStyle = '#46534a';
  ctx.font = '22px monospace';
  ctx.fillText('HAPPY BIRTHDAY, CAPTAIN!', 440, 88);
}

function arcadeRoom(ctx: CanvasRenderingContext2D, t: number): void {
  baseRoom(ctx, t);
  for (let i = 0; i < 6; i++) {
    const x = 80 + i * 210;
    const h = 210 + ((i * 37) % 80);
    ctx.fillStyle = '#171e1a';
    roundRect(ctx, x, 520 - h, 150, h, 10);
    ctx.fill();
    ctx.fillStyle = '#0a0f0c';
    roundRect(ctx, x + 18, 540 - h, 114, 92, 6);
    ctx.fill();
    const glow = 0.12 + Math.sin(t * 3 + i) * 0.05;
    ctx.fillStyle = rgba('#a8ffd8', glow);
    ctx.fillRect(x + 24, 546 - h, 102, 80);
    ctx.fillStyle = '#2f3a33';
    ctx.fillRect(x + 24, 652 - h, 102, 10);
    ctx.fillStyle = '#54635a';
    ctx.beginPath();
    ctx.arc(x + 46, 658 - h, 6, 0, Math.PI * 2);
    ctx.arc(x + 72, 658 - h, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#333e37';
    ctx.font = '12px monospace';
    ctx.fillText(['KELP DODGER', 'SQUID INK', 'DEEP DIVE', 'TIDE POOL', 'CRAB GRAB', 'LAMP LIGHT'][i], x + 12, 510 - h);
  }
}

function hallwayRoom(ctx: CanvasRenderingContext2D, t: number, side: 'west' | 'east'): void {
  baseRoom(ctx, t);
  const dir = side === 'west' ? 1 : -1;
  ctx.fillStyle = '#111814';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(420, 230);
  ctx.lineTo(420, 560);
  ctx.lineTo(0, 720);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 0);
  ctx.lineTo(860, 230);
  ctx.lineTo(860, 560);
  ctx.lineTo(1280, 720);
  ctx.fill();
  ctx.strokeStyle = rgba('#8ca396', 0.15);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(420, 230);
  ctx.lineTo(860, 230);
  ctx.moveTo(420, 560);
  ctx.lineTo(860, 560);
  ctx.stroke();
  ctx.fillStyle = '#050806';
  ctx.fillRect(500, 230, 280, 330);
  ctx.strokeStyle = '#2d3832';
  ctx.lineWidth = 8;
  ctx.strokeRect(500, 230, 280, 330);
  ctx.fillStyle = '#65746a';
  ctx.font = '16px monospace';
  ctx.fillText(side === 'west' ? 'W  /  OFFICE' : 'E  /  HOLD', 548, 270);
  ctx.save();
  ctx.translate(side === 'west' ? 180 : 1080, 250);
  ctx.rotate(dir * 0.05);
  ctx.fillStyle = '#b8b193';
  ctx.fillRect(-80, -60, 160, 130);
  ctx.fillStyle = '#262c26';
  ctx.font = '13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('NO RUNNING', 0, -30);
  ctx.fillText('NEAR THE', 0, -12);
  ctx.fillText('TIDE POOL', 0, 6);
  ctx.fillText('— MGMT', 0, 44);
  ctx.restore();
  ctx.textAlign = 'start';
}

function supplyRoom(ctx: CanvasRenderingContext2D, t: number): void {
  baseRoom(ctx, t);
  for (let row = 0; row < 3; row++) {
    ctx.fillStyle = '#1d2520';
    ctx.fillRect(100, 180 + row * 160, 1080, 12);
    for (let i = 0; i < 7; i++) {
      const x = 130 + i * 155;
      const y = 92 + row * 160;
      ctx.fillStyle = i % 2 ? '#252f29' : '#1a211c';
      ctx.fillRect(x, y, 110, 84);
      ctx.strokeStyle = '#333f37';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 110, 84);
      ctx.fillStyle = '#4a574e';
      ctx.font = '11px monospace';
      ctx.fillText('BRINEHOOK', x + 12, y + 30);
      ctx.fillText('PARTS', x + 12, y + 46);
    }
  }
  ctx.fillStyle = '#0c110e';
  ctx.beginPath();
  ctx.arc(1080, 540, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#9fb5a7', 0.2);
  ctx.beginPath();
  ctx.arc(1064, 532, 8, 0, Math.PI * 2);
  ctx.arc(1096, 532, 8, 0, Math.PI * 2);
  ctx.fill();
}

function holdRoom(ctx: CanvasRenderingContext2D, t: number): void {
  baseRoom(ctx, t);
  ctx.strokeStyle = '#2c3832';
  ctx.lineWidth = 16;
  for (let x = 120; x < 1280; x += 260) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 720);
    ctx.stroke();
  }
  ctx.fillStyle = '#141b17';
  ctx.beginPath();
  ctx.arc(640, 360, 230, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a473f';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(640, 360, 230, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 6;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(640 + Math.cos(a) * 200, 360 + Math.sin(a) * 200);
    ctx.lineTo(640 + Math.cos(a) * 250, 360 + Math.sin(a) * 250);
    ctx.stroke();
  }
  ctx.fillStyle = '#4a574e';
  ctx.font = '18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PRESSURE HOLD 08', 640, 640);
  ctx.textAlign = 'start';
}

function ventRoom(ctx: CanvasRenderingContext2D, t: number): void {
  baseRoom(ctx, t);
  ctx.fillStyle = '#131a16';
  roundRect(ctx, 180, 130, 920, 450, 26);
  ctx.fill();
  ctx.strokeStyle = '#333f38';
  ctx.lineWidth = 10;
  roundRect(ctx, 180, 130, 920, 450, 26);
  ctx.stroke();
  ctx.strokeStyle = '#1e2721';
  ctx.lineWidth = 8;
  for (let y = 160; y < 570; y += 36) {
    ctx.beginPath();
    ctx.moveTo(200, y);
    ctx.lineTo(1080, y);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(640, 355);
  ctx.rotate(t * 0.7);
  ctx.fillStyle = rgba('#6e8176', 0.3);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.ellipse(0, -78, 30, 90, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#050806';
  ctx.beginPath();
  ctx.arc(640, 355, 54, 0, Math.PI * 2);
  ctx.fill();
}

function galleyRoom(ctx: CanvasRenderingContext2D, t: number): void {
  ctx.fillStyle = '#040706';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = rgba('#9fe0bd', 0.25);
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x < 1280; x += 6) {
    const y = 360 + Math.sin(x * 0.05 + t * 5) * 24 + Math.sin(x * 0.31 + t * 13) * 12;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = rgba('#b8d9c5', 0.7);
  ctx.font = '22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VIDEO FEED OFFLINE', 640, 280);
  ctx.font = '15px monospace';
  ctx.fillText('AUDIO CARRIER ONLY — GALLEY INTERCOM', 640, 312);
  ctx.textAlign = 'start';
}

function lampRoom(ctx: CanvasRenderingContext2D, t: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#161208');
  g.addColorStop(1, '#040302');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.translate(640, 330);
  const glow = ctx.createRadialGradient(0, 0, 20, 0, 0, 280);
  glow.addColorStop(0, rgba('#ffd98a', 0.28 + Math.sin(t * 1.2) * 0.06));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-320, -320, 640, 640);
  ctx.strokeStyle = '#8a744a';
  ctx.lineWidth = 12;
  for (let r = 60; r <= 220; r += 40) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -240);
    ctx.stroke();
  }
  ctx.fillStyle = '#120e08';
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#0a0805';
  ctx.fillRect(120, 540, 1040, 180);
  ctx.fillStyle = rgba('#cbb27a', 0.55);
  ctx.font = '16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BRINEHOOK OPTICAL — FRESNEL No. 4 — DO NOT COVER', 640, 660);
  ctx.textAlign = 'start';
  ctx.globalAlpha = 0.28 + Math.sin(t * 0.8) * 0.06;
  drawKeeper(ctx, 1080, 560, 0.82, t, { light: 0.4, glow: 0.25, camera: true });
  ctx.globalAlpha = 1;
}

export function renderCamera(
  ctx: CanvasRenderingContext2D,
  snap: GameSnapshot,
  camId: CameraId,
  w: number,
  h: number,
  t: number,
  reducedFlashing: boolean,
): void {
  ctx.save();
  ctx.scale(w / 1280, h / 720);
  const cam = CAMERA_BY_ID[camId];

  if (camId === 'cam01') galleyRoom(ctx, t);
  else if (camId === 'cam02') stageRoom(ctx, t);
  else if (camId === 'cam03') messRoom(ctx, t);
  else if (camId === 'cam04') arcadeRoom(ctx, t);
  else if (camId === 'cam05') hallwayRoom(ctx, t, 'west');
  else if (camId === 'cam06') supplyRoom(ctx, t);
  else if (camId === 'cam07') hallwayRoom(ctx, t, 'east');
  else if (camId === 'cam08') holdRoom(ctx, t);
  else if (camId === 'cam09') ventRoom(ctx, t);
  else lampRoom(ctx, t);

  if (camId === 'cam02' && snap.keeper.step === 0) {
    drawKeeper(ctx, 640, 530, 0.92, t, { camera: true, light: 0.9, glow: 0.7 });
  }
  if (camId === 'cam03' && snap.keeper.step === 1) {
    drawKeeper(ctx, 900, 560, 0.95, t, { camera: true, light: 0.8, glow: 0.7 });
  }
  if (camId === 'cam04' && snap.keeper.step === 2) {
    drawKeeper(ctx, 1020, 580, 0.98, t, { camera: true, light: 0.75, glow: 0.8 });
  }
  if (camId === 'cam05' && snap.keeper.step === 3) {
    drawKeeper(ctx, 640, 560, 1.02, t, { camera: true, light: 0.7, glow: 0.9 });
  }
  if (camId === 'cam09' && snap.mur.step === 1) {
    drawMur(ctx, 640, 580, 0.72, t, { camera: true, light: 0.8, glow: 0.9 });
  }
  if (camId === 'cam07' && snap.mur.step === 2) {
    drawMur(ctx, 1030, 590, 0.5, t, { camera: true, light: 0.55, glow: 0.8, flip: true });
  }
  if (camId === 'cam08' && !snap.bellow.hunting && !snap.bellow.atDoor) {
    drawBellow(ctx, 640, 580, 0.98, t, { camera: true, light: 0.85, glow: 0.75 });
    ctx.fillStyle = rgba('#d7e4db', 0.6);
    ctx.font = '14px monospace';
    ctx.fillText(`PRESSURE ${Math.round(snap.bellow.wind)} PSI`, 54, 660);
  }
  if (camId === 'cam07' && snap.bellow.hunting && !snap.bellow.atDoor) {
    drawBellow(ctx, 640, 600, 1.08, t, { camera: true, light: 0.55, glow: 1, attack: 0.3 });
  }

  // Rare after-hours ghost: a small silhouette only visible in the supply closet.
  if (camId === 'cam06' && snap.hour >= 4 && Math.sin(t * 0.43) > 0.93) {
    ctx.save();
    ctx.globalAlpha = 0.18;
    drawKeeper(ctx, 250, 560, 0.42, t * 1.7, { camera: true, light: 0.5, glow: 1 });
    ctx.restore();
  }

  ctx.fillStyle = rgba('#020403', 0.25);
  ctx.fillRect(0, 0, 1280, 720);
  drawScanlines(ctx, 1280, 720, 0.2);
  drawVignette(ctx, 1280, 720, 0.55);
  if (!reducedFlashing) {
    drawStatic(ctx, 1280, 720, 0.12 + snap.staticBurst * 0.8, t);
  }

  ctx.fillStyle = rgba('#d6e8dc', 0.85);
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`${cam.label} — ${cam.name.toUpperCase()}`, 36, 48);
  ctx.font = '14px monospace';
  ctx.fillStyle = rgba('#d6e8dc', 0.55);
  ctx.fillText('BRINEHOOK SALVAGE / SECURITY FEED', 36, 72);
  ctx.fillText('11/04/2004   03:12:07', 36, 690);
  ctx.textAlign = 'right';
  ctx.fillStyle = rgba('#ff6b5e', 0.55 + Math.sin(t * 4) * 0.4);
  ctx.beginPath();
  ctx.arc(1192, 42, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#d6e8dc', 0.85);
  ctx.fillText('REC', 1174, 49);
  ctx.textAlign = 'start';
  ctx.restore();
}