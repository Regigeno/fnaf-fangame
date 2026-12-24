import { CAMERAS, formatVHSTimestamp } from '../game/constants';
import { CameraId, GameState } from '../game/types';
import { drawOrion, drawPendulum, drawVesper } from './animatronics';

function drawRoomBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cam: CameraId,
  state: GameState,
  nowSec: number
): void {
  // Base low-light CCTV gradient
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 30, w * 0.5, h * 0.5, w * 0.65);
  grad.addColorStop(0, '#1e2a22');
  grad.addColorStop(0.7, '#0f1612');
  grad.addColorStop(1, '#060907');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(145, 190, 150, 0.25)';
  ctx.lineWidth = 2;

  switch (cam) {
    case 'CAM_01': {
      // STAR DOME STAGE — curved planetarium dome, constellations, two brass pedestals
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.72, w * 0.46, Math.PI, 0);
      ctx.stroke();

      // Painted stars & constellation lines on dome
      const stars = [
        [0.24, 0.24],
        [0.32, 0.16],
        [0.44, 0.2],
        [0.54, 0.14],
        [0.66, 0.22],
        [0.74, 0.16],
        [0.6, 0.3],
      ];
      ctx.strokeStyle = 'rgba(170, 220, 175, 0.2)';
      ctx.beginPath();
      stars.forEach(([sx, sy], i) => {
        if (i === 0) ctx.moveTo(w * sx, h * sy);
        else ctx.lineTo(w * sx, h * sy);
      });
      ctx.stroke();
      ctx.fillStyle = 'rgba(215, 255, 220, 0.65)';
      stars.forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(w * sx, h * sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Stage platform
      ctx.fillStyle = '#141d17';
      ctx.fillRect(w * 0.12, h * 0.66, w * 0.76, h * 0.28);
      ctx.strokeStyle = 'rgba(170, 210, 168, 0.35)';
      ctx.strokeRect(w * 0.12, h * 0.66, w * 0.76, h * 0.28);

      // Brass performer pedestals
      [0.36, 0.64].forEach((px) => {
        ctx.fillStyle = '#202b23';
        ctx.fillRect(w * px - 64, h * 0.64, 128, 22);
        ctx.strokeRect(w * px - 64, h * 0.64, 128, 22);
      });

      // Central planetarium star-projector silhouette
      ctx.fillStyle = '#0d130f';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.56, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(w * 0.5 - 8, h * 0.56, 16, 86);
      break;
    }

    case 'CAM_02': {
      // CONSTELLATION HALL — arched gallery with lore mural
      ctx.strokeStyle = 'rgba(150, 195, 155, 0.28)';
      ctx.beginPath();
      ctx.moveTo(w * 0.12, h);
      ctx.lineTo(w * 0.36, h * 0.36);
      ctx.lineTo(w * 0.64, h * 0.36);
      ctx.lineTo(w * 0.88, h);
      ctx.stroke();

      // Framed mural on left wall (rare lore hallucination!)
      ctx.fillStyle = '#101812';
      ctx.fillRect(w * 0.14, h * 0.24, w * 0.22, h * 0.36);
      ctx.strokeRect(w * 0.14, h * 0.24, w * 0.22, h * 0.36);
      ctx.fillStyle = 'rgba(180, 230, 180, 0.55)';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      if (state.hour >= 3 && Math.sin(nowSec * 0.7) > 0.65) {
        ctx.fillText('IT SAW US', w * 0.25, h * 0.4);
        ctx.fillText('NOV 14 1989', w * 0.25, h * 0.46);
      } else {
        ctx.fillText('ORIONIS', w * 0.25, h * 0.38);
        ctx.beginPath();
        ctx.arc(w * 0.25, h * 0.46, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'CAM_03': {
      // NEBULA DINING — abandoned party tables & 1989 Eclipse banner
      ctx.fillStyle = '#141e17';
      ctx.fillRect(w * 0.14, h * 0.14, w * 0.72, 34);
      ctx.strokeRect(w * 0.14, h * 0.14, w * 0.72, 34);
      ctx.fillStyle = 'rgba(200, 240, 200, 0.65)';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('★  HAPPY TOTAL ECLIPSE LOCK-IN — NOV 14, 1989  ★', w * 0.5, h * 0.14 + 22);

      // Party tables
      [0.24, 0.5, 0.76].forEach((tx) => {
        ctx.fillStyle = '#17221a';
        ctx.fillRect(w * tx - 62, h * 0.64, 124, 34);
        ctx.strokeRect(w * tx - 62, h * 0.64, 124, 34);
        ctx.fillRect(w * tx - 48, h * 0.64 + 34, 10, 56);
        ctx.fillRect(w * tx + 38, h * 0.64 + 34, 10, 56);
      });
      break;
    }

    case 'CAM_04': {
      // WEST ARCADE — dimly glowing CRT arcade cabinets
      const cabs = [0.22, 0.4, 0.74];
      cabs.forEach((cx, i) => {
        ctx.fillStyle = '#111813';
        ctx.fillRect(w * cx - 44, h * 0.28, 88, h * 0.54);
        ctx.strokeRect(w * cx - 44, h * 0.28, 88, h * 0.54);
        // Flickering screen
        const glow = i === 1 && Math.sin(nowSec * 12) > 0.2 ? 0.55 : 0.22;
        ctx.fillStyle = `rgba(130, 235, 195, ${glow})`;
        ctx.fillRect(w * cx - 32, h * 0.36, 64, 46);
        ctx.fillStyle = '#0a120d';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(i === 0 ? 'ASTRO-OWL' : i === 1 ? 'LUNAR PIN' : 'OUT OF ORD', w * cx, h * 0.41);
      });
      break;
    }

    case 'CAM_05': {
      // GIFT & RELIC SHOP — souvenir shelves with porcelain masks
      ctx.fillStyle = '#121b15';
      ctx.fillRect(w * 0.14, h * 0.22, w * 0.72, h * 0.52);
      ctx.strokeRect(w * 0.14, h * 0.22, w * 0.72, h * 0.52);
      for (let row = 0; row < 3; row++) {
        const sy = h * (0.34 + row * 0.14);
        ctx.beginPath();
        ctx.moveTo(w * 0.14, sy);
        ctx.lineTo(w * 0.86, sy);
        ctx.stroke();
        // Masks & snowglobes on shelves
        for (let c = 0; c < 6; c++) {
          const sx = w * (0.2 + c * 0.12);
          ctx.fillStyle = 'rgba(180, 215, 185, 0.3)';
          ctx.beginPath();
          ctx.arc(sx, sy - 16, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'CAM_06':
    case 'CAM_07': {
      // WEST & EAST CORRIDORS — narrow concrete approaches right outside your booth
      ctx.strokeStyle = 'rgba(165, 205, 170, 0.3)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.34, h * 0.28);
      ctx.lineTo(w * 0.66, h * 0.28);
      ctx.lineTo(w, 0);
      ctx.moveTo(0, h);
      ctx.lineTo(w * 0.34, h * 0.76);
      ctx.lineTo(w * 0.66, h * 0.76);
      ctx.lineTo(w, h);
      ctx.moveTo(w * 0.34, h * 0.28);
      ctx.lineTo(w * 0.34, h * 0.76);
      ctx.moveTo(w * 0.66, h * 0.28);
      ctx.lineTo(w * 0.66, h * 0.76);
      ctx.stroke();

      // Overhead caged corridor bulb
      const bulbPulse = 0.2 + Math.sin(nowSec * 9) * 0.08;
      const bulb = ctx.createRadialGradient(w * 0.5, h * 0.22, 6, w * 0.5, h * 0.35, 210);
      bulb.addColorStop(0, `rgba(210, 255, 210, ${bulbPulse})`);
      bulb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bulb;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(170, 215, 175, 0.45)';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        cam === 'CAM_06' ? '← SECURITY BOOTH WEST DOOR' : 'SECURITY BOOTH EAST DOOR →',
        w * 0.5,
        h * 0.88
      );
      break;
    }

    case 'CAM_08': {
      // CLOCKWORK SERVICE SHAFT — giant interlocking brass gears & Pendulum's Orrery Chime!
      const gearSpeed = state.windingChime ? 2.4 : 0.25 * (state.pendulum.chimeTension / 100);
      [
        { x: w * 0.22, y: h * 0.35, r: 74, dir: 1 },
        { x: w * 0.78, y: h * 0.4, r: 86, dir: -1 },
        { x: w * 0.5, y: h * 0.2, r: 58, dir: 1 },
      ].forEach((g) => {
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(nowSec * gearSpeed * g.dir);
        ctx.strokeStyle = 'rgba(175, 215, 175, 0.32)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, g.r, 0, Math.PI * 2);
        ctx.stroke();
        for (let t = 0; t < 12; t++) {
          const a = (t * Math.PI * 2) / 12;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (g.r - 12), Math.sin(a) * (g.r - 12));
          ctx.lineTo(Math.cos(a) * (g.r + 10), Math.sin(a) * (g.r + 10));
          ctx.stroke();
        }
        ctx.restore();
      });

      // Vertical vent chute opening positioned cleanly above the CAM 08 chime control
      ctx.fillStyle = '#040605';
      ctx.fillRect(w * 0.36, h * 0.59, w * 0.28, h * 0.14);
      ctx.strokeStyle = 'rgba(180, 225, 180, 0.4)';
      ctx.strokeRect(w * 0.36, h * 0.59, w * 0.28, h * 0.14);
      ctx.fillStyle = 'rgba(180, 225, 180, 0.62)';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DUCT TO SECURITY OFFICE CEILING', w * 0.5, h * 0.67);
      break;
    }
  }
}

export function renderCameraFeed(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: GameState,
  nowSec: number
): void {
  const cam = state.activeCamera;
  const camDef = CAMERAS[cam];

  // Subtle CCTV horizontal pan oscillation
  const panShift = Math.sin(nowSec * 0.42) * 18;

  ctx.save();
  ctx.translate(panShift, 0);
  drawRoomBackdrop(ctx, width, height, cam, state, nowSec);

  // --- DRAW ANIMATRONICS PRESENT IN THIS CAMERA ---
  const scaleBase = Math.min(width, height) / 560;

  if (state.orion.location === cam) {
    const pos =
      cam === 'CAM_01'
        ? { x: width * 0.36, y: height * 0.56, s: 0.72, tilt: 0 }
        : cam === 'CAM_02'
          ? { x: width * 0.54, y: height * 0.58, s: 0.84, tilt: 0.12 }
          : cam === 'CAM_04'
            ? { x: width * 0.58, y: height * 0.58, s: 0.96, tilt: -0.14 }
            : { x: width * 0.48, y: height * 0.62, s: 1.28, tilt: 0.18 }; // CAM_06 close!

    drawOrion(ctx, {
      x: pos.x,
      y: pos.y,
      scale: pos.s * scaleBase,
      time: nowSec,
      nightVision: true,
      jawOpen: cam === 'CAM_06' ? 0.25 : 0.05,
      eyeGlow: cam === 'CAM_06' ? 1.35 : 0.95,
      headTilt: pos.tilt,
      pose: cam === 'CAM_01' ? 'stage' : 'stalk',
    });
  }

  if (state.vesper.location === cam) {
    const pos =
      cam === 'CAM_01'
        ? { x: width * 0.64, y: height * 0.56, s: 0.7, tilt: 0 }
        : cam === 'CAM_03'
          ? { x: width * 0.48, y: height * 0.57, s: 0.86, tilt: -0.12 }
          : cam === 'CAM_05'
            ? { x: width * 0.42, y: height * 0.56, s: 0.98, tilt: 0.16 }
            : { x: width * 0.52, y: height * 0.62, s: 1.26, tilt: -0.2 }; // CAM_07 close!

    drawVesper(ctx, {
      x: pos.x,
      y: pos.y,
      scale: pos.s * scaleBase,
      time: nowSec,
      nightVision: true,
      jawOpen: cam === 'CAM_07' ? 0.28 : 0.05,
      eyeGlow: cam === 'CAM_07' ? 1.4 : 1.0,
      headTilt: pos.tilt,
      pose: cam === 'CAM_01' ? 'stage' : 'stalk',
    });
  }

  if (cam === 'CAM_08') {
    if (state.pendulum.stage < 3) {
      const pScale =
        state.pendulum.stage === 0 ? 0.68 : state.pendulum.stage === 1 ? 0.86 : 1.18;
      const pY =
        state.pendulum.stage === 0
          ? height * 0.39
          : state.pendulum.stage === 1
            ? height * 0.42
            : height * 0.48;
      drawPendulum(ctx, {
        x: width * 0.5,
        y: pY,
        scale: pScale * scaleBase,
        time: nowSec,
        nightVision: true,
        jawOpen: state.pendulum.stage === 2 ? 0.35 : 0,
        eyeGlow: state.pendulum.stage === 0 ? 0.25 : 1.3,
        stage: state.pendulum.stage,
      });
    } else {
      // Empty swaying cables — BREACH WARNING!
      ctx.fillStyle = 'rgba(255, 90, 90, 0.85)';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!! SHAFT EMPTY — SEAL OVERHEAD VENT [E] !!', width * 0.5, height * 0.52);
    }
  }
  ctx.restore();

  // --- CRT SCANLINES, PHOSPHOR GRAIN & INTERFERENCE STATIC ---
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let y = 0; y < height; y += 3) {
    ctx.fillRect(0, y, width, 1);
  }

  // Rolling VHS tracking bar
  const trackY = (nowSec * 90) % height;
  ctx.fillStyle = 'rgba(180, 255, 190, 0.04)';
  ctx.fillRect(0, trackY, width, 24);

  // Heavy static interference on camera switch or animatronic movement!
  const staticPower = state.camStaticTimer > 0 ? Math.min(1, state.camStaticTimer * 2.2) : 0.09;
  const grainCount = state.camStaticTimer > 0 ? 220 : 48;
  for (let i = 0; i < grainCount; i++) {
    const gx = Math.random() * width;
    const gy = Math.random() * height;
    const gw = 10 + Math.random() * (state.camStaticTimer > 0 ? 180 : 50);
    const gh = 1 + Math.random() * (state.camStaticTimer > 0 ? 6 : 2);
    const alpha = Math.random() * staticPower * 0.55;
    ctx.fillStyle = `rgba(210, 240, 215, ${alpha})`;
    ctx.fillRect(gx, gy, gw, gh);
  }

  if (state.camStaticTimer > 0.25) {
    ctx.fillStyle = 'rgba(10, 14, 11, 0.72)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#c8f5cd';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SIGNAL INTERFERENCE — VIDEO FEED LOST', width * 0.5, height * 0.5);
  }

  // Vignette + Corner Rec / Timestamp Overlay
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.34,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.74
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // Camera viewfinder corner brackets
  ctx.strokeStyle = 'rgba(190, 240, 195, 0.55)';
  ctx.lineWidth = 2;
  const m = 24;
  const bl = 26;
  ctx.beginPath();
  ctx.moveTo(m, m + bl);
  ctx.lineTo(m, m);
  ctx.lineTo(m + bl, m);
  ctx.moveTo(width - m - bl, m);
  ctx.lineTo(width - m, m);
  ctx.lineTo(width - m, m + bl);
  ctx.moveTo(m, height - m - bl);
  ctx.lineTo(m, height - m);
  ctx.lineTo(m + bl, height - m);
  ctx.moveTo(width - m - bl, height - m);
  ctx.lineTo(width - m, height - m);
  ctx.lineTo(width - m, height - m - bl);
  ctx.stroke();

  // REC dot, Room Name & VHS Timestamp (grouped top-left, clear of center briefing & bottom-left power HUD)
  ctx.textAlign = 'left';
  if (Math.floor(nowSec * 2) % 2 === 0) {
    ctx.fillStyle = '#ff4444';
    ctx.beginPath();
    ctx.arc(44, 46, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#d7f7da';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`REC ${camDef.shortLabel} — ${camDef.name}`, 58, 51);
  ctx.fillStyle = 'rgba(185, 230, 190, 0.72)';
  ctx.font = '11px monospace';
  ctx.fillText(camDef.subtitle, 58, 69);
  ctx.fillStyle = 'rgba(210, 245, 215, 0.82)';
  ctx.font = '12px monospace';
  ctx.fillText(formatVHSTimestamp(state.elapsedSeconds), 58, 88);
}
