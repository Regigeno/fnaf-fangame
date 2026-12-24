/**
 * MIDNIGHT MENAGERIE — procedural art module.
 * Everything is drawn with Canvas 2D at runtime: the office, eight camera
 * rooms, four animatronics, CCTV effects and jumpscare close-ups.
 * The style leans on darkness, grain and glow rather than fine detail.
 */

export const W = 1280;
export const H = 720;

export type Who = 'vesper' | 'brass' | 'maestro' | 'pip';

export const EYE_COLOR: Record<Who, string> = {
  vesper: '#cfa9ff',
  brass: '#ffb347',
  maestro: '#bfe3ff',
  pip: '#7dffa9',
};

export interface Occupant {
  who: Who;
  x: number;
  y: number;
  s: number;
  hanging?: boolean;
}

// ------------------------------------------------------------------ helpers

export function text(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'left',
): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

export function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 0.8,
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Two glowing eyes with soft halos. */
export function eyes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spread: number,
  size: number,
  color: string,
  intensity = 1,
): void {
  glow(ctx, x - spread, y, size * 6, color, 0.28 * intensity);
  glow(ctx, x + spread, y, size * 6, color, 0.28 * intensity);
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12 * intensity;
  ctx.beginPath();
  ctx.arc(x - spread, y, size, 0, Math.PI * 2);
  ctx.arc(x + spread, y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function vignette(
  ctx: CanvasRenderingContext2D,
  strength = 0.85,
  color = 'rgba(0,0,0,',
): void {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.82);
  g.addColorStop(0, color + '0)');
  g.addColorStop(1, color + strength + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** Animated film grain: a small noise canvas redrawn each call. */
export class Grain {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private img: ImageData;

  constructor(size = 180) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = size;
    this.canvas.height = Math.round((size * H) / W);
    const c = this.canvas.getContext('2d');
    if (!c) throw new Error('no 2d context');
    this.ctx = c;
    this.img = this.ctx.createImageData(this.canvas.width, this.canvas.height);
  }

  draw(ctx: CanvasRenderingContext2D, alpha: number): void {
    const d = this.img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    this.ctx.putImageData(this.img, 0, 0);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'overlay';
    ctx.drawImage(this.canvas, 0, 0, W, H);
    ctx.restore();
  }
}

export function scanlines(ctx: CanvasRenderingContext2D, alpha = 0.1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#000';
  for (let y = 0; y < H; y += 4) {
    ctx.fillRect(0, y, W, 2);
  }
  ctx.restore();
}

/** Rolling bright band that sweeps the CRT monitor. */
export function crtRoll(ctx: CanvasRenderingContext2D, t: number): void {
  const y = ((t * 90) % (H + 260)) - 130;
  const g = ctx.createLinearGradient(0, y, 0, y + 130);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.045)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y, W, 130);
}

// ------------------------------------------------------- animatronic figures

const BODY = '#08080b';
const BODY_EDGE = 'rgba(180,170,200,0.16)';

function rim(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = BODY_EDGE;
  ctx.lineWidth = 2;
}

/**
 * Full-figure silhouette. (x, y) is the feet center; h is total height.
 * `sway` adds an idle motion; `hanging` draws Pip dangling from strings.
 */
