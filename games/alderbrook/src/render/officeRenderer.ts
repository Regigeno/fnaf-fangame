import { GameState } from '../game/types';
import { drawEclipse, drawOrion, drawVesper } from './animatronics';

export const OFFICE_WORLD_W = 1960;
export const OFFICE_WORLD_H = 900;
const INNER_W = 1640;
const WORLD_PAD = (OFFICE_WORLD_W - INNER_W) / 2; // 160px flanking panoramic wings

export type OfficeHotspot =
  | 'left_door'
  | 'left_light'
  | 'right_door'
  | 'right_light'
  | 'vent_seal'
  | 'bobblehead'
  | 'poster'
  | null;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const HOTSPOTS: Array<{ id: Exclude<OfficeHotspot, null>; rect: Rect }> = [
  { id: 'left_door', rect: { x: 356, y: 408, w: 66, h: 66 } },
  { id: 'left_light', rect: { x: 356, y: 488, w: 66, h: 66 } },
  { id: 'right_door', rect: { x: 1218, y: 408, w: 66, h: 66 } },
  { id: 'right_light', rect: { x: 1218, y: 488, w: 66, h: 66 } },
  { id: 'vent_seal', rect: { x: 750, y: 74, w: 140, h: 124 } },
  { id: 'bobblehead', rect: { x: 938, y: 556, w: 72, h: 102 } },
  { id: 'poster', rect: { x: 564, y: 274, w: 174, h: 224 } },
];

export function hitTestOffice(
  canvasX: number,
  canvasY: number,
  canvasW: number,
  canvasH: number,
  officePan: number
): OfficeHotspot {
  const scale = canvasH / OFFICE_WORLD_H;
  const visibleWorldW = canvasW / scale;
  const maxOffset = Math.max(0, (OFFICE_WORLD_W - visibleWorldW) / 2);
  const centerWorldX = OFFICE_WORLD_W / 2 + officePan * maxOffset;
  const worldLeft = centerWorldX - visibleWorldW / 2;

  const wx = worldLeft + canvasX / scale - WORLD_PAD;
  const wy = canvasY / scale;

  for (const h of HOTSPOTS) {
    if (
      wx >= h.rect.x &&
      wx <= h.rect.x + h.rect.w &&
      wy >= h.rect.y &&
      wy <= h.rect.y + h.rect.h
    ) {
      return h.id;
    }
  }
  return null;
}

function drawWallPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  doorClosed: boolean,
  lightOn: boolean,
  sideLabel: string
): void {
  // Industrial steel control box
  ctx.fillStyle = '#181d29';
  ctx.strokeStyle = '#3a4256';
  ctx.lineWidth = 3;
  ctx.fillRect(x - 10, y - 34, 86, 194);
  ctx.strokeRect(x - 10, y - 34, 86, 194);

  // Label plate
  ctx.fillStyle = '#0d1018';
  ctx.fillRect(x - 4, y - 28, 74, 20);
  ctx.fillStyle = '#b99c62';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(sideLabel, x + 33, y - 14);

  // DOOR button
  ctx.fillStyle = doorClosed ? '#a32424' : '#3a1719';
  ctx.strokeStyle = doorClosed ? '#ff6a6a' : '#7a3b3b';
  ctx.lineWidth = 2.5;
  ctx.fillRect(x, y, 66, 66);
  ctx.strokeRect(x, y, 66, 66);
  if (doorClosed) {
    ctx.fillStyle = 'rgba(255, 70, 70, 0.25)';
    ctx.fillRect(x - 4, y - 4, 74, 74);
  }
  ctx.fillStyle = doorClosed ? '#fff3f3' : '#cf9a9a';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('DOOR', x + 33, y + 31);
  ctx.font = '10px monospace';
  ctx.fillText(doorClosed ? 'SEALED' : 'OPEN', x + 33, y + 48);

  // LIGHT button
  const ly = y + 80;
  ctx.fillStyle = lightOn ? '#c89b32' : '#2a261a';
  ctx.strokeStyle = lightOn ? '#ffe48c' : '#6e5e38';
  ctx.lineWidth = 2.5;
  ctx.fillRect(x, ly, 66, 66);
  ctx.strokeRect(x, ly, 66, 66);
  if (lightOn) {
    ctx.fillStyle = 'rgba(255, 224, 120, 0.22)';
    ctx.fillRect(x - 4, ly - 4, 74, 74);
  }
  ctx.fillStyle = lightOn ? '#1b1406' : '#cfc096';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('LIGHT', x + 33, ly + 31);
  ctx.font = '10px monospace';
  ctx.fillText(lightOn ? 'ACTIVE' : 'OFF', x + 33, ly + 48);
}

