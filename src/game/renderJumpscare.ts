import { clamp, drawBellow, drawGrain, drawKeeper, drawMur, drawScanlines, drawStatic } from './art';
import type { AnimatronicId } from './types';

export function renderJumpscare(
  ctx: CanvasRenderingContext2D,
  who: AnimatronicId,
  timer: number,
  w: number,
  h: number,
  reducedFlashing: boolean,
): void {
  const p = clamp(timer / 1.15, 0, 1);
  const shake = reducedFlashing ? 0 : (1 - p) * 24 + 8;
  const dx = (Math.random() - 0.5) * shake;
  const dy = (Math.random() - 0.5) * shake;
  ctx.save();
  ctx.translate(dx, dy);
  ctx.fillStyle = p < 0.08 && !reducedFlashing ? '#d8e5dc' : '#020303';
  ctx.fillRect(-40, -40, w + 80, h + 80);

  const scale = Math.min(w / 1280, h / 720);
  const lunge = 1 + p * 0.22;
  const jitter = reducedFlashing ? 0 : Math.sin(timer * 170) * 0.05;
  ctx.save();
  ctx.translate(w / 2, 0);
  ctx.rotate(jitter);
  if (who === 'keeper') {
    ctx.translate(0, h * 1.08);
    drawKeeper(ctx, 0, 0, 1.55 * scale * lunge, timer, { light: 1, glow: 1.5, attack: 1 });
  } else if (who === 'mur') {
    ctx.translate(0, h * 1.06);
    drawMur(ctx, 0, 0, 2.05 * scale * lunge, timer, { light: 1, glow: 1.5, attack: 1 });
  } else {
    ctx.translate(0, h * 1.12);
    drawBellow(ctx, 0, 0, 1.72 * scale * lunge, timer, { light: 1, glow: 1.5, attack: 1 });
  }
  ctx.restore();

  if (!reducedFlashing) {
    drawStatic(ctx, w, h, 0.35 + p * 0.35, timer);
    drawGrain(ctx, w, h, 0.16, timer);
  }
  drawScanlines(ctx, w, h, 0.25);
  ctx.restore();
}