export function drawFigure(
  ctx: CanvasRenderingContext2D,
  who: Who,
  x: number,
  y: number,
  h: number,
  t: number,
  opts: { intensity?: number; hanging?: boolean } = {},
): void {
  const k = h / 100; // unit scale
  const inten = opts.intensity ?? 1;
  const sway = Math.sin(t * 0.9 + x * 0.01) * 2 * k;
  ctx.save();
  ctx.translate(x + sway, y);

  if (who === 'vesper') {
    // headdress + veil
    ctx.fillStyle = BODY;
    ctx.beginPath();
    ctx.ellipse(0, -92 * k, 15 * k, 13 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-14 * k, -88 * k);
    ctx.quadraticCurveTo(-30 * k, -60 * k, -22 * k, -20 * k);
    ctx.lineTo(22 * k, -20 * k);
    ctx.quadraticCurveTo(30 * k, -60 * k, 14 * k, -88 * k);
    ctx.fill();
    // shoulders + shawl
    ctx.beginPath();
    ctx.moveTo(-34 * k, -66 * k);
    ctx.quadraticCurveTo(0, -78 * k, 34 * k, -66 * k);
    ctx.lineTo(40 * k, -30 * k);
    ctx.lineTo(-40 * k, -30 * k);
    ctx.fill();
    // dress tapering to floor
    ctx.beginPath();
    ctx.moveTo(-40 * k, -32 * k);
    ctx.quadraticCurveTo(-30 * k, -8 * k, -26 * k, 0);
    ctx.lineTo(26 * k, 0);
    ctx.quadraticCurveTo(30 * k, -8 * k, 40 * k, -32 * k);
    ctx.fill();
    rim(ctx);
    ctx.beginPath();
    ctx.moveTo(-34 * k, -66 * k);
    ctx.quadraticCurveTo(0, -78 * k, 34 * k, -66 * k);
    ctx.stroke();
    // hands cradling the crystal ball
    ctx.beginPath();
    ctx.ellipse(0, -40 * k, 9 * k, 9 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    const pulse = 0.55 + 0.2 * Math.sin(t * 2.1);
    glow(ctx, 0, -40 * k, 16 * k, 'rgba(64,224,208,0.85)', pulse * inten);
    ctx.fillStyle = 'rgba(120,255,235,0.75)';
    ctx.beginPath();
    ctx.arc(0, -40 * k, 5.5 * k, 0, Math.PI * 2);
    ctx.fill();
    eyes(ctx, 0, -92 * k, 5.5 * k, 2.6 * k, EYE_COLOR.vesper, inten);
  } else if (who === 'brass') {
    // shako hat with plume
    ctx.fillStyle = BODY;
    ctx.fillRect(-11 * k, -112 * k, 22 * k, 16 * k);
    ctx.beginPath();
    ctx.moveTo(-11 * k, -112 * k);
    ctx.quadraticCurveTo(0, -128 * k, 11 * k, -112 * k);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -120 * k);
    ctx.quadraticCurveTo(14 * k, -132 * k, 20 * k, -118 * k);
    ctx.quadraticCurveTo(8 * k, -122 * k, 0, -116 * k);
    ctx.fill();
    // visor
    ctx.fillRect(-9 * k, -96 * k, 18 * k, 3 * k);
    // cylindrical torso with epaulettes
    ctx.beginPath();
    ctx.moveTo(-20 * k, -92 * k);
    ctx.lineTo(20 * k, -92 * k);
    ctx.quadraticCurveTo(26 * k, -50 * k, 20 * k, -18 * k);
    ctx.lineTo(-20 * k, -18 * k);
    ctx.quadraticCurveTo(-26 * k, -50 * k, -20 * k, -92 * k);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-24 * k, -88 * k, 8 * k, 6 * k, -0.4, 0, Math.PI * 2);
    ctx.ellipse(24 * k, -88 * k, 8 * k, 6 * k, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // legs
    ctx.fillRect(-14 * k, -18 * k, 9 * k, 18 * k);
    ctx.fillRect(5 * k, -18 * k, 9 * k, 18 * k);
    // drum at the waist
    ctx.beginPath();
    ctx.ellipse(0, -34 * k, 15 * k, 11 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    rim(ctx);
    ctx.beginPath();
    ctx.ellipse(0, -34 * k, 15 * k, 11 * k, 0, 0, Math.PI * 2);
    ctx.stroke();
    // drumsticks
    ctx.strokeStyle = BODY;
    ctx.lineWidth = 2.5 * k;
    ctx.beginPath();
    ctx.moveTo(10 * k, -46 * k);
    ctx.lineTo(22 * k, -52 * k + Math.sin(t * 6) * 2 * k);
    ctx.moveTo(-10 * k, -46 * k);
    ctx.lineTo(-22 * k, -52 * k - Math.sin(t * 6) * 2 * k);
    ctx.stroke();
    eyes(ctx, 0, -98 * k, 5 * k, 2.4 * k, EYE_COLOR.brass, inten);
  } else if (who === 'maestro') {
    // long pale-ish head, high collar
    ctx.fillStyle = BODY;
    ctx.beginPath();
    ctx.ellipse(0, -96 * k, 9 * k, 13 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    // wild conductor hair
    ctx.beginPath();
    ctx.moveTo(-9 * k, -100 * k);
    ctx.quadraticCurveTo(-20 * k, -118 * k, -4 * k, -114 * k);
    ctx.quadraticCurveTo(0, -126 * k, 5 * k, -113 * k);
    ctx.quadraticCurveTo(20 * k, -118 * k, 9 * k, -100 * k);
    ctx.fill();
    // tailcoat
    ctx.beginPath();
    ctx.moveTo(-16 * k, -84 * k);
    ctx.quadraticCurveTo(0, -90 * k, 16 * k, -84 * k);
    ctx.lineTo(22 * k, -40 * k);
    ctx.lineTo(14 * k, -36 * k);
    ctx.lineTo(18 * k, 0);
    ctx.lineTo(-18 * k, 0);
    ctx.lineTo(-14 * k, -36 * k);
    ctx.lineTo(-22 * k, -40 * k);
    ctx.fill();
    // faint white bowtie
    ctx.fillStyle = 'rgba(230,230,240,0.5)';
    ctx.beginPath();
    ctx.moveTo(-6 * k, -84 * k);
    ctx.lineTo(0, -81 * k);
    ctx.lineTo(6 * k, -84 * k);
    ctx.lineTo(0, -78 * k);
    ctx.fill();
    ctx.fillStyle = BODY;
    // raised baton arm — beats with his tempo
    const beat = Math.sin(t * 5) * 10 * k;
    ctx.strokeStyle = BODY;
    ctx.lineWidth = 5 * k;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(14 * k, -78 * k);
    ctx.lineTo(30 * k, -96 * k - beat);
    ctx.stroke();
    ctx.lineWidth = 2 * k;
    ctx.strokeStyle = 'rgba(200,200,220,0.6)';
    ctx.beginPath();
    ctx.moveTo(30 * k, -96 * k - beat);
    ctx.lineTo(44 * k, -104 * k - beat);
    ctx.stroke();
    eyes(ctx, 0, -98 * k, 4.5 * k, 2.2 * k, EYE_COLOR.maestro, inten);
  } else {
    // PIP — small jester marionette
    const dangle = opts.hanging === true;
    const bob = dangle ? Math.sin(t * 1.7) * 3 * k : 0;
    ctx.translate(0, bob);
    if (dangle) {
      // strings from above
      ctx.strokeStyle = 'rgba(200,200,215,0.22)';
      ctx.lineWidth = 1;
      for (const sx of [-14, -5, 6, 15]) {
        ctx.beginPath();
        ctx.moveTo(sx * k, -H);
        ctx.lineTo(sx * k, -62 * k);
        ctx.stroke();
      }
    }
    // two-point jester hat with bells
    ctx.fillStyle = BODY;
    ctx.beginPath();
    ctx.moveTo(-10 * k, -60 * k);
    ctx.quadraticCurveTo(-26 * k, -74 * k, -18 * k, -80 * k);
    ctx.quadraticCurveTo(-10 * k, -70 * k, -6 * k, -64 * k);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10 * k, -60 * k);
    ctx.quadraticCurveTo(26 * k, -74 * k, 18 * k, -80 * k);
    ctx.quadraticCurveTo(10 * k, -70 * k, 6 * k, -64 * k);
    ctx.fill();
    for (const bx of [-18, 18]) {
      ctx.fillStyle = 'rgba(125,255,169,0.5)';
      ctx.beginPath();
      ctx.arc(bx * k, -80 * k, 2.4 * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = BODY;
    }
    // round head with wide grin
    ctx.beginPath();
    ctx.arc(0, -52 * k, 11 * k, 0, Math.PI * 2);
    ctx.fill();
    // grin — faintly luminous
    ctx.strokeStyle = 'rgba(125,255,169,0.35)';
    ctx.lineWidth = 1.6 * k;
    ctx.beginPath();
    ctx.arc(0, -52 * k, 7 * k, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // baggy body, pom-poms
    ctx.fillStyle = BODY;
    ctx.beginPath();
    ctx.moveTo(-13 * k, -42 * k);
    ctx.quadraticCurveTo(0, -46 * k, 13 * k, -42 * k);
    ctx.lineTo(10 * k, -14 * k);
    ctx.lineTo(-10 * k, -14 * k);
    ctx.fill();
    for (const px of [-9, 0, 9]) {
      ctx.fillStyle = 'rgba(200,200,215,0.14)';
      ctx.beginPath();
      ctx.arc(px * k, -28 * k, 2 * k, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = BODY;
    }
    // legs dangle or stand
    ctx.strokeStyle = BODY;
    ctx.lineWidth = 4.5 * k;
    ctx.lineCap = 'round';
    const legSwing = dangle ? Math.sin(t * 2.3) * 6 * k : 0;
    ctx.beginPath();
    ctx.moveTo(-5 * k, -14 * k);
    ctx.lineTo(-7 * k + legSwing, dangle ? 2 * k : 0);
    ctx.moveTo(5 * k, -14 * k);
    ctx.lineTo(7 * k - legSwing, dangle ? 2 * k : 0);
    ctx.stroke();
    // arms out
    ctx.beginPath();
    ctx.moveTo(-12 * k, -38 * k);
    ctx.lineTo(-22 * k, -30 * k + Math.sin(t * 3) * 2 * k);
    ctx.moveTo(12 * k, -38 * k);
    ctx.lineTo(22 * k, -30 * k - Math.sin(t * 3) * 2 * k);
    ctx.stroke();
    eyes(ctx, 0, -54 * k, 4 * k, 2 * k, EYE_COLOR.pip, inten);
  }
  ctx.restore();
}

// ------------------------------------------------------------------- rooms

export type RoomId =
  | 'stage'
  | 'workshop'
  | 'westhall'
  | 'foyer'
  | 'gallery'
  | 'easthall'
  | 'storage'
  | 'atrium';

export interface RoomSpec {
  id: RoomId;
  cam: number;
  name: string;
  spots: { x: number; y: number; s: number }[];
  draw: (ctx: CanvasRenderingContext2D, t: number, occ: Occupant[]) => void;
}

function placeOccupants(
  ctx: CanvasRenderingContext2D,
  t: number,
  occ: Occupant[],
  spots: { x: number; y: number; s: number }[],
): void {
  occ.forEach((o, i) => {
    const sp = spots[i % spots.length];
    drawFigure(ctx, o.who, sp.x, sp.y, sp.s, t, { hanging: o.hanging });
  });
}

function floorTiles(
  ctx: CanvasRenderingContext2D,
  y0: number,
  h: number,
  checker: boolean,
): void {
  for (let r = 0; r < 8; r++) {
    const ry = y0 + (h * r) / 8;
    const rh = h / 8 + 1;
    for (let c = 0; c < 16; c++) {
      const dark = (r + c) % 2 === 0;
      if (!checker && !dark) continue;
      ctx.fillStyle = dark ? 'rgba(8,8,12,0.7)' : 'rgba(38,36,44,0.5)';
      const persp = 0.4 + (r / 8) * 0.9;
      const cw = (W / 16) * persp;
      const cx = W / 2 + (c - 8) * cw;
      ctx.fillRect(cx, ry, cw + 1, rh);
    }
  }
}

function corridor(ctx: CanvasRenderingContext2D, t: number, sconce: boolean): void {
  // walls converging to a far door
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a0910');
  g.addColorStop(1, '#14121c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // far end door + arch
  ctx.fillStyle = '#050508';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 90, 300);
  ctx.lineTo(W / 2 - 90, 560);
  ctx.quadraticCurveTo(W / 2, 480, W / 2 + 90, 560);
  ctx.lineTo(W / 2 + 90, 300);
  ctx.fill();
  glow(ctx, W / 2, 430, 130, 'rgba(120,90,40,0.10)', 1);
  // perspective wall lines
  ctx.strokeStyle = 'rgba(120,110,140,0.10)';
  ctx.lineWidth = 2;
  for (const depth of [0, 1, 2]) {
    const inset = depth * 90 + 60;
    ctx.strokeRect(inset, 80 + depth * 40, W - inset * 2, 560 - depth * 60);
  }
  // arches
  for (const ax of [200, W - 200]) {
    ctx.strokeStyle = 'rgba(150,130,110,0.12)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(ax - 70, 620);
    ctx.lineTo(ax - 70, 260);
    ctx.quadraticCurveTo(ax, 170, ax + 70, 260);
    ctx.lineTo(ax + 70, 620);
    ctx.stroke();
  }
  floorTiles(ctx, 560, 160, true);
  if (sconce) {
    for (const sx of [200, W - 200]) {
      const flick = 0.5 + 0.12 * Math.sin(t * 13 + sx);
      glow(ctx, sx, 250, 60, 'rgba(255,180,80,0.16)', flick);
    }
  }
}

function sheetLump(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.fillStyle = 'rgba(52,50,60,0.85)';
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w / 2, y - h * 0.7, x, y - h);
  ctx.quadraticCurveTo(x + w / 2, y - h * 0.7, x + w / 2, y);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,10,14,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export const ROOMS: Record<RoomId, RoomSpec> = {
  stage: {
    id: 'stage',
    cam: 1,
    name: 'SHOWROOM STAGE',
    spots: [
      { x: 640, y: 520, s: 300 },
      { x: 430, y: 540, s: 260 },
      { x: 800, y: 545, s: 240 },
    ],
    draw: (ctx, t, occ) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0c0810');
      g.addColorStop(1, '#050508');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // proscenium arch
      ctx.fillStyle = '#0d0a12';
      ctx.fillRect(0, 0, 190, H);
      ctx.fillRect(W - 190, 0, 190, H);
      ctx.fillRect(0, 0, W, 110);
      ctx.strokeStyle = 'rgba(180,140,80,0.14)';
      ctx.lineWidth = 6;
      ctx.strokeRect(190, 110, W - 380, H - 110);
      // curtain folds
      for (let i = 0; i < 14; i++) {
        const x = 210 + i * ((W - 420) / 14);
        const shade = i % 2 === 0 ? 'rgba(70,16,26,0.55)' : 'rgba(40,10,18,0.55)';
        ctx.fillStyle = shade;
        ctx.fillRect(x, 115, (W - 420) / 14, 330);
      }
      // stage floor
      ctx.fillStyle = '#0b0910';
      ctx.fillRect(150, 450, W - 300, 130);
      ctx.strokeStyle = 'rgba(140,120,90,0.10)';
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.moveTo(150 + i * 40, 450);
        ctx.lineTo(110 + i * 40, 580);
        ctx.stroke();
      }
      // podium
      ctx.fillStyle = '#0e0b14';
      ctx.beginPath();
      ctx.ellipse(640, 520, 150, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      // audience seat silhouettes
      ctx.fillStyle = 'rgba(5,5,8,0.96)';
      for (let i = 0; i < 10; i++) {
        const x = 60 + i * 130;
        ctx.fillRect(x, 620, 96, 100);
        ctx.beginPath();
        ctx.arc(x + 48, 622, 30, Math.PI, 0);
        ctx.fill();
      }
      // dim spotlights
      glow(ctx, 640, 200, 260, 'rgba(255,220,160,0.05)', 1);
      placeOccupants(ctx, t, occ, ROOMS.stage.spots);
    },
  },
  workshop: {
    id: 'workshop',
    cam: 2,
    name: 'FINCH WORKSHOP',
    spots: [
      { x: 560, y: 600, s: 290 },
      { x: 780, y: 610, s: 250 },
    ],
    draw: (ctx, t, occ) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0a0a0e');
      g.addColorStop(1, '#101018');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // tool wall
      ctx.strokeStyle = 'rgba(140,140,160,0.14)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const x = 90 + i * 150;
        ctx.beginPath();
        ctx.moveTo(x, 120);
        ctx.lineTo(x, 240);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, 150, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      // shelf of heads
      ctx.fillStyle = 'rgba(30,28,36,0.9)';
      ctx.fillRect(120, 270, 420, 14);
      for (let i = 0; i < 4; i++) {
        const hx = 170 + i * 105;
        ctx.fillStyle = '#0a0a0e';
        ctx.beginPath();
        ctx.arc(hx, 252, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(150,150,170,0.12)';
        ctx.stroke();
        // hollow eye pits
        ctx.fillStyle = 'rgba(0,0,0,0.9)';
        ctx.beginPath();
        ctx.arc(hx - 8, 248, 5, 0, Math.PI * 2);
        ctx.arc(hx + 8, 248, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // workbench
      ctx.fillStyle = '#14121a';
      ctx.fillRect(700, 420, 480, 26);
      ctx.fillRect(720, 446, 20, 200);
      ctx.fillRect(1140, 446, 20, 200);
      // scattered parts on bench
      ctx.fillStyle = '#0b0b10';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(740 + i * 75, 412, 9 + (i % 3) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // mannequin torsos on stands (Brass hides among these)
      for (const mx of [300, 640, 980]) {
        ctx.fillStyle = '#0a0a0f';
        ctx.beginPath();
        ctx.moveTo(mx - 34, 600);
        ctx.lineTo(mx - 26, 480);
        ctx.quadraticCurveTo(mx, 455, mx + 26, 480);
        ctx.lineTo(mx + 34, 600);
        ctx.fill();
        ctx.fillRect(mx - 5, 600, 10, 90);
        ctx.fillRect(mx - 26, 690, 52, 10);
      }
      // hanging bulb
      const flick = 0.6 + 0.25 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
      ctx.strokeStyle = 'rgba(120,120,130,0.3)';
      ctx.beginPath();
      ctx.moveTo(640, 0);
      ctx.lineTo(640, 130);
      ctx.stroke();
      glow(ctx, 640, 140, 150, 'rgba(255,200,120,0.20)', flick);
      placeOccupants(ctx, t, occ, ROOMS.workshop.spots);
    },
  },
  westhall: {
    id: 'westhall',
    cam: 3,
    name: 'WEST HALL',
    spots: [
      { x: 640, y: 560, s: 300 },
      { x: 460, y: 590, s: 250 },
    ],
    draw: (ctx, t, occ) => {
      corridor(ctx, t, true);
      // exit sign at far end
      const flick = Math.sin(t * 2.2) > -0.85 ? 1 : 0.2;
      ctx.fillStyle = `rgba(60,200,90,${0.5 * flick})`;
      ctx.font = "bold 22px 'Courier New', monospace";
      ctx.textAlign = 'center';
      ctx.fillText('EXIT', W / 2, 330);
      glow(ctx, W / 2, 322, 70, 'rgba(60,220,90,0.20)', flick);
      placeOccupants(ctx, t, occ, ROOMS.westhall.spots);
    },
  },
  foyer: {
    id: 'foyer',
    cam: 4,
    name: 'GRAND FOYER',
    spots: [
      { x: 640, y: 560, s: 300 },
      { x: 380, y: 600, s: 260 },
      { x: 330, y: 620, s: 250 },
    ],
    draw: (ctx, t, occ) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0b0912');
      g.addColorStop(1, '#060609');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // grand staircase
      ctx.fillStyle = '#100d16';
      for (let i = 0; i < 7; i++) {
        const y = 640 - i * 34;
        const w = 700 - i * 60;
        ctx.fillRect(W / 2 - w / 2, y, w, 34);
      }
      // banisters
      ctx.strokeStyle = 'rgba(170,140,90,0.16)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 360, 640);
      ctx.lineTo(W / 2 - 190, 410);
      ctx.moveTo(W / 2 + 360, 640);
      ctx.lineTo(W / 2 + 190, 410);
      ctx.stroke();
      // landing + portrait of Edmund Marlowe above
      ctx.fillStyle = '#0d0b12';
      ctx.fillRect(W / 2 - 150, 240, 300, 170);
      ctx.strokeStyle = 'rgba(190,160,90,0.25)';
      ctx.lineWidth = 5;
      ctx.strokeRect(W / 2 - 150, 240, 300, 170);
      // portrait silhouette (a stern man; the eyes catch light)
      ctx.fillStyle = '#07070c';
      ctx.beginPath();
      ctx.arc(W / 2, 320, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(W / 2 - 60, 350, 120, 60);
      const glint = 0.25 + 0.15 * Math.sin(t * 0.6);
      eyes(ctx, W / 2, 312, 14, 3, 'rgba(210,190,150,0.8)', glint);
      // chandelier
      ctx.strokeStyle = 'rgba(160,160,180,0.2)';
      ctx.beginPath();
      ctx.moveTo(W / 2, 0);
      ctx.lineTo(W / 2, 90);
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const cx = W / 2 + Math.cos(a) * 70;
        const cy = 120 + Math.sin(a) * 22;
        glow(ctx, cx, cy, 26, 'rgba(255,220,150,0.13)', 0.8);
        ctx.fillStyle = 'rgba(200,200,220,0.25)';
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // ticket booth
      ctx.fillStyle = '#0c0a12';
      ctx.fillRect(60, 430, 190, 260);
      ctx.fillStyle = 'rgba(90,70,40,0.18)';
      ctx.fillRect(85, 470, 140, 70);
      ctx.strokeStyle = 'rgba(170,140,90,0.2)';
      ctx.strokeRect(85, 470, 140, 70);
      placeOccupants(ctx, t, occ, ROOMS.foyer.spots);
    },
  },
  gallery: {
    id: 'gallery',
    cam: 5,
    name: 'EAST GALLERY',
    spots: [
      { x: 700, y: 600, s: 280 },
      { x: 450, y: 610, s: 250 },
    ],
    draw: (ctx, t, occ) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#090a10');
      g.addColorStop(1, '#0c0d14');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // row of display cabinets
      for (let i = 0; i < 4; i++) {
        const x = 90 + i * 300;
        ctx.fillStyle = 'rgba(16,17,24,0.95)';
        ctx.fillRect(x, 260, 220, 340);
        ctx.strokeStyle = 'rgba(150,160,190,0.13)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, 260, 220, 340);
        // glass glare
        ctx.fillStyle = 'rgba(180,200,255,0.03)';
        ctx.beginPath();
        ctx.moveTo(x + 20, 580);
        ctx.lineTo(x + 120, 260);
        ctx.lineTo(x + 170, 260);
        ctx.lineTo(x + 70, 580);
        ctx.fill();
        // dim figure inside each
        if (i < 3) {
          ctx.fillStyle = '#06060a';
          ctx.beginPath();
          ctx.arc(x + 110, 350, 26, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(x + 78, 380, 64, 150);
          // hollow eyes
          ctx.fillStyle = 'rgba(0,0,0,1)';
          ctx.beginPath();
          ctx.arc(x + 101, 345, 6, 0, Math.PI * 2);
          ctx.arc(x + 119, 345, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Vesper's cabinet (rightmost) glows when she is home
      const home = occ.some((o) => o.who === 'vesper');
      if (!home) {
        const pulse = 0.5 + 0.3 * Math.sin(t * 1.4);
        glow(ctx, 1050, 430, 90, 'rgba(64,224,208,0.13)', pulse);
      }
      // plaque
      text(
        ctx,
        'THE SIBYL OF HOLLOW CREEK — c.1934',
        640,
        640,
        "16px 'Courier New', monospace",
        'rgba(190,180,150,0.35)',
        'center',
      );
      placeOccupants(ctx, t, occ, ROOMS.gallery.spots);
    },
  },
  easthall: {
    id: 'easthall',
    cam: 6,
    name: 'EAST HALL',
    spots: [
      { x: 640, y: 560, s: 300 },
      { x: 800, y: 590, s: 250 },
    ],
    draw: (ctx, t, occ) => {
      corridor(ctx, t, false);
      // portraits along the walls
      for (const [px, py, pw] of [
        [140, 200, 90],
        [1140, 200, 90],
        [260, 300, 70],
        [1020, 300, 70],
      ] as const) {
        ctx.fillStyle = '#0a0a10';
        ctx.fillRect(px - pw / 2, py - pw * 0.65, pw, pw * 1.3);
        ctx.strokeStyle = 'rgba(170,150,100,0.15)';
        ctx.strokeRect(px - pw / 2, py - pw * 0.65, pw, pw * 1.3);
        ctx.fillStyle = '#050508';
        ctx.beginPath();
        ctx.arc(px, py, pw * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      // mirror glint at the far end
      const glint = 0.3 + 0.2 * Math.sin(t * 0.8 + 2);
      glow(ctx, W / 2, 420, 80, 'rgba(190,210,255,0.10)', glint);
      placeOccupants(ctx, t, occ, ROOMS.easthall.spots);
    },
  },
  storage: {
    id: 'storage',
    cam: 7,
    name: 'STORAGE VAULT',
    spots: [
      { x: 700, y: 620, s: 260 },
      { x: 420, y: 630, s: 230 },
    ],
    draw: (ctx, t, occ) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#08080c');
      g.addColorStop(1, '#0e0e15');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // crate stacks
      ctx.fillStyle = '#100e14';
      for (const [cx, cy, cw, chh] of [
        [120, 560, 180, 160],
        [150, 440, 130, 120],
        [1060, 560, 200, 160],
        [1030, 450, 150, 110],
        [620, 600, 170, 120],
      ] as const) {
        ctx.fillRect(cx, cy, cw, chh);
        ctx.strokeStyle = 'rgba(150,130,100,0.10)';
        ctx.strokeRect(cx, cy, cw, chh);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + cw, cy + chh);
        ctx.moveTo(cx + cw, cy);
        ctx.lineTo(cx, cy + chh);
        ctx.stroke();
      }
      // stencilled crate label
      text(
        ctx,
        'FINCH — DO NOT WIND',
        700,
        655,
        "13px 'Courier New', monospace",
        'rgba(200,180,140,0.28)',
        'center',
      );
      // sheet-covered figures
      sheetLump(ctx, 420, 640, 220, 190);
      sheetLump(ctx, 900, 650, 260, 170);
      sheetLump(ctx, 560, 645, 150, 140);
      // one of the sheets is Pip-sized...
      // single hanging bulb, swaying
      const swayX = Math.sin(t * 0.9) * 26;
      ctx.strokeStyle = 'rgba(120,120,130,0.3)';
      ctx.beginPath();
      ctx.moveTo(640, 0);
      ctx.quadraticCurveTo(640 + swayX / 2, 80, 640 + swayX, 150);
      ctx.stroke();
      glow(ctx, 640 + swayX, 160, 170, 'rgba(255,190,110,0.16)', 0.8);
      placeOccupants(ctx, t, occ, ROOMS.storage.spots);
    },
  },
  atrium: {
    id: 'atrium',
    cam: 8,
    name: 'GLASS ATRIUM',
    spots: [
      { x: 640, y: 620, s: 240 },
      { x: 380, y: 630, s: 220 },
    ],
    draw: (ctx, t, occ) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0a0d16');
      g.addColorStop(0.55, '#0b0c12');
      g.addColorStop(1, '#07070c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // glass ceiling panes + moon
      ctx.strokeStyle = 'rgba(150,170,210,0.13)';
      ctx.lineWidth = 3;
      for (let i = 0; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo((i * W) / 8, 0);
        ctx.lineTo(W / 2 + (i - 4) * 60, 240);
        ctx.stroke();
      }
      for (const hy of [60, 140, 220]) {
        ctx.beginPath();
        ctx.moveTo(0, hy);
        ctx.lineTo(W, hy - hy * 0.15);
        ctx.stroke();
      }
      // moon
      glow(ctx, 880, 80, 90, 'rgba(200,215,255,0.20)', 1);
      ctx.fillStyle = 'rgba(220,228,255,0.75)';
      ctx.beginPath();
      ctx.arc(880, 80, 26, 0, Math.PI * 2);
      ctx.fill();
      // moonlight beam
      ctx.fillStyle = 'rgba(180,200,255,0.03)';
      ctx.beginPath();
      ctx.moveTo(820, 40);
      ctx.lineTo(940, 40);
      ctx.lineTo(640, 700);
      ctx.lineTo(420, 700);
      ctx.fill();
      // hanging marionettes — Pip hides among them
      const pip = occ.find((o) => o.who === 'pip');
      const dangleXs = [330, 470, 610, 750, 890];
      dangleXs.forEach((dx, i) => {
        if (pip && i === 1) return; // that one is Pip himself
        const sway = Math.sin(t * 0.8 + i * 1.7) * 8;
        ctx.strokeStyle = 'rgba(190,190,205,0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx, 0);
        ctx.lineTo(dx + sway, 210);
        ctx.stroke();
        // simple limp marionette silhouette
        ctx.save();
        ctx.translate(dx + sway, 210);
        ctx.fillStyle = 'rgba(8,8,12,0.92)';
        ctx.beginPath();
        ctx.arc(0, 10, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-12, 24);
        ctx.lineTo(12, 24);
        ctx.lineTo(8, 80);
        ctx.lineTo(-8, 80);
        ctx.fill();
        ctx.strokeStyle = 'rgba(8,8,12,0.92)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-8, 40);
        ctx.lineTo(-20, 66 + Math.sin(t + i) * 4);
        ctx.moveTo(8, 40);
        ctx.lineTo(20, 66 - Math.sin(t + i) * 4);
        ctx.moveTo(-5, 80);
        ctx.lineTo(-8, 112);
        ctx.moveTo(5, 80);
        ctx.lineTo(8, 112);
        ctx.stroke();
        ctx.restore();
      });
      // bench + dead plants
      ctx.fillStyle = '#0c0b12';
      ctx.fillRect(240, 600, 300, 18);
      ctx.fillRect(260, 618, 16, 60);
      ctx.fillRect(500, 618, 16, 60);
      for (const px of [820, 950, 1080]) {
        ctx.fillStyle = '#0a0910';
        ctx.beginPath();
        ctx.ellipse(px, 600, 34, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(60,70,50,0.3)';
        ctx.lineWidth = 2;
        for (let b = 0; b < 5; b++) {
          ctx.beginPath();
          ctx.moveTo(px, 585);
          ctx.quadraticCurveTo(px + (b - 2) * 14, 545, px + (b - 2) * 20, 530);
          ctx.stroke();
        }
      }
      // Pip dangling among his wooden brothers
      if (pip) {
        drawFigure(ctx, 'pip', 470, 340, 205, t, { hanging: true });
      }
      placeOccupants(ctx, t, occ.filter((o) => o.who !== 'pip'), ROOMS.atrium.spots);
    },
  },
};

// ------------------------------------------------------------------- office

export interface OfficeView {
  doorL: number; // 0 open .. 1 closed
  doorR: number;
  lightL: boolean;
  lightR: boolean;
  atLeftDoor: Who | null;
  atRightDoor: Who | null;
  powerOut: boolean;
  fanSpeed: number; // 1 normal, >1 easter egg
  hour: number; // 0..6
  posterVariant: 0 | 1; // 0 normal, 1 "IT WASN'T THE FIRE"
  pipInOffice: boolean;
  flicker: number; // 0..1 light stability
}

function drawDoorway(
  ctx: CanvasRenderingContext2D,
  side: 'left' | 'right',
  view: OfficeView,
  t: number,
): void {
  const x0 = side === 'left' ? 64 : 1000;
  const w = 216;
  const y0 = 74;
  const h = 560;
  const lit = side === 'left' ? view.lightL : view.lightR;
  const occupant = side === 'left' ? view.atLeftDoor : view.atRightDoor;

  // frame
  ctx.fillStyle = '#0c0b12';
  ctx.fillRect(x0 - 18, y0 - 18, w + 36, h + 18);
  ctx.strokeStyle = 'rgba(170,150,100,0.14)';
  ctx.lineWidth = 5;
  ctx.strokeRect(x0 - 18, y0 - 18, w + 36, h + 18);

  // hallway beyond
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, w, h);
  ctx.clip();
  if (lit && !view.powerOut) {
    const g = ctx.createLinearGradient(x0, y0, x0, y0 + h);
    g.addColorStop(0, '#3a3150');
    g.addColorStop(1, '#221c33');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, w, h);
    glow(ctx, x0 + w / 2, y0 + h / 2, 160, 'rgba(255,214,150,0.14)', 1);
    // receding wall lines
    ctx.strokeStyle = 'rgba(160,150,180,0.10)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.strokeRect(x0 + i * 26, y0 + i * 30, w - i * 52, h - i * 55);
    }
    // floor tiles
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 6; c++) {
        if ((r + c) % 2) continue;
        ctx.fillStyle = 'rgba(30,28,38,0.6)';
        ctx.fillRect(x0 + c * (w / 6), y0 + h - 90 + r * 18, w / 6, 18);
      }
    }
    if (occupant) {
      const flick = 0.85 + 0.15 * Math.sin(t * 17);
      drawFigure(ctx, occupant, x0 + w / 2, y0 + h - 40, 430, t, {
        intensity: flick,
      });
    }
  } else {
    ctx.fillStyle = '#030307';
    ctx.fillRect(x0, y0, w, h);
    if (occupant && !view.powerOut) {
      // eyes in the dark even when the light is off — if you look closely
      const ex = x0 + w / 2;
      const ey = y0 + 200;
      const fade = 0.35 + 0.15 * Math.sin(t * 1.3);
      eyes(ctx, ex, ey, 14, 3.2, EYE_COLOR[occupant], fade);
    }
    if (view.powerOut && occupant === 'vesper') {
      // her face flickers in the dead doorway during the blackout
      const flick = Math.sin(t * 11) > 0 ? 1 : 0.25;
      eyes(ctx, x0 + w / 2, y0 + 210, 16, 4, EYE_COLOR.vesper, flick);
      glow(ctx, x0 + w / 2, y0 + 250, 40, 'rgba(207,169,255,0.25)', flick * 0.7);
    }
  }
  ctx.restore();

  // the security door slab, sliding down
  const closed = side === 'left' ? view.doorL : view.doorR;
  if (closed > 0.001) {
    const slabH = h * closed;
    ctx.fillStyle = '#15131d';
    ctx.fillRect(x0, y0, w, slabH);
    // horizontal ribs
    ctx.strokeStyle = 'rgba(100,100,130,0.18)';
    ctx.lineWidth = 3;
    for (let yy = y0 + 24; yy < y0 + slabH - 8; yy += 34) {
      ctx.beginPath();
      ctx.moveTo(x0 + 8, yy);
      ctx.lineTo(x0 + w - 8, yy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(200,200,230,0.10)';
    ctx.strokeRect(x0 + 3, y0 + 3, w - 6, slabH - 6);
    // warning stripe at the leading edge
    ctx.fillStyle = 'rgba(200,170,60,0.25)';
    ctx.fillRect(x0, y0 + slabH - 12, w, 12);
  }
}

function drawFan(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number, speed: number): void {
  // desk fan — cage, blades, hum of better hours
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#101017';
  ctx.fillRect(-7, 20, 14, 46);
  ctx.beginPath();
  ctx.ellipse(0, 68, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // cage
  ctx.strokeStyle = 'rgba(150,150,170,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 40, Math.sin(a) * 40);
    ctx.lineTo(0, 0);
    ctx.stroke();
  }
  // blades
  const rot = t * (9 + speed * 9);
  ctx.fillStyle = 'rgba(70,72,90,0.85)';
  for (let i = 0; i < 3; i++) {
    const a = rot + (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 17, Math.sin(a) * 17, 15, 7, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#1a1a24';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawOffice(ctx: CanvasRenderingContext2D, view: OfficeView, t: number): void {
  // ambient office brightness (dim tungsten, unstable)
  let light = 1.25;
  if (view.powerOut) light = 0.06;
  else if (Math.random() < 0.006) view.flicker = 0.55;
  view.flicker = Math.min(1, view.flicker + 0.05);
  light *= 0.6 + 0.4 * view.flicker;

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(${26 * light + 4},${22 * light + 4},${32 * light + 5},1)`);
  g.addColorStop(0.6, `rgba(${18 * light + 3},${15 * light + 3},${22 * light + 4},1)`);
  g.addColorStop(1, `rgba(${10 * light + 2},${9 * light + 2},${13 * light + 3},1)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // ceiling lamp cone
  if (!view.powerOut) {
    glow(ctx, W / 2, 40, 420, 'rgba(255,214,150,0.05)', view.flicker);
  }

  // wainscoting
  ctx.fillStyle = `rgba(${13 * light},${11 * light},${17 * light},1)`;
  ctx.fillRect(0, 470, W, 90);
  ctx.strokeStyle = 'rgba(150,130,100,0.08)';
  ctx.lineWidth = 2;
  for (let x = 300; x < 1000; x += 60) {
    ctx.strokeRect(x, 486, 54, 60);
  }

  // ---- wall dressing -----------------------------------------------------
  // framed establishment poster
  ctx.fillStyle = '#0d0c13';
  ctx.fillRect(505, 120, 270, 190);
  ctx.strokeStyle = 'rgba(190,160,90,0.3)';
  ctx.lineWidth = 4;
  ctx.strokeRect(505, 120, 270, 190);
  if (view.posterVariant === 0) {
    text(ctx, "MARLOWE'S", 640, 175, "bold 34px Georgia, 'Times New Roman', serif", 'rgba(201,169,78,0.75)', 'center');
    text(ctx, 'MUSEUM OF AUTOMATA', 640, 205, "bold 17px Georgia, serif", 'rgba(201,169,78,0.6)', 'center');
    text(ctx, 'EST. 1934', 640, 236, "14px 'Courier New', monospace", 'rgba(180,170,150,0.45)', 'center');
    text(ctx, '"A PALACE OF WONDERS"', 640, 268, "italic 13px Georgia, serif", 'rgba(170,160,140,0.4)', 'center');
    // little automaton figure on the poster
    ctx.strokeStyle = 'rgba(201,169,78,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(640, 130, 0.1, 0, 0); // no-op anchor
    ctx.stroke();
  } else {
    // rare variant — the poster has changed
    text(ctx, "IT WASN'T", 640, 175, "bold 36px Georgia, serif", 'rgba(160,60,60,0.8)', 'center');
    text(ctx, 'THE FIRE', 640, 215, "bold 36px Georgia, serif", 'rgba(160,60,60,0.8)', 'center');
    eyes(ctx, 640, 252, 16, 3.4, 'rgba(207,169,255,0.9)', 0.9);
  }

  // wall clock — shows the real game hour
  const clockX = 905;
  const clockY = 165;
  ctx.fillStyle = '#0d0c12';
  ctx.beginPath();
  ctx.arc(clockX, clockY, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,170,120,0.3)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220,210,190,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(clockX + Math.cos(a) * 34, clockY + Math.sin(a) * 34);
    ctx.lineTo(clockX + Math.cos(a) * 38, clockY + Math.sin(a) * 38);
    ctx.stroke();
  }
  // hour hand: 12AM at top, 6AM at bottom
  const hourAngle = ((view.hour % 12) / 12) * Math.PI * 2 - Math.PI / 2;
  ctx.strokeStyle = 'rgba(240,230,210,0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(clockX, clockY);
  ctx.lineTo(clockX + Math.cos(hourAngle) * 22, clockY + Math.sin(hourAngle) * 22);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(201,169,78,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(clockX, clockY);
  ctx.lineTo(clockX + Math.cos(hourAngle + Math.PI / 2) * 30, clockY + Math.sin(hourAngle + Math.PI / 2) * 30);
  ctx.stroke();

  // kids' drawings pinned to the wall (environmental storytelling)
  const drawings = [
    { x: 350, y: 210, w: 62, h: 78 },
    { x: 420, y: 230, w: 56, h: 70 },
    { x: 830, y: 240, w: 58, h: 72 },
  ];
  for (const d of drawings) {
    ctx.fillStyle = `rgba(${180 * light},${172 * light},${150 * light},0.5)`;
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(d.x, d.y, d.w, d.h);
    // crude crayon figures
    ctx.strokeStyle = 'rgba(60,50,40,0.55)';
    ctx.beginPath();
    ctx.arc(d.x + d.w / 2, d.y + 18, 7, 0, Math.PI * 2);
    ctx.moveTo(d.x + d.w / 2, d.y + 25);
    ctx.lineTo(d.x + d.w / 2, d.y + 48);
    ctx.moveTo(d.x + d.w / 2 - 10, d.y + 34);
    ctx.lineTo(d.x + d.w / 2 + 10, d.y + 34);
    ctx.stroke();
  }
  // one drawing is just eyes
  ctx.strokeStyle = 'rgba(60,50,40,0.6)';
  ctx.beginPath();
  ctx.arc(830 + 20, 240 + 26, 3, 0, Math.PI * 2);
  ctx.arc(830 + 38, 240 + 26, 3, 0, Math.PI * 2);
  ctx.stroke();

  // fire extinguisher + plaque
  ctx.fillStyle = '#1a0d0d';
  ctx.fillRect(352, 330, 22, 52);
  ctx.fillStyle = 'rgba(150,40,40,0.5)';
  ctx.fillRect(352, 336, 22, 40);
  text(ctx, 'IN CASE OF FIRE', 363, 402, "10px 'Courier New', monospace", 'rgba(190,180,160,0.35)', 'center');
  text(ctx, 'USE MAIN EXIT', 363, 416, "10px 'Courier New', monospace", 'rgba(190,180,160,0.3)', 'center');
  // small brass plaque: the 1954 fire memorial
  text(ctx, 'REBUILT 1955', 905, 250, "11px 'Courier New', monospace", 'rgba(190,180,160,0.35)', 'center');
  text(ctx, 'IN MEMORIAM', 905, 266, "11px 'Courier New', monospace", 'rgba(190,180,160,0.28)', 'center');

  // ---- doorways ----------------------------------------------------------
  drawDoorway(ctx, 'left', view, t);
  drawDoorway(ctx, 'right', view, t);

  // ---- desk --------------------------------------------------------------
  ctx.fillStyle = '#14121b';
  ctx.beginPath();
  ctx.moveTo(330, 600);
  ctx.lineTo(950, 600);
  ctx.lineTo(1010, 720);
  ctx.lineTo(270, 720);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,140,100,0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(330, 600);
  ctx.lineTo(950, 600);
  ctx.stroke();

  // papers
  ctx.fillStyle = 'rgba(190,182,160,0.35)';
  ctx.save();
  ctx.translate(760, 640);
  ctx.rotate(-0.08);
  ctx.fillRect(0, 0, 90, 60);
  ctx.restore();
  ctx.fillStyle = 'rgba(190,182,160,0.3)';
  ctx.save();
  ctx.translate(790, 655);
  ctx.rotate(0.12);
  ctx.fillRect(0, 0, 84, 56);
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,55,45,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(770, 650 + i * 10);
    ctx.lineTo(840, 650 + i * 10);
    ctx.stroke();
  }

  // coffee cup
  ctx.fillStyle = '#191822';
  ctx.fillRect(600, 610, 30, 36);
  ctx.strokeStyle = 'rgba(200,200,220,0.2)';
  ctx.strokeRect(600, 610, 30, 36);
  if (!view.powerOut) {
    // steam
    ctx.strokeStyle = 'rgba(200,200,220,0.09)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const sx = 608 + i * 8;
      ctx.moveTo(sx, 606);
      ctx.quadraticCurveTo(sx + Math.sin(t * 2 + i) * 6, 590, sx, 576);
      ctx.stroke();
    }
  }

  // dead monitor
  ctx.fillStyle = '#0a0a10';
  ctx.fillRect(430, 545, 150, 96);
  ctx.strokeStyle = 'rgba(150,150,170,0.16)';
  ctx.strokeRect(430, 545, 150, 96);
  ctx.fillStyle = '#050508';
  ctx.fillRect(442, 557, 126, 72);
  if (!view.powerOut && Math.sin(t * 0.35) > 0.92) {
    ctx.fillStyle = 'rgba(90,120,90,0.08)';
    ctx.fillRect(442, 557, 126, 72);
  }

  // fan
  drawFan(ctx, 520, 570, t, view.powerOut ? 0 : view.fanSpeed);

  // Pip sitting in the office chair — the apparition event
  if (view.pipInOffice) {
    // office chair
    ctx.fillStyle = '#0e0d14';
    ctx.beginPath();
    ctx.ellipse(660, 660, 66, 60, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(594, 660, 132, 26);
    ctx.fillRect(648, 686, 12, 34);
    ctx.beginPath();
    ctx.arc(654, 700, 26, 0, Math.PI * 2);
    ctx.fill();
    // Pip himself, slumped, watching you
    drawFigure(ctx, 'pip', 660, 668, 210, t, { intensity: 1.4 });
    glow(ctx, 660, 600, 120, 'rgba(125,255,169,0.10)', 0.8);
  }

  vignette(ctx, 0.72);
}

// ------------------------------------------------------------- CCTV overlay

export function cctvOverlay(
  ctx: CanvasRenderingContext2D,
  label: string,
  t: number,
  grain: Grain,
  clock = '12:00 AM',
  glitch = 0,
): void {
  // greenish night-vision wash
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = 'rgba(90,130,100,0.13)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  grain.draw(ctx, 0.14 + glitch * 0.5);
  scanlines(ctx, 0.14);
  crtRoll(ctx, t);

  // glitch: torn horizontal slices
  if (glitch > 0.01) {
    for (let i = 0; i < 8; i++) {
      const y = Math.random() * H;
      const h = 4 + Math.random() * 26;
      const dx = (Math.random() - 0.5) * 90 * glitch;
      ctx.drawImage(ctx.canvas, 0, y, W, h, dx, y, W, h);
    }
  }

  vignette(ctx, 0.75);

  // HUD chrome
  const blink = Math.sin(t * 3.4) > 0;
  if (blink) {
    ctx.fillStyle = 'rgba(220,60,60,0.9)';
    ctx.beginPath();
    ctx.arc(56, 52, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'REC', 74, 60, "bold 22px 'Courier New', monospace", 'rgba(230,230,230,0.75)');
  text(ctx, label, W - 40, 60, "bold 26px 'Courier New', monospace", 'rgba(230,230,230,0.8)', 'right');
  text(ctx, `NOV 13 1987  ${clock}`, 56, 100, "16px 'Courier New', monospace", 'rgba(230,230,230,0.5)');
}

// -------------------------------------------------------------- jumpscare

/** Full-screen scare face. `p` runs 0..1 across the scare duration. */
export function drawScare(
  ctx: CanvasRenderingContext2D,
  who: Who,
  t: number,
  p: number,
): void {
  const shake = 26;
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  const scale = 1.6 + p * 2.4;
  const cx = W / 2 + (Math.random() - 0.5) * shake;
  const cy = H / 2 + 40 + (Math.random() - 0.5) * shake;
  const k = scale;

  // strobing backdrop
  if (Math.sin(t * 60) > 0) {
    ctx.fillStyle = 'rgba(20,8,26,1)';
    ctx.fillRect(0, 0, W, H);
  }

  ctx.translate(cx, cy);
  ctx.scale(k, k);
  const color = EYE_COLOR[who];

  if (who === 'vesper') {
    // cracked porcelain fortune-teller face, jaw dropped
    ctx.fillStyle = '#0c0a10';
    ctx.beginPath();
    ctx.ellipse(0, 0, 78, 100, 0, 0, Math.PI * 2);
    ctx.fill();
    // headdress
    ctx.beginPath();
    ctx.ellipse(0, -92, 84, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    // cracks
    ctx.strokeStyle = 'rgba(160,140,180,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-60, -40);
    ctx.lineTo(-30, -10);
    ctx.lineTo(-44, 30);
    ctx.moveTo(50, -60);
    ctx.lineTo(28, -20);
    ctx.stroke();
    // dropped jaw
    ctx.fillStyle = '#050408';
    ctx.beginPath();
    ctx.ellipse(0, 52, 34, 44 + 10 * Math.sin(t * 30), 0, 0, Math.PI * 2);
    ctx.fill();
    // teeth
    ctx.fillStyle = 'rgba(200,190,170,0.5)';
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(i * 12 - 4, 16, 8, 10);
    }
    eyes(ctx, 0, -26, 30, 9, color, 1.5);
    glow(ctx, 0, 60, 60, 'rgba(64,224,208,0.4)', 0.9);
  } else if (who === 'brass') {
    // riveted tin face
    ctx.fillStyle = '#0e0d12';
    ctx.beginPath();
    ctx.ellipse(0, 0, 82, 92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-84, -110, 168, 26); // shako brim
    ctx.fillRect(-40, -150, 80, 44); // shako
    // rivets
    ctx.fillStyle = 'rgba(180,180,200,0.3)';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 70, Math.sin(a) * 80, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // visor slit
    ctx.fillStyle = '#050508';
    ctx.fillRect(-64, -34, 128, 22);
    eyes(ctx, 0, -24, 34, 8, color, 1.5);
    // mouth grill
    ctx.fillStyle = '#050508';
    ctx.fillRect(-36, 30, 72, 34);
    ctx.strokeStyle = 'rgba(180,180,200,0.3)';
    ctx.lineWidth = 2;
    for (let i = -30; i <= 30; i += 12) {
      ctx.beginPath();
      ctx.moveTo(i, 32);
      ctx.lineTo(i, 62);
      ctx.stroke();
    }
  } else if (who === 'maestro') {
    // long hollow face, screaming a silent crescendo
    ctx.fillStyle = '#0b0a10';
    ctx.beginPath();
    ctx.ellipse(0, 0, 64, 118, 0, 0, Math.PI * 2);
    ctx.fill();
    // wild hair
    ctx.beginPath();
    ctx.moveTo(-60, -80);
    ctx.quadraticCurveTo(-110, -150, -30, -120);
    ctx.quadraticCurveTo(0, -170, 30, -120);
    ctx.quadraticCurveTo(110, -150, 60, -80);
    ctx.fill();
    // gaping mouth
    ctx.fillStyle = '#030308';
    ctx.beginPath();
    ctx.ellipse(0, 56, 30, 40 + 8 * Math.sin(t * 34), 0, 0, Math.PI * 2);
    ctx.fill();
    // baton through the cheek — he never stopped conducting
    ctx.strokeStyle = 'rgba(200,200,220,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, 10);
    ctx.lineTo(130, -50);
    ctx.stroke();
    eyes(ctx, 0, -40, 26, 8, color, 1.5);
  } else {
    // Pip — enormous grin, bells shaking
    ctx.fillStyle = '#0a0a0f';
    ctx.beginPath();
    ctx.arc(0, 0, 88, 0, Math.PI * 2);
    ctx.fill();
    // jester hat flopping over the frame
    ctx.beginPath();
    ctx.moveTo(-80, -50);
    ctx.quadraticCurveTo(-190, -130, -120, -160);
    ctx.quadraticCurveTo(-70, -100, -40, -70);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(80, -50);
    ctx.quadraticCurveTo(190, -130, 120, -160);
    ctx.quadraticCurveTo(70, -100, 40, -70);
    ctx.fill();
    for (const bx of [-120, 120]) {
      glow(ctx, bx, -160, 26, 'rgba(125,255,169,0.5)', 0.9);
      ctx.fillStyle = 'rgba(125,255,169,0.7)';
      ctx.beginPath();
      ctx.arc(bx, -160, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // stitched grin
    ctx.strokeStyle = 'rgba(125,255,169,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 10, 58, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = -44; i <= 44; i += 15) {
      ctx.beginPath();
      ctx.moveTo(i, 52 + Math.abs(i) * 0.28);
      ctx.lineTo(i, 66 + Math.abs(i) * 0.2);
      ctx.stroke();
    }
    eyes(ctx, 0, -34, 34, 10, color, 1.6);
  }
  ctx.restore();

  // full-frame noise + chromatic tear
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.globalCompositeOperation = 'difference';
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(0, Math.random() * H, W, 2 + Math.random() * 8);
  }
  ctx.restore();
}
