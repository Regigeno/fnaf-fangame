import { VIEW_H, VIEW_W } from "../config";

let noiseTiles: HTMLCanvasElement[] = [];

function makeNoiseTile(size: number, alpha: number) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = Math.random() * alpha * 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function initFx() {
  if (noiseTiles.length) return;
  for (let i = 0; i < 6; i++) noiseTiles.push(makeNoiseTile(256, 0.55));
}

export function drawNoise(ctx: CanvasRenderingContext2D, alpha: number, scale = 1) {
  if (!noiseTiles.length) return;
  const tile = noiseTiles[(Math.random() * noiseTiles.length) | 0];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = "overlay";
  const w = tile.width * scale;
  const h = tile.height * scale;
  for (let y = -h; y < VIEW_H + h; y += h) {
    for (let x = -w; x < VIEW_W + w; x += w) {
      ctx.drawImage(tile, x + Math.random() * 8, y + Math.random() * 8, w, h);
    }
  }
  ctx.restore();
}

export function drawScanlines(ctx: CanvasRenderingContext2D, alpha = 0.16, spacing = 3) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#000";
  for (let y = 0; y < VIEW_H; y += spacing) ctx.fillRect(0, y, VIEW_W, 1);
  ctx.restore();
}

export function drawVignette(ctx: CanvasRenderingContext2D, strength = 1) {
  const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.24, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.86);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.6, `rgba(0,0,0,${0.32 * strength})`);
  g.addColorStop(1, `rgba(0,0,0,${0.86 * strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 1,
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.45, color.replace(/[\d.]+\)$/, "0.28)"));
  g.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** Horizontal slice glitch, used during camera switches and scares. */
export function drawGlitch(ctx: CanvasRenderingContext2D, amount: number) {
  if (amount <= 0) return;
  const slices = 3 + Math.floor(amount * 8);
  ctx.save();
  for (let i = 0; i < slices; i++) {
    const y = Math.random() * VIEW_H;
    const h = 4 + Math.random() * 26 * amount;
    const dx = (Math.random() - 0.5) * 46 * amount;
    ctx.globalAlpha = 0.5 + Math.random() * 0.4;
    try {
      ctx.drawImage(ctx.canvas, 0, y, VIEW_W, h, dx, y, VIEW_W, h);
    } catch {
      /* tainted canvas is impossible here, but never crash the frame */
    }
  }
  ctx.restore();
}

export function drawTapeDamage(ctx: CanvasRenderingContext2D, t: number) {
  // A rolling brightness band, like a worn VHS tape.
  const y = ((t * 90) % (VIEW_H + 200)) - 100;
  const g = ctx.createLinearGradient(0, y, 0, y + 120);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.5, "rgba(255,255,255,0.045)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, y, VIEW_W, 120);
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function textGlow(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  blur = 14,
) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.fillText(text, x, y);
  ctx.restore();
}