function drawBlastDoorway(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  doorAnim: number,
  lightOn: boolean,
  hasAnimatronic: boolean,
  side: 'left' | 'right',
  nowSec: number,
  isBlackout: boolean,
  blackoutEyesFlicker: number
): void {
  // Deep corridor recess
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Base darkness
  ctx.fillStyle = '#04050a';
  ctx.fillRect(x, y, w, h);

  if (!isBlackout && lightOn) {
    // Flickering sodium-vapor hallway beam
    const flicker = 0.86 + Math.sin(nowSec * 55) * 0.06 + (Math.random() < 0.05 ? -0.25 : 0);
    const beam = ctx.createRadialGradient(
      x + w * 0.5,
      y + h * 0.22,
      20,
      x + w * 0.5,
      y + h * 0.55,
      h * 0.72
    );
    beam.addColorStop(0, `rgba(255, 222, 148, ${0.42 * flicker})`);
    beam.addColorStop(0.55, `rgba(116, 104, 78, ${0.22 * flicker})`);
    beam.addColorStop(1, 'rgba(8, 10, 18, 0.92)');
    ctx.fillStyle = beam;
    ctx.fillRect(x, y, w, h);

    // Hallway perspective walls & pipes
    ctx.strokeStyle = 'rgba(180, 165, 130, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.22, y + h * 0.14);
    ctx.lineTo(x + w * 0.22, y + h * 0.86);
    ctx.lineTo(x, y + h);
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w * 0.78, y + h * 0.14);
    ctx.lineTo(x + w * 0.78, y + h * 0.86);
    ctx.lineTo(x + w, y + h);
    ctx.stroke();

    // Floor tiles
    ctx.fillStyle = 'rgba(200, 180, 135, 0.12)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(x + 24 + i * 44, y + h - 55, 22, 48);
    }

    // Animatronic lurking right outside the doorway!
    if (hasAnimatronic) {
      if (side === 'left') {
        drawOrion(ctx, {
          x: x + w * 0.52,
          y: y + h * 0.56,
          scale: 1.05,
          time: nowSec,
          jawOpen: 0.22,
          eyeGlow: 1.35,
          headTilt: 0.14,
          pose: 'door',
        });
      } else {
        drawVesper(ctx, {
          x: x + w * 0.48,
          y: y + h * 0.54,
          scale: 1.02,
          time: nowSec,
          jawOpen: 0.18,
          eyeGlow: 1.35,
          headTilt: -0.16,
          pose: 'door',
        });
      }
    }
  } else if (isBlackout && side === 'left' && blackoutEyesFlicker > 0.05) {
    // Classic FNAF Power Outage: Orion's glowing brass-amber clockwork eyes in pitch darkness!
    ctx.save();
    ctx.globalAlpha = blackoutEyesFlicker;
    const cx = x + w * 0.52;
    const cy = y + h * 0.44;
    // Faint brass silhouette
    ctx.fillStyle = 'rgba(36, 28, 16, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, 62, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glowing eyes
    [-26, 26].forEach((ox) => {
      const g = ctx.createRadialGradient(cx + ox, cy, 1, cx + ox, cy, 24);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#ffbe3d');
      g.addColorStop(1, 'rgba(255, 160, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx + ox, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + ox, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    // Faint glinting beak
    ctx.fillStyle = 'rgba(210, 165, 70, 0.55)';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 18);
    ctx.lineTo(cx + 12, cy + 18);
    ctx.lineTo(cx, cy + 44);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Heavy sliding hydraulic steel blast door
  if (doorAnim > 0.01) {
    const doorH = h * doorAnim;
    const doorGrad = ctx.createLinearGradient(x, y, x + w, y);
    doorGrad.addColorStop(0, '#232938');
    doorGrad.addColorStop(0.5, '#343c4f');
    doorGrad.addColorStop(1, '#1c212e');
    ctx.fillStyle = doorGrad;
    ctx.fillRect(x, y, w, doorH);

    // Horizontal steel reinforcement ribs
    ctx.strokeStyle = '#141822';
    ctx.lineWidth = 4;
    for (let ry = y + 48; ry < y + doorH - 20; ry += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 8, ry);
      ctx.lineTo(x + w - 8, ry);
      ctx.stroke();
    }

    // Bottom hazard stripe band
    const stripeY = y + doorH - 36;
    ctx.fillStyle = '#181a20';
    ctx.fillRect(x, stripeY, w, 36);
    ctx.fillStyle = '#c4962c';
    for (let sx = -40; sx < w + 40; sx += 36) {
      ctx.beginPath();
      ctx.moveTo(x + sx, stripeY + 36);
      ctx.lineTo(x + sx + 18, stripeY + 36);
      ctx.lineTo(x + sx + 34, stripeY);
      ctx.lineTo(x + sx + 16, stripeY);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();

  // Heavy riveted doorway frame
  ctx.strokeStyle = '#40485c';
  ctx.lineWidth = 10;
  ctx.strokeRect(x, y, w, h);
}

export function renderOffice(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  state: GameState,
  nowSec: number
): void {
  const isBlackout = state.phase === 'blackout';
  const scale = canvasH / OFFICE_WORLD_H;
  const visibleWorldW = canvasW / scale;
  const maxOffset = Math.max(0, (OFFICE_WORLD_W - visibleWorldW) / 2);
  const centerWorldX = OFFICE_WORLD_W / 2 + state.officePan * maxOffset;
  const worldLeft = centerWorldX - visibleWorldW / 2;

  ctx.save();
  ctx.fillStyle = '#05060b';
  ctx.fillRect(0, 0, canvasW, canvasH);

  ctx.scale(scale, scale);
  ctx.translate(-worldLeft + WORLD_PAD, 0);

  // --- ROOM ARCHITECTURE (spanning panoramic wings -WORLD_PAD .. INNER_W + WORLD_PAD) ---
  // Back wall
  const wallGrad = ctx.createLinearGradient(0, 0, 0, OFFICE_WORLD_H);
  wallGrad.addColorStop(0, isBlackout ? '#050609' : '#141826');
  wallGrad.addColorStop(0.55, isBlackout ? '#040507' : '#1b2030');
  wallGrad.addColorStop(1, '#0b0d14');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-WORLD_PAD, 0, OFFICE_WORLD_W, OFFICE_WORLD_H);

  // Brass observatory wainscotting & architectural molding
  ctx.fillStyle = isBlackout ? '#07080c' : '#111521';
  ctx.fillRect(-WORLD_PAD, 560, OFFICE_WORLD_W, 340);
  ctx.strokeStyle = isBlackout ? '#1a1710' : '#6c562c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-WORLD_PAD, 560);
  ctx.lineTo(INNER_W + WORLD_PAD, 560);
  ctx.stroke();

  // Checkered observatory security floor
  for (let gx = -WORLD_PAD; gx < INNER_W + WORLD_PAD; gx += 68) {
    ctx.fillStyle =
      Math.floor((gx + WORLD_PAD) / 68) % 2 === 0
        ? isBlackout
          ? '#06070a'
          : '#12151f'
        : isBlackout
          ? '#08090d'
          : '#1b1f2d';
    ctx.fillRect(gx, 770, 68, 130);
  }

  // Ceiling pipes & fluorescent housing
  ctx.fillStyle = '#0d1018';
  ctx.fillRect(-WORLD_PAD, 0, OFFICE_WORLD_W, 74);
  ctx.strokeStyle = '#2d3345';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-WORLD_PAD, 48);
  ctx.lineTo(INNER_W + WORLD_PAD, 48);
  ctx.stroke();

  // Flanking panoramic steel corner pillars & vertical brass conduits
  if (!isBlackout) {
    [-110, INNER_W + 30].forEach((cx) => {
      ctx.fillStyle = '#121622';
      ctx.fillRect(cx, 74, 80, 700);
      ctx.strokeStyle = '#313a4f';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx, 74, 80, 700);
      // Vertical brass conduit pipes
      ctx.strokeStyle = '#755c2b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx + 24, 74);
      ctx.lineTo(cx + 24, 774);
      ctx.moveTo(cx + 52, 74);
      ctx.lineTo(cx + 52, 774);
      ctx.stroke();
    });
  }

  // --- OVERHEAD VENT DUCT (PENDULUM BREACH POINT) ---
  const vx = 750;
  const vy = 74;
  const vw = 140;
  const vh = 104;
  ctx.fillStyle = '#040508';
  ctx.fillRect(vx, vy, vw, vh);

  // Pendulum eyes & fingers peeking in the ceiling grate when stage 3!
  if (!isBlackout && state.pendulum.stage === 3 && state.ventAnim < 0.7) {
    const pulse = 0.65 + Math.sin(nowSec * 14) * 0.35;
    [-22, 22].forEach((ex) => {
      const g = ctx.createRadialGradient(vx + vw / 2 + ex, vy + 46, 1, vx + vw / 2 + ex, vy + 46, 18);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, `rgba(255, 200, 75, ${pulse})`);
      g.addColorStop(1, 'rgba(255, 190, 50, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(vx + vw / 2 + ex, vy + 46, 18, 0, Math.PI * 2);
      ctx.fill();
    });
    // Spidery brass fingers gripping grate
    ctx.strokeStyle = '#c4963c';
    ctx.lineWidth = 3;
    [-40, -28, 28, 40].forEach((fx) => {
      ctx.beginPath();
      ctx.moveTo(vx + vw / 2 + fx, vy + 66);
      ctx.lineTo(vx + vw / 2 + fx * 0.9, vy + 94);
      ctx.stroke();
    });
  }

  // Vent grate bars
  ctx.strokeStyle = '#2b3242';
  ctx.lineWidth = 5;
  for (let gx = vx + 16; gx < vx + vw; gx += 20) {
    ctx.beginPath();
    ctx.moveTo(gx, vy);
    ctx.lineTo(gx, vy + vh);
    ctx.stroke();
  }

  // Sliding steel Vent Seal shutter
  if (state.ventAnim > 0.01) {
    const sealH = vh * state.ventAnim;
    ctx.fillStyle = '#333b4d';
    ctx.fillRect(vx, vy, vw, sealH);
    ctx.strokeStyle = '#c99738';
    ctx.lineWidth = 3;
    ctx.strokeRect(vx + 4, vy + 4, vw - 8, Math.max(0, sealH - 8));
  }

  // Vent frame + clickable SEAL status plate
  ctx.strokeStyle =
    !isBlackout && state.pendulum.stage === 3 && !state.ventSealed
      ? Math.sin(nowSec * 16) > 0
        ? '#ff4545'
        : '#7a2020'
      : '#4a546b';
  ctx.lineWidth = 5;
  ctx.strokeRect(vx, vy, vw, vh);

  ctx.fillStyle = state.ventSealed ? '#1e4a2b' : state.pendulum.stage === 3 ? '#6b1818' : '#181e2c';
  ctx.fillRect(vx + 12, vy + vh + 4, vw - 24, 24);
  ctx.strokeStyle = state.ventSealed ? '#68d388' : '#8590a8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(vx + 12, vy + vh + 4, vw - 24, 24);
  ctx.fillStyle = '#e7edf8';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(state.ventSealed ? 'VENT SEALED [E]' : 'SEAL VENT [E]', vx + vw / 2, vy + vh + 20);

  // --- LEFT & RIGHT BLAST DOORWAYS ---
  const blackoutEyes =
    isBlackout && state.blackout?.stage === 'eyes' ? state.blackout.eyesFlicker : 0;

  drawBlastDoorway(
    ctx,
    84,
    182,
    248,
    592,
    state.leftDoorAnim,
    state.leftLightOn,
    state.orion.location === 'LEFT_DOOR',
    'left',
    nowSec,
    isBlackout,
    blackoutEyes
  );

  drawBlastDoorway(
    ctx,
    1308,
    182,
    248,
    592,
    state.rightDoorAnim,
    state.rightLightOn,
    state.vesper.location === 'RIGHT_DOOR',
    'right',
    nowSec,
    isBlackout,
    0
  );

  // Door & Light control panels
  if (!isBlackout) {
    drawWallPanel(ctx, 356, 408, state.leftDoorClosed, state.leftLightOn, 'WEST [Q/W]');
    drawWallPanel(ctx, 1218, 408, state.rightDoorClosed, state.rightLightOn, 'EAST [P/O]');
  }

  // --- ENVIRONMENTAL LORE: STARGAZER SAFETY POSTER (Clickable Easter Egg!) ---
  const px = 564;
  const py = 274;
  const pw = 174;
  const ph = 224;
  ctx.fillStyle = isBlackout ? '#090a10' : '#1b1824';
  ctx.strokeStyle = isBlackout ? '#1c1810' : '#8a6c34';
  ctx.lineWidth = 4;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeRect(px, py, pw, ph);

  if (!isBlackout) {
    ctx.textAlign = 'center';
    if (state.posterVariant === 'normal') {
      ctx.fillStyle = '#d9b15f';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.fillText('ALDERBROOK', px + pw / 2, py + 28);
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = '#a4b0c9';
      ctx.fillText('OBSERVATORY RULES', px + pw / 2, py + 44);

      // Stylized owl + crescent emblem
      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px + pw / 2, py + 104, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffbe42';
      ctx.beginPath();
      ctx.arc(px + pw / 2 - 11, py + 98, 4.5, 0, Math.PI * 2);
      ctx.arc(px + pw / 2 + 11, py + 98, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px + pw / 2 - 7, py + 108);
      ctx.lineTo(px + pw / 2 + 7, py + 108);
      ctx.lineTo(px + pw / 2, py + 122);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#b9c2d6';
      ctx.font = '9px monospace';
      ctx.fillText('1. DO NOT TOUCH BRASS', px + pw / 2, py + 162);
      ctx.fillText('2. WIND CAM 08 CHIME', px + pw / 2, py + 178);
      ctx.fillText('3. STAY UNTIL 6:00 AM', px + pw / 2, py + 194);
      ctx.fillStyle = '#6d7894';
      ctx.fillText('EST. 1984 // CONDEMNED', px + pw / 2, py + 212);
    } else if (state.posterVariant === 'eyes') {
      ctx.fillStyle = '#12070a';
      ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      ctx.fillStyle = '#e04f4f';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('IT SAW US', px + pw / 2, py + 42);
      ctx.fillText('IN THE DARK', px + pw / 2, py + 64);
      [-24, 24].forEach((ox) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px + pw / 2 + ox, py + 124, 7, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#c4963c';
      ctx.font = '10px monospace';
      ctx.fillText('NOV 14 1989', px + pw / 2, py + 196);
    } else {
      ctx.fillStyle = '#070609';
      ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      ctx.strokeStyle = '#ffbe3d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(px + pw / 2, py + 106, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(px + pw / 2, py + 106, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5d27a';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('UNIT-00 AWAITS', px + pw / 2, py + 186);
    }
  }

  // Observatory Star-Dome Blueprint on Right-Center Wall + Sticky Notes
  if (!isBlackout) {
    const bx = 918;
    const by = 286;
    ctx.fillStyle = '#132038';
    ctx.strokeStyle = '#4c6d9e';
    ctx.lineWidth = 2;
    ctx.fillRect(bx, by, 180, 148);
    ctx.strokeRect(bx, by, 180, 148);

    // Blueprint concentric star dome circles
    ctx.strokeStyle = 'rgba(130, 180, 240, 0.35)';
    ctx.lineWidth = 1.2;
    [18, 34, 52].forEach((r) => {
      ctx.beginPath();
      ctx.arc(bx + 90, by + 76, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.fillStyle = 'rgba(170, 205, 255, 0.7)';
    ctx.font = '9px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('DOME SECTOR // 1984', bx + 10, by + 18);
    ctx.fillText('SEAL: CAM-08 SHAFT', bx + 10, by + 138);

    // Yellow sticky note stuck on blueprint corner
    ctx.save();
    ctx.translate(bx + 126, by + 98);
    ctx.rotate(0.08);
    ctx.fillStyle = '#d9c46c';
    ctx.fillRect(0, 0, 62, 54);
    ctx.fillStyle = '#241e12';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('DON\'T', 6, 16);
    ctx.fillText('STARE AT', 6, 28);
    ctx.fillText('UNIT-00!', 6, 40);
    ctx.restore();
  }

  // --- THE ECLIPSE (UNIT-00) SLUMPED IN OFFICE CORNER ---
  if (!isBlackout && state.eclipse.activeInOffice) {
    drawEclipse(ctx, {
      x: 1110,
      y: 660,
      scale: 1.05,
      time: nowSec,
      jawOpen: 0.35 + state.eclipse.stareTimer * 0.2,
      eyeGlow: 1.4,
      pose: 'close',
    });
  }

  // --- SECURITY DESK ---
  const dx = 486;
  const dy = 638;
  const dw = 668;
  const dh = 262;
  const deskGrad = ctx.createLinearGradient(dx, dy, dx, dy + dh);
  deskGrad.addColorStop(0, isBlackout ? '#090a0f' : '#2a221b');
  deskGrad.addColorStop(0.14, isBlackout ? '#06070a' : '#1e1915');
  deskGrad.addColorStop(1, '#090a0d');
  ctx.fillStyle = deskGrad;
  ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeStyle = isBlackout ? '#171410' : '#5e4c36';
  ctx.lineWidth = 3;
  ctx.strokeRect(dx, dy, dw, 28);

  // Desk items: CRT Monitor (left), Spinning Brass Fan (center), Cassette Deck (left-mid), Orion Bobblehead (right)
  // 1. Dusty CRT Monitor shell on desk
  ctx.fillStyle = '#1b1e26';
  ctx.strokeStyle = '#383e4d';
  ctx.lineWidth = 3;
  ctx.fillRect(528, 530, 146, 114);
  ctx.strokeRect(528, 530, 146, 114);
  ctx.fillStyle = isBlackout ? '#050706' : '#0f2419';
  ctx.fillRect(540, 542, 122, 82);
  if (!isBlackout) {
    ctx.fillStyle = '#4ad97b';
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CCTV READY', 548, 564);
    ctx.fillText(`PWR: ${Math.ceil(state.power)}%`, 548, 582);
    ctx.fillText(`CAM: ${state.activeCamera}`, 548, 600);
  }

  // 2. Cassette Answering Machine (briefing tape deck)
  ctx.fillStyle = '#202229';
  ctx.strokeStyle = '#4a4e5c';
  ctx.lineWidth = 2;
  ctx.fillRect(692, 606, 78, 36);
  ctx.strokeRect(692, 606, 78, 36);
  if (!isBlackout && state.briefingActive && !state.briefingMuted) {
    // Blinking red tape-play LED
    ctx.fillStyle = Math.sin(nowSec * 8) > 0 ? '#ff4d4d' : '#6e1919';
    ctx.beginPath();
    ctx.arc(706, 624, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Spinning tape reels
  [730, 752].forEach((rx) => {
    ctx.strokeStyle = '#9aa2b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(rx, 624, 7, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 3. Classic Spinning Brass Desk Fan (center desk)
  const fx = 834;
  const fy = 576;
  // Base & stem
  ctx.fillStyle = isBlackout ? '#0d0d10' : '#4a3b20';
  ctx.fillRect(fx - 26, fy + 52, 52, 14);
  ctx.fillRect(fx - 6, fy + 16, 12, 38);
  // Fan blades
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(state.fanAngle);
  ctx.fillStyle = isBlackout ? '#16161c' : '#856c38';
  for (let b = 0; b < 4; b++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(0, -24, 9, 24, 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Fan cage
  ctx.strokeStyle = isBlackout ? '#1f2026' : '#a88946';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(fx, fy, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(fx, fy, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = isBlackout ? '#141518' : '#c9a34e';
  ctx.beginPath();
  ctx.arc(fx, fy, 9, 0, Math.PI * 2);
  ctx.fill();

  // 4. Clickable Orion Brass Owl Bobblehead (Easter Egg!)
  const bx2 = 974;
  const by2 = 608;
  ctx.save();
  ctx.translate(bx2, by2 + 30);
  ctx.rotate(Math.sin(nowSec * 28) * state.bobbleheadWobble * 0.28);
  ctx.translate(0, -30);
  // Pedestal
  ctx.fillStyle = isBlackout ? '#0e0e12' : '#4a3a1e';
  ctx.fillRect(-20, 22, 40, 12);
  // Tiny owl body
  ctx.fillStyle = isBlackout ? '#12141c' : '#222b44';
  ctx.beginPath();
  ctx.ellipse(0, 4, 18, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tiny owl head
  ctx.fillStyle = isBlackout ? '#181a24' : '#a88138';
  ctx.beginPath();
  ctx.arc(0, -18, 16, 0, Math.PI * 2);
  ctx.fill();
  // Tiny eyes + beak
  ctx.fillStyle = isBlackout ? '#2e2a1e' : '#ffbe42';
  ctx.beginPath();
  ctx.arc(-6, -20, 3.2, 0, Math.PI * 2);
  ctx.arc(6, -20, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e0b75e';
  ctx.beginPath();
  ctx.moveTo(-4, -15);
  ctx.lineTo(4, -15);
  ctx.lineTo(0, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. Coffee Mug & Scattered Shift Clipboard
  ctx.fillStyle = isBlackout ? '#0d0e12' : '#733128';
  ctx.fillRect(1042, 608, 26, 32);
  ctx.strokeStyle = isBlackout ? '#16171d' : '#a6574b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(1069, 624, 8, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  // --- OVERHEAD AMBIENT FLUORESCENT LIGHTING & VIGNETTE ---
  if (!isBlackout) {
    const dim = 1 - state.lightFlicker * 0.55;
    const overhead = ctx.createRadialGradient(820, 90, 40, 820, 420, 880);
    overhead.addColorStop(0, `rgba(210, 224, 255, ${0.14 * dim})`);
    overhead.addColorStop(0.55, `rgba(70, 86, 120, ${0.05 * dim})`);
    overhead.addColorStop(1, 'rgba(2, 3, 8, 0.72)');
    ctx.fillStyle = overhead;
    ctx.fillRect(-WORLD_PAD, 0, OFFICE_WORLD_W, OFFICE_WORLD_H);
  } else {
    ctx.fillStyle = 'rgba(0, 0, 4, 0.84)';
    ctx.fillRect(-WORLD_PAD, 0, OFFICE_WORLD_W, OFFICE_WORLD_H);
  }

  ctx.restore();

  // Screen-space vignette + Eclipse distortion warning
  const vig = ctx.createRadialGradient(
    canvasW * 0.5,
    canvasH * 0.5,
    Math.min(canvasW, canvasH) * 0.3,
    canvasW * 0.5,
    canvasH * 0.5,
    Math.max(canvasW, canvasH) * 0.75
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Unit-00 Eclipse active visual corruption
  if (!isBlackout && state.eclipse.activeInOffice) {
    const intensity = Math.min(1, state.eclipse.stareTimer / 2.5);
    ctx.save();
    ctx.fillStyle = `rgba(255, 190, 60, ${0.06 + intensity * 0.14})`;
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(0, Math.random() * canvasH, canvasW, 2 + Math.random() * 6);
    }
    if (Math.sin(nowSec * 22) > -0.2) {
      ctx.fillStyle = `rgba(255, 224, 130, ${0.5 + intensity * 0.45})`;
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        "DON'T STARE — FLIP MONITOR [SPACE]",
        canvasW * 0.5 + (Math.random() - 0.5) * 8,
        canvasH * 0.25 + (Math.random() - 0.5) * 6
      );
    }
    ctx.restore();
  }
}
