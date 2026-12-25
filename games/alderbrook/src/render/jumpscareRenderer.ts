import { JumpscareState } from '../game/types';
import { drawEclipse, drawOrion, drawPendulum, drawVesper } from './animatronics';

export function renderJumpscare(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  jumpscare: JumpscareState,
  nowSec: number
): void {
  const t = Math.min(1, jumpscare.elapsed / jumpscare.duration);
  const lunge = 1 - Math.pow(1 - Math.min(1, t * 2.8), 3);

  // Violent strobe & dark vignette backdrop
  const strobe = Math.sin(jumpscare.elapsed * 58) > 0.35;
  ctx.fillStyle = strobe
    ? jumpscare.attacker === 'eclipse'
      ? '#1a1204'
      : '#1c0608'
    : '#040407';
  ctx.fillRect(0, 0, width, height);

  // Violent camera shake
  const shakeAmp = (1 - t * 0.35) * 34;
  const shakeX = (Math.random() - 0.5) * 2 * shakeAmp;
  const shakeY = (Math.random() - 0.5) * 2 * shakeAmp;

  const baseScale = (Math.min(width, height) / 360) * (1.15 + lunge * 1.35);
  const cx = width * 0.5 + shakeX;
  const cy = height * 0.56 + shakeY + (1 - lunge) * 140;

  ctx.save();
  // Harsh spotlight from below
  const spot = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(width, height) * 0.62);
  spot.addColorStop(
    0,
    jumpscare.attacker === 'eclipse'
      ? 'rgba(255, 195, 70, 0.38)'
      : 'rgba(255, 85, 45, 0.35)'
  );
  spot.addColorStop(1, 'rgba(0, 0, 0, 0.94)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, width, height);

  const jaw = 0.65 + Math.abs(Math.sin(jumpscare.elapsed * 28)) * 0.35;

  if (jumpscare.attacker === 'orion') {
    drawOrion(ctx, {
      x: cx,
      y: cy,
      scale: baseScale,
      time: nowSec,
      jawOpen: jaw,
      eyeGlow: 1.5,
      headTilt: Math.sin(jumpscare.elapsed * 24) * 0.14,
      pose: 'jumpscare',
    });
  } else if (jumpscare.attacker === 'vesper') {
    drawVesper(ctx, {
      x: cx,
      y: cy,
      scale: baseScale,
      time: nowSec,
      jawOpen: jaw,
      eyeGlow: 1.5,
      headTilt: Math.sin(jumpscare.elapsed * 30) * 0.18,
      pose: 'jumpscare',
    });
  } else if (jumpscare.attacker === 'pendulum') {
    // Drops from top of screen!
    const dropY = height * (0.18 + lunge * 0.38) + shakeY;
    drawPendulum(ctx, {
      x: cx,
      y: dropY,
      scale: baseScale * 1.05,
      time: nowSec,
      jawOpen: jaw,
      eyeGlow: 1.5,
      stage: 3,
      pose: 'jumpscare',
    });
  } else {
    drawEclipse(ctx, {
      x: cx,
      y: cy,
      scale: baseScale * 1.2,
      time: nowSec,
      jawOpen: 0.95,
      eyeGlow: 1.5,
      pose: 'jumpscare',
    });
  }

  // CRT signal tear bars & static scanlines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 14; i++) {
    const sy = Math.random() * height;
    ctx.fillRect(0, sy, width, 2 + Math.random() * 5);
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 2);
  }

  ctx.restore();
}
