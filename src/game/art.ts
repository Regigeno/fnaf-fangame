export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function rgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export interface SpriteOptions {
  /** 0..1 overall brightness multiplier. */
  light?: number;
  /** Glowing eyes/lure intensity. */
  glow?: number;
  /** Extra menace: wider jaw / leaning in. */
  attack?: number;
  /** Flip horizontally. */
  flip?: boolean;
  /** Monochrome camera tint. */
  camera?: boolean;
}

function eye(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, glow: number, color = '#ffd27a'): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 18 * glow;
  ctx.fillStyle = rgba(color, 0.35 + 0.65 * glow);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Old Wick: a tall brass lighthouse keeper with a lantern for a head. */
export function drawKeeper(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  opts: SpriteOptions = {},
): void {
  const light = opts.light ?? 1;
  const glow = opts.glow ?? 1;
  const attack = opts.attack ?? 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(opts.flip ? -scale : scale, scale);
  const sway = Math.sin(t * 1.3) * 0.02;
  ctx.rotate(sway);
  ctx.globalAlpha = clamp(light, 0.05, 1);

  const body = opts.camera ? '#26312c' : '#14212a';
  const coat = opts.camera ? '#1b2420' : '#0d1720';
  const brass = opts.camera ? '#59615a' : '#7d6336';
  const dark = opts.camera ? '#101613' : '#080d12';

  // Legs
  ctx.fillStyle = dark;
  ctx.fillRect(-34, -96, 24, 96);
  ctx.fillRect(10, -96, 24, 96);
  ctx.fillStyle = rgba(brass, 0.4);
  ctx.fillRect(-36, -12, 28, 12);
  ctx.fillRect(8, -12, 28, 12);

  // Long coat
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-58, -250);
  ctx.lineTo(58, -250);
  ctx.lineTo(74, -80);
  ctx.quadraticCurveTo(0, -58, -74, -80);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(brass, 0.35);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -244);
  ctx.lineTo(0, -76);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = brass;
    ctx.beginPath();
    ctx.arc(10, -215 + i * 34, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arms, long and jointed
  const reach = 20 + attack * 40;
  ctx.strokeStyle = body;
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-52, -228);
  ctx.lineTo(-84 - reach * 0.3, -160);
  ctx.lineTo(-76 - reach * 0.5, -86 + attack * 20);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(52, -228);
  ctx.lineTo(84 + reach * 0.3, -160);
  ctx.lineTo(76 + reach * 0.5, -86 + attack * 20);
  ctx.stroke();
  ctx.strokeStyle = rgba(brass, 0.7);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-76 - reach * 0.5, -86 + attack * 20);
  ctx.lineTo(-70 - reach * 0.5, -58 + attack * 20);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(76 + reach * 0.5, -86 + attack * 20);
  ctx.lineTo(70 + reach * 0.5, -58 + attack * 20);
  ctx.stroke();

  // Neck
  ctx.fillStyle = brass;
  ctx.fillRect(-16, -272, 32, 24);

  // Lantern head
  const headY = -326;
  ctx.fillStyle = dark;
  roundRect(ctx, -52, headY - 44, 104, 100, 14);
  ctx.fill();
  ctx.strokeStyle = brass;
  ctx.lineWidth = 7;
  roundRect(ctx, -52, headY - 44, 104, 100, 14);
  ctx.stroke();
  ctx.fillStyle = rgba(brass, 0.85);
  ctx.fillRect(-60, headY - 52, 120, 12);
  ctx.fillRect(-60, headY + 48, 120, 12);
  ctx.beginPath();
  ctx.arc(0, headY - 58, 16, Math.PI, 0);
  ctx.stroke();

  const flicker = 0.82 + Math.sin(t * 17) * 0.1 + Math.sin(t * 7.3) * 0.08;
  const inner = ctx.createRadialGradient(0, headY, 4, 0, headY, 54);
  inner.addColorStop(0, rgba('#ffb347', 0.75 * flicker * glow));
  inner.addColorStop(0.6, rgba('#ff8c32', 0.3 * flicker * glow));
  inner.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = inner;
  ctx.fillRect(-54, headY - 46, 108, 96);

  ctx.strokeStyle = rgba(brass, 0.9);
  ctx.lineWidth = 5;
  for (const bx of [-30, 0, 30]) {
    ctx.beginPath();
    ctx.moveTo(bx, headY - 42);
    ctx.lineTo(bx, headY + 46);
    ctx.stroke();
  }

  eye(ctx, 0, headY + 2, 9 + attack * 5, glow, '#ffd27a');
  if (attack > 0.1) {
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath();
    ctx.ellipse(0, headY + 26, 26 * attack, 12 * attack, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Mur: a hunched anglerfish animatronic that lives in the ductwork. */
export function drawMur(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  opts: SpriteOptions = {},
): void {
  const light = opts.light ?? 1;
  const glow = opts.glow ?? 1;
  const attack = opts.attack ?? 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(opts.flip ? -scale : scale, scale);
  ctx.globalAlpha = clamp(light, 0.05, 1);
  const twitch = Math.sin(t * 23) * 0.03 + Math.sin(t * 5) * 0.02;
  ctx.rotate(twitch);

  const skin = opts.camera ? '#2c3630' : '#173033';
  const belly = opts.camera ? '#3c453f' : '#265055';
  const fin = opts.camera ? '#222a26' : '#10252a';

  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-110, -80);
  ctx.quadraticCurveTo(-180, -120, -150, -30);
  ctx.quadraticCurveTo(-120, -60, -90, -30);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(100, -90);
  ctx.quadraticCurveTo(170, -140, 150, -36);
  ctx.quadraticCurveTo(120, -66, 86, -34);
  ctx.fill();

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, -92, 112, 92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(18, -66, 76, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lure
  ctx.strokeStyle = fin;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(30, -158);
  ctx.quadraticCurveTo(60, -220, 84, -196 + Math.sin(t * 3) * 8);
  ctx.stroke();
  eye(ctx, 84, -196 + Math.sin(t * 3) * 8, 11, glow, '#8ff5e6');

  // Jaw
  const jaw = 0.25 + attack * 0.9 + Math.sin(t * 2.1) * 0.06;
  ctx.save();
  ctx.translate(-12, -110);
  ctx.rotate(jaw * 0.35);
  ctx.fillStyle = opts.camera ? '#141a17' : '#060d10';
  ctx.beginPath();
  ctx.ellipse(0, 16, 90, 40 + attack * 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9d6c9';
  for (let i = 0; i < 7; i++) {
    const tx = -66 + i * 22;
    ctx.beginPath();
    ctx.moveTo(tx, -4);
    ctx.lineTo(tx + 10, -4);
    ctx.lineTo(tx + 5, 12 + (i % 2) * 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  eye(ctx, -36, -132, 8 + attack * 5, glow, '#d8fff4');
  eye(ctx, 32, -136, 8 + attack * 5, glow, '#d8fff4');
  ctx.restore();
}

/** Bellow: an old deep-sea diving suit with a pressure-gauge chest. */
export function drawBellow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  opts: SpriteOptions = {},
): void {
  const light = opts.light ?? 1;
  const glow = opts.glow ?? 1;
  const attack = opts.attack ?? 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(opts.flip ? -scale : scale, scale);
  ctx.globalAlpha = clamp(light, 0.05, 1);
  ctx.rotate(Math.sin(t * 0.9) * 0.015);

  const suit = opts.camera ? '#39413b' : '#3d4a3a';
  const suitDark = opts.camera ? '#202620' : '#232d22';
  const copper = opts.camera ? '#5d6157' : '#8a5a2b';
  const glass = opts.camera ? '#121814' : '#071316';

  ctx.fillStyle = suitDark;
  roundRect(ctx, -74, -210, 148, 170, 46);
  ctx.fill();
  ctx.fillStyle = suit;
  roundRect(ctx, -62, -200, 124, 146, 38);
  ctx.fill();
  ctx.strokeStyle = rgba(copper, 0.6);
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-58, -176 + i * 30);
    ctx.lineTo(58, -176 + i * 30);
    ctx.stroke();
  }

  // Arms
  ctx.strokeStyle = suitDark;
  ctx.lineWidth = 40;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-62, -172);
  ctx.lineTo(-104 - attack * 20, -104);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(62, -172);
  ctx.lineTo(104 + attack * 20, -104);
  ctx.stroke();
  ctx.fillStyle = copper;
  ctx.beginPath();
  ctx.arc(-104 - attack * 20, -96, 22, 0, Math.PI * 2);
  ctx.arc(104 + attack * 20, -96, 22, 0, Math.PI * 2);
  ctx.fill();

  // Legs and lead boots
  ctx.fillStyle = suitDark;
  ctx.fillRect(-58, -54, 44, 54);
  ctx.fillRect(14, -54, 44, 54);
  ctx.fillStyle = copper;
  roundRect(ctx, -70, -22, 58, 22, 8);
  ctx.fill();
  roundRect(ctx, 12, -22, 58, 22, 8);
  ctx.fill();

  // Chest gauge
  ctx.fillStyle = copper;
  ctx.beginPath();
  ctx.arc(0, -136, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8d2b8';
  ctx.beginPath();
  ctx.arc(0, -136, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 3;
  const needle = -2.2 + (Math.sin(t * 0.7) * 0.5 + 0.5) * 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -136);
  ctx.lineTo(Math.cos(needle) * 16, -136 + Math.sin(needle) * 16);
  ctx.stroke();

  // Helmet
  ctx.fillStyle = copper;
  ctx.beginPath();
  ctx.arc(0, -248, 66, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = suitDark;
  ctx.beginPath();
  ctx.arc(0, -248, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(0, -248, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba(copper, 0.8);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, -248, 48, 0, Math.PI * 2);
  ctx.stroke();
  for (const bx of [-44, 44]) {
    ctx.fillStyle = copper;
    ctx.beginPath();
    ctx.arc(bx, -248, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  eye(ctx, -14, -252, 7 + attack * 4, glow, '#ff9d5c');
  eye(ctx, 14, -252, 7 + attack * 4, glow, '#ff9d5c');
  if (attack > 0.1) {
    ctx.strokeStyle = '#d8c9a8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -232, 20 * attack, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
  t: number,
): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'overlay';
  const size = 160;
  const off = Math.floor(t * 60) % size;
  for (let y = -off; y < h; y += size) {
    for (let x = -off; x < w; x += size) {
      const shade = Math.floor(Math.random() * 255);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x, y, size, size);
      ctx.globalAlpha = alpha * 0.4;
      ctx.fillStyle = shade > 128 ? '#fff' : '#000';
      ctx.fillRect(x + ((shade * 7) % size), y + ((shade * 13) % size), 2, 2);
      ctx.globalAlpha = alpha;
    }
  }
  ctx.restore();
}

export function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.65): void {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.35})`);
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function drawScanlines(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 0.16): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#000';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 2);
  ctx.restore();
}

export function drawStatic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  amount: number,
  t: number,
): void {
  if (amount <= 0) return;
  ctx.save();
  const bands = Math.floor(8 + amount * 30);
  for (let i = 0; i < bands; i++) {
    const y = Math.random() * h;
    const bh = 1 + Math.random() * (4 + amount * 24);
    ctx.globalAlpha = amount * (0.05 + Math.random() * 0.2);
    ctx.fillStyle = Math.random() > 0.5 ? '#dff5ea' : '#000';
    ctx.fillRect(0, y, w, bh);
  }
  ctx.globalAlpha = amount * 0.12;
  const size = 90;
  const off = Math.floor(t * 90) % size;
  for (let y = -off; y < h; y += size) {
    for (let x = -off; x < w; x += size) {
      const shade = Math.floor(Math.random() * 255);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x, y, size, size);
    }
  }
  ctx.restore();
}