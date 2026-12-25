import * as THREE from 'three';
import { mulberry32 } from '../game/sim';

/** Every texture in the game is painted here, on canvases, at load time. */

type Ctx = CanvasRenderingContext2D;
type Paint = (g: Ctx, w: number, h: number, rnd: () => number) => void;

const cache = new Map<string, THREE.CanvasTexture>();

function make(name: string, w: number, h: number, paint: Paint, repeat = true): THREE.CanvasTexture {
  const hit = cache.get(name);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  let seed = 7;
  for (const c of name) seed = (seed * 31 + c.charCodeAt(0)) | 0;
  paint(g, w, h, mulberry32(seed));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  cache.set(name, tex);
  return tex;
}

const SERIF = '"IM Fell English SC", Georgia, serif';
const BODY = '"IM Fell English", Georgia, serif';

function grain(g: Ctx, w: number, h: number, rnd: () => number, amount: number): void {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * amount;
    d[i] = d[i]! + n;
    d[i + 1] = d[i + 1]! + n;
    d[i + 2] = d[i + 2]! + n;
  }
  g.putImageData(img, 0, 0);
}

function blotches(g: Ctx, w: number, h: number, rnd: () => number, n: number, color: string, rMin: number, rMax: number, alpha: number): void {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rMin + rnd() * (rMax - rMin);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
      const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      grd.addColorStop(0, color);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = alpha * (0.4 + rnd() * 0.6);
      g.fillStyle = grd;
      g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  g.globalAlpha = 1;
}

function cracks(g: Ctx, w: number, h: number, rnd: () => number, n: number, color: string): void {
  g.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    let x = rnd() * w, y = rnd() * h, a = rnd() * 6.28;
    g.lineWidth = 0.6 + rnd() * 1.4;
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 14; s++) {
      a += (rnd() - 0.5) * 1.3;
      x += Math.cos(a) * 11;
      y += Math.sin(a) * 11;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

export const wallpaper = (name: string, base: string, stripe: string, motif: string) =>
  make(`wallpaper-${name}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = stripe;
    for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 32, h);
    g.fillStyle = motif;
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        const x = i * 64 + 16 + (j % 2) * 32, y = j * 64 + 32;
        g.save();
        g.translate(x % w, y);
        g.fillRect(-2.5, -4, 5, 18);
        g.beginPath();
        g.moveTo(0, -20);
        g.quadraticCurveTo(8, -8, 0, -4);
        g.quadraticCurveTo(-8, -8, 0, -20);
        g.fill();
        g.beginPath();
        g.ellipse(0, 15, 9, 3, 0, 0, 7);
        g.fill();
        g.restore();
      }
    blotches(g, w, h, rnd, 26, '#0c0705', 40, 150, 0.6);
    blotches(g, w, h, rnd, 10, '#5a4320', 20, 80, 0.4);
    cracks(g, w, h, rnd, 9, 'rgba(8,5,3,.55)');
    grain(g, w, h, rnd, 20);
  });

export const planks = (name: string, a: [number, number, number], rows = 8) =>
  make(`planks-${name}`, 512, 512, (g, w, h, rnd) => {
    const ph = h / rows;
    for (let j = 0; j < rows; j++) {
      const offset = rnd() * w;
      for (let i = 0; i < 2; i++) {
        const v = 0.65 + rnd() * 0.5;
        g.fillStyle = `rgb(${a[0] * v},${a[1] * v},${a[2] * v})`;
        const x = (offset + (i * w) / 2) % w;
        g.fillRect(x, j * ph, w / 2, ph);
        g.fillRect(x - w, j * ph, w / 2, ph);
        g.fillStyle = 'rgba(5,3,2,.8)';
        g.fillRect(x, j * ph, 2, ph);
      }
      g.strokeStyle = 'rgba(10,6,3,.22)';
      for (let k = 0; k < 9; k++) {
        const y = j * ph + rnd() * ph;
        g.lineWidth = 0.5 + rnd() * 1.5;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.0245 * (1 + (k % 2)) + j) * 2.4);
        g.stroke();
      }
      g.fillStyle = 'rgba(4,2,1,.85)';
      g.fillRect(0, j * ph, w, 2.5);
    }
    blotches(g, w, h, rnd, 14, '#050302', 30, 130, 0.6);
    grain(g, w, h, rnd, 22);
  });

export const checker = () =>
  make('checker', 512, 512, (g, w, h, rnd) => {
    const n = 4, s = w / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const v = 0.8 + rnd() * 0.3;
        const c = (i + j) % 2 ? [36, 21, 17] : [150, 128, 88];
        g.fillStyle = `rgb(${c[0]! * v},${c[1]! * v},${c[2]! * v})`;
        g.fillRect(i * s, j * s, s, s);
        g.strokeStyle = 'rgba(6,4,3,.9)';
        g.lineWidth = 3;
        g.strokeRect(i * s, j * s, s, s);
      }
    blotches(g, w, h, rnd, 26, '#0a0604', 30, 130, 0.65);
    cracks(g, w, h, rnd, 12, 'rgba(8,5,3,.6)');
    grain(g, w, h, rnd, 24);
  });

export const brick = () =>
  make('brick', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#1b1512';
    g.fillRect(0, 0, w, h);
    const rows = 16, rh = h / rows, bw = w / 6;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < 7; i++) {
        const v = 0.55 + rnd() * 0.55;
        g.fillStyle = `rgb(${104 * v},${62 * v},${44 * v})`;
        g.fillRect(i * bw - (j % 2) * (bw / 2) + 2, j * rh + 2, bw - 4, rh - 4);
      }
    blotches(g, w, h, rnd, 30, '#080504', 40, 150, 0.65);
    blotches(g, w, h, rnd, 9, '#b79b5c', 8, 34, 0.4);
    grain(g, w, h, rnd, 26);
  });

export const plaster = (name: string, color: string) =>
  make(`plaster-${name}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, rnd, 40, '#0a0705', 30, 150, 0.45);
    blotches(g, w, h, rnd, 14, '#6d5226', 20, 90, 0.35);
    cracks(g, w, h, rnd, 16, 'rgba(6,4,3,.6)');
    grain(g, w, h, rnd, 20);
  });

export const metal = (name: string, color: string, rust = 14) =>
  make(`metal-${name}`, 512, 512, (g, w, h, rnd) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = rnd() < 0.5 ? 'rgba(255,240,210,.05)' : 'rgba(0,0,0,.12)';
      g.lineWidth = 0.5 + rnd();
      const x = rnd() * w, y = rnd() * h, l = 10 + rnd() * 90;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 12, y + l);
      g.stroke();
    }
    blotches(g, w, h, rnd, rust, '#4a2310', 14, 80, 0.75);
    blotches(g, w, h, rnd, 18, '#050404', 30, 130, 0.5);
    grain(g, w, h, rnd, 18);
  });

export const carpet = () =>
  make('carpet', 512, 512, (g, w, h, rnd) => {
    g.fillStyle = '#4a1416';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a6a2c';
    g.lineWidth = 5;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const x = i * 128 + 64, y = j * 128 + 64;
        g.beginPath();
        g.moveTo(x, y - 48);
        g.lineTo(x + 48, y);
        g.lineTo(x, y + 48);
        g.lineTo(x - 48, y);
        g.closePath();
        g.stroke();
        g.fillStyle = '#26090b';
        g.beginPath();
        g.arc(x, y, 14, 0, 7);
        g.fill();
      }
    blotches(g, w, h, rnd, 30, '#080303', 30, 130, 0.65);
    grain(g, w, h, rnd, 46);
  });

export const fabric = (name: string, color: string) =>
  make(`fabric-${name}`, 256, 256, (g, w, h, rnd) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = `rgba(0,0,0,${0.06 + rnd() * 0.12})`;
      g.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 2) {
      g.fillStyle = `rgba(255,240,220,${rnd() * 0.06})`;
      g.fillRect(x, 0, 1, h);
    }
    blotches(g, w, h, rnd, 16, '#060403', 20, 80, 0.55);
    blotches(g, w, h, rnd, 5, '#c9ab68', 5, 20, 0.4);
    grain(g, w, h, rnd, 22);
  });

export const stripes = () =>
  make('stripes', 256, 256, (g, w, h, rnd) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#8b2a1d' : '#c4b283';
      g.fillRect(0, (i * h) / 8, w, h / 8);
    }
    blotches(g, w, h, rnd, 20, '#0a0604', 20, 80, 0.6);
    grain(g, w, h, rnd, 26);
  });

export const irisTexture = (name: string, inner: string, outer: string, pupil = 0.32) =>
  make(`iris-${name}`, 256, 128, (g, w, h, rnd) => {
    g.fillStyle = '#d9cfae';
    g.fillRect(0, 0, w, h);
    // three's sphere UVs put +Z at u = 0.25.. the iris is centred there and
    // pre-stretched to survive the equirectangular mapping.
    g.save();
    g.translate(w * 0.25, h * 0.5);
    for (let i = 0; i < 16; i++) {
      g.strokeStyle = `rgba(120,20,12,${0.15 + rnd() * 0.3})`;
      g.lineWidth = 0.7;
      const a = rnd() * 6.28;
      g.beginPath();
      g.moveTo(Math.cos(a) * 24, Math.sin(a) * 24);
      g.lineTo(Math.cos(a + 0.2) * 52, Math.sin(a + 0.2) * 52);
      g.stroke();
    }
    const grd = g.createRadialGradient(0, 0, 4, 0, 0, 22);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.8, outer);
    grd.addColorStop(1, '#120a05');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, 22, 0, 7);
    g.fill();
    g.fillStyle = '#020101';
    g.beginPath();
    g.arc(0, 0, 22 * pupil, 0, 7);
    g.fill();
    g.restore();
  }, false);

export const flameTexture = () =>
  make('flame', 128, 256, (g, w) => {
    const blob = (y: number, rx: number, ry: number, stops: [number, string][]) => {
      g.save();
      g.translate(w / 2, y);
      g.scale(rx, ry);
      const grd = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (const [o, c] of stops) grd.addColorStop(o, c);
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(0, -1);
      g.bezierCurveTo(0.35, -0.45, 1, 0, 0.75, 0.55);
      g.bezierCurveTo(0.5, 1, -0.5, 1, -0.75, 0.55);
      g.bezierCurveTo(-1, 0, -0.35, -0.45, 0, -1);
      g.fill();
      g.restore();
    };
    g.globalCompositeOperation = 'lighter';
    blob(140, 44, 106, [[0, 'rgba(255,150,40,.9)'], [0.6, 'rgba(255,90,14,.5)'], [1, 'rgba(120,20,0,0)']]);
    blob(158, 28, 76, [[0, 'rgba(255,236,170,1)'], [0.7, 'rgba(255,170,50,.8)'], [1, 'rgba(255,90,10,0)']]);
    blob(218, 15, 22, [[0, 'rgba(60,90,255,.6)'], [1, 'rgba(20,30,160,0)']]);
  }, false);

export const glowTexture = () =>
  make('glow', 128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.18, 'rgba(255,255,255,.45)');
    grd.addColorStop(0.5, 'rgba(255,255,255,.1)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  }, false);

export const wingTexture = () =>
  make('wing', 512, 512, (g, w, h, rnd) => {
    g.clearRect(0, 0, w, h);
    g.beginPath();
    g.moveTo(6, 250);
    g.bezierCurveTo(80, 60, 330, -20, 500, 40);
    g.bezierCurveTo(520, 160, 470, 250, 430, 300);
    g.bezierCurveTo(450, 380, 390, 480, 300, 500);
    g.bezierCurveTo(200, 500, 70, 400, 6, 250);
    g.closePath();
    g.save();
    g.clip();
    const grd = g.createLinearGradient(0, 250, 500, 250);
    grd.addColorStop(0, '#5a4630');
    grd.addColorStop(0.5, '#a08d68');
    grd.addColorStop(1, '#3a2b1e');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(30,18,10,.75)';
    for (let i = 0; i < 15; i++) {
      g.lineWidth = 1.5 + rnd() * 2.5;
      g.beginPath();
      g.moveTo(6, 250);
      const a = -0.95 + i * 0.14;
      g.quadraticCurveTo(200 + rnd() * 40, 250 + a * 130, 560, 250 + a * 420);
      g.stroke();
    }
    for (const [x, y, r] of [[330, 160, 64], [285, 385, 46]] as const) {
      for (const [k, c] of [[1, '#1a0f08'], [0.8, '#c9a45a'], [0.6, '#7a1f14'], [0.36, '#070403'], [0.1, '#efe3b5']] as const) {
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(x, y, r * k, r * k * 0.86, 0.3, 0, 7);
        g.fill();
      }
    }
    blotches(g, w, h, rnd, 20, '#0a0604', 20, 90, 0.5);
    g.restore();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 24; i++) {
      const edge = rnd() < 0.75;
      const x = edge ? 330 + rnd() * 190 : 120 + rnd() * 300, y = rnd() * h;
      g.beginPath();
      g.ellipse(x, y, 4 + rnd() * 22, 3 + rnd() * 10, rnd() * 3, 0, 7);
      g.fill();
    }
  }, false);

export const featherTexture = () =>
  make('feather', 64, 256, (g, w, h) => {
    g.strokeStyle = '#8a7650';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(w / 2, h);
    g.lineTo(w / 2, 4);
    g.stroke();
    g.lineWidth = 1.6;
    for (let y = 8; y < h - 40; y += 6) {
      const l = Math.sin(((y + 20) / h) * Math.PI) * 30;
      g.beginPath();
      g.moveTo(w / 2 - l, y - 12);
      g.lineTo(w / 2, y + 4);
      g.lineTo(w / 2 + l, y - 12);
      g.stroke();
    }
  }, false);

// ---- print work: posters, drawings, paperwork ------------------------------

function paper(g: Ctx, w: number, h: number, color = '#c3ab78'): void {
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
}

function age(g: Ctx, w: number, h: number, rnd: () => number): void {
  blotches(g, w, h, rnd, 14, '#20130a', 30, 170, 0.45);
  const grd = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75);
  grd.addColorStop(0, 'rgba(0,0,0,0)');
  grd.addColorStop(1, 'rgba(12,6,2,.75)');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,240,200,.13)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, h * 0.5);
  g.lineTo(w, h * 0.505);
  g.moveTo(w * 0.5, 0);
  g.lineTo(w * 0.495, h);
  g.stroke();
  grain(g, w, h, rnd, 30);
}

function text(g: Ctx, s: string, x: number, y: number, size: number, color: string, font = SERIF, align: CanvasTextAlign = 'center', maxWidth?: number): void {
  g.font = `${size}px ${font}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.fillText(s, x, y, maxWidth);
}

function wrap(g: Ctx, s: string, x: number, y: number, width: number, size: number, color: string): number {
  g.font = `${size}px ${BODY}`;
  g.fillStyle = color;
  g.textAlign = 'left';
  let line = '';
  for (const word of s.split(' ')) {
    if (g.measureText(line + word).width > width) {
      g.fillText(line, x, y);
      y += size * 1.2;
      line = '';
    }
    line += word + ' ';
  }
  g.fillText(line, x, y);
  return y + size * 1.2;
}

function drawTallow(g: Ctx, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#5b1712';
  g.beginPath();
  g.moveTo(-22, 40);
  g.quadraticCurveTo(-70, 120, -86, 190);
  g.lineTo(86, 190);
  g.quadraticCurveTo(70, 120, 22, 40);
  g.fill();
  g.fillStyle = '#e8d9ab';
  g.beginPath();
  g.ellipse(0, 44, 46, 13, 0, 0, 7);
  g.fill();
  g.beginPath();
  g.ellipse(0, 0, 34, 44, 0, 0, 7);
  g.fill();
  for (const dx of [-26, -13, 0, 13, 26]) {
    g.fillStyle = '#e8d9ab';
    g.fillRect(dx - 4, -70 + Math.abs(dx) * 0.35, 8, 34);
    g.fillStyle = '#d2701c';
    g.beginPath();
    g.ellipse(dx, -80 + Math.abs(dx) * 0.35, 4.5, 10, 0, 0, 7);
    g.fill();
  }
  g.fillStyle = '#1a0c07';
  for (const e of [-13, 13]) {
    g.beginPath();
    g.ellipse(e, -6, 6, 8, 0, 0, 7);
    g.fill();
  }
  g.strokeStyle = '#1a0c07';
  g.lineWidth = 3.5;
  g.beginPath();
  g.arc(0, 6, 20, 0.35, Math.PI - 0.35);
  g.stroke();
  g.fillStyle = 'rgba(170,50,30,.5)';
  for (const e of [-22, 22]) {
    g.beginPath();
    g.arc(e, 9, 7, 0, 7);
    g.fill();
  }
  g.restore();
}

function drawWick(g: Ctx, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#d9bd80';
  g.fillRect(-8, 60, 6, 80);
  g.fillRect(4, 60, 6, 80);
  g.save();
  g.rotate(-0.5);
  g.fillRect(-70, 14, 64, 6);
  g.restore();
  g.save();
  g.rotate(0.5);
  g.fillRect(8, 14, 64, 6);
  g.restore();
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 ? '#e8d9ab' : '#5b1712';
    g.fillRect(-20, 24 + i * 9, 40, 9);
  }
  g.fillStyle = '#8b2015';
  g.beginPath();
  g.ellipse(0, -18, 33, 40, 0, 0, 7);
  g.fill();
  g.fillStyle = '#ecdcae';
  g.beginPath();
  g.ellipse(0, -4, 25, 25, 0, 0, 7);
  g.fill();
  g.fillStyle = '#1a0c07';
  for (const e of [-10, 10]) {
    g.beginPath();
    g.arc(e, -9, 5, 0, 7);
    g.fill();
  }
  g.beginPath();
  g.arc(0, 0, 14, 0.1, Math.PI - 0.1);
  g.fill();
  g.fillStyle = '#ecdcae';
  g.fillRect(-3, 1, 6, 6);
  g.restore();
}

function drawMoth(g: Ctx, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  for (const m of [-1, 1]) {
    g.save();
    g.scale(m, 1);
    g.fillStyle = '#6f5a35';
    g.beginPath();
    g.moveTo(8, 10);
    g.quadraticCurveTo(80, -60, 118, -30);
    g.quadraticCurveTo(110, 40, 60, 46);
    g.quadraticCurveTo(76, 90, 40, 104);
    g.quadraticCurveTo(12, 70, 8, 30);
    g.fill();
    g.fillStyle = '#5b1712';
    g.beginPath();
    g.arc(80, 0, 14, 0, 7);
    g.fill();
    g.fillStyle = '#1a0c07';
    g.beginPath();
    g.arc(80, 0, 7, 0, 7);
    g.fill();
    g.strokeStyle = '#1a0c07';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(6, -40);
    g.quadraticCurveTo(26, -70, 44, -74);
    g.stroke();
    g.restore();
  }
  g.fillStyle = '#e8d9ab';
  g.beginPath();
  g.ellipse(0, 40, 17, 56, 0, 0, 7);
  g.fill();
  g.beginPath();
  g.ellipse(0, -20, 23, 27, 0, 0, 7);
  g.fill();
  g.fillStyle = '#5b1712';
  for (const e of [-10, 10]) {
    g.beginPath();
    g.ellipse(e, -23, 8, 10, 0, 0, 7);
    g.fill();
  }
  g.restore();
}

export const posters = {
  tallow: () => make('p-tallow', 384, 544, (g, w, h, rnd) => {
    paper(g, w, h, '#b98f42');
    g.strokeStyle = 'rgba(240,215,150,.35)';
    g.lineWidth = 12;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.28;
      g.beginPath();
      g.moveTo(w / 2, 236);
      g.lineTo(w / 2 + Math.cos(a) * 500, 236 + Math.sin(a) * 500);
      g.stroke();
    }
    drawTallow(g, w / 2, 220, 1.35);
    text(g, 'Mother Tallow', w / 2, 56, 50, '#3b0f0b');
    text(g, 'sees that you are seated', w / 2, 522, 27, '#ecd9a6', BODY);
    age(g, w, h, rnd);
  }, false),
  wick: () => make('p-wick', 384, 544, (g, w, h, rnd) => {
    paper(g, w, h, '#7f8a63');
    g.fillStyle = '#c9b57f';
    g.beginPath();
    g.arc(w / 2, 270, 158, 0, 7);
    g.fill();
    drawWick(g, w / 2, 235, 1.35);
    text(g, 'Wick', w / 2, 76, 70, '#3b0f0b');
    text(g, 'Peek, but never stare!', w / 2, 510, 34, '#241009', BODY);
    age(g, w, h, rnd);
  }, false),
  moth: () => make('p-moth', 384, 544, (g, w, h, rnd) => {
    paper(g, w, h, '#2c2f3a');
    g.fillStyle = '#d8c58a';
    g.beginPath();
    g.arc(w / 2, 236, 128, 0, 7);
    g.fill();
    drawMoth(g, w / 2, 230, 1.35);
    text(g, 'Dame Gossamer', w / 2, 60, 46, '#d8c58a');
    text(g, 'will find the brightest child', w / 2, 505, 28, '#d8c58a', BODY);
    age(g, w, h, rnd);
  }, false),
  rules: () => make('p-rules', 384, 544, (g, w, h, rnd) => {
    paper(g, w, h, '#cdb988');
    text(g, 'House Rules', w / 2, 70, 52, '#3b0f0b');
    let y = 128;
    for (const r of ['Stay in your seat.', 'Keep your hands off the wax.', 'Do not wake Wick.', 'When the lights go out, do not call out.', 'He will relight them when he has counted.'])
      y = wrap(g, r, 40, y, w - 74, 30, '#241009') + 20;
    text(g, 'A. Vesper, Prop.', w - 44, h - 42, 25, '#3b0f0b', BODY, 'right');
    age(g, w, h, rnd);
  }, false),
  blank: () => make('p-blank', 384, 544, (g, w, h, rnd) => {
    paper(g, w, h, '#17120e');
    g.fillStyle = '#6d5a34';
    g.beginPath();
    g.moveTo(w / 2, 120);
    g.lineTo(w / 2 + 92, 330);
    g.quadraticCurveTo(w / 2, 360, w / 2 - 92, 330);
    g.fill();
    g.fillStyle = '#e9d9a3';
    for (const e of [-24, 24]) {
      g.beginPath();
      g.arc(w / 2 + e, 372, 4, 0, 7);
      g.fill();
    }
    text(g, 'who put out the light?', w / 2, 480, 34, '#6d5a34', BODY);
    age(g, w, h, rnd);
  }, false),
  playbill: () => make('p-playbill', 384, 544, (g, w, h, rnd) => {
    paper(g, w, h, '#d0bb86');
    text(g, 'Tallow\u2019s', w / 2, 78, 66, '#5b1712');
    text(g, 'Candlelight Theatre', w / 2, 118, 35, '#5b1712');
    text(g, 'Supper & a Show', w / 2, 164, 28, '#241009', BODY);
    g.fillStyle = '#5b1712';
    g.fillRect(40, 184, w - 80, 3);
    text(g, 'St Lucy\u2019s Eve', w / 2, 236, 42, '#241009');
    text(g, '13 December 1983', w / 2, 272, 28, '#241009', BODY);
    let y = 326;
    for (const s of ['Mother Tallow', 'Wick, the Match Boy', 'Dame Gossamer', '& introducing']) {
      text(g, s, w / 2, y, 29, '#241009', BODY);
      y += 36;
    }
    g.fillStyle = '#241009';
    g.fillRect(96, y - 24, w - 192, 30);
    text(g, 'Birthday parties welcome', w / 2, h - 34, 26, '#5b1712', BODY);
    age(g, w, h, rnd);
  }, false),
};

export const newspaper = () =>
  make('newspaper', 512, 640, (g, w, h, rnd) => {
    paper(g, w, h, '#b7ab8c');
    text(g, 'The Harrow Courier', w / 2, 58, 48, '#17120c');
    g.fillStyle = '#17120c';
    g.fillRect(24, 74, w - 48, 2);
    text(g, 'FIVE CHILDREN MISSING', w / 2, 126, 42, '#17120c', SERIF, 'center', w - 40);
    text(g, 'AFTER THEATRE LIGHTS FAIL', w / 2, 164, 31, '#17120c', SERIF, 'center', w - 40);
    g.fillStyle = '#3c352a';
    g.fillRect(28, 186, 220, 170);
    drawTallow(g, 138, 262, 0.62);
    g.fillStyle = 'rgba(40,34,26,.75)';
    for (let c = 0; c < 2; c++)
      for (let y = c ? 192 : 374; y < h - 26; y += 11) g.fillRect(28 + c * 236, y, 190 + rnd() * 30, 5);
    age(g, w, h, rnd);
  }, false);

export const drawing = (n: number) =>
  make(`drawing-${n}`, 256, 256, (g, w, h, rnd) => {
    paper(g, w, h, '#cbbd98');
    g.lineCap = 'round';
    const scribble = (x: number, y: number, r: number, c: string) => {
      g.strokeStyle = c;
      g.lineWidth = 4;
      g.beginPath();
      for (let i = 0; i < 26; i++) g.lineTo(x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 2);
      g.stroke();
    };
    const kid = (x: number, y: number, s: number, c: string) => {
      g.strokeStyle = c;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(x, y - 26 * s, 13 * s, 0, 7);
      g.moveTo(x, y - 13 * s);
      g.lineTo(x, y + 18 * s);
      g.lineTo(x - 10 * s, y + 40 * s);
      g.moveTo(x, y + 18 * s);
      g.lineTo(x + 10 * s, y + 40 * s);
      g.moveTo(x - 15 * s, y);
      g.lineTo(x + 15 * s, y);
      g.stroke();
    };
    if (n === 0) {
      for (let i = 0; i < 5; i++) kid(36 + i * 46, 150, 0.9, ['#a33', '#36a', '#383', '#a70', '#747'][i]!);
      text(g, 'my party', w / 2, 48, 34, '#36a', BODY);
      text(g, 'ELSIE age 7', w / 2, 236, 26, '#a33', BODY);
    } else if (n === 1) {
      scribble(w / 2, 90, 30, '#111');
      g.strokeStyle = '#111';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(w / 2, 26);
      g.lineTo(w / 2 + 48, 122);
      g.lineTo(w / 2 - 48, 122);
      g.closePath();
      g.stroke();
      scribble(w / 2, 180, 26, '#111');
      kid(50, 190, 0.6, '#36a');
      text(g, 'the man who counts', w / 2, 244, 25, '#111', BODY);
    } else {
      for (let i = 0; i < 5; i++) {
        g.fillStyle = '#d8c99a';
        g.fillRect(28 + i * 46, 110, 14, 70);
        scribble(35 + i * 46, 96, 7, i === 4 ? '#333' : '#e70');
      }
      text(g, 'we are so tall now', w / 2, 230, 28, '#a33', BODY);
    }
    age(g, w, h, rnd);
  }, false);

export const banner = () =>
  make('banner', 1024, 160, (g, w, h, rnd) => {
    g.clearRect(0, 0, w, h);
    const colors = ['#7d2217', '#b98f42', '#4d5a3b', '#46506b'];
    const letters = 'HAPPY BIRTHDAY ELSIE';
    const step = w / letters.length;
    g.strokeStyle = '#3a2c18';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, 12);
    g.quadraticCurveTo(w / 2, 46, w, 12);
    g.stroke();
    [...letters].forEach((c, i) => {
      if (c === ' ') return;
      const x = i * step + step / 2, t = x / w;
      const y = 12 + 2 * t * (1 - t) * 34;
      if (i === 7) return;
      g.fillStyle = colors[i % 4]!;
      g.beginPath();
      g.moveTo(x - 23, y);
      g.lineTo(x + 23, y);
      g.lineTo(x + 23, y + 74);
      g.lineTo(x, y + 98);
      g.lineTo(x - 23, y + 74);
      g.fill();
      text(g, c, x, y + 62, 46, '#e5d5a4');
    });
    void rnd;
  }, false);

export const sign = (label: string, bg = '#2a100c', fg = '#d8b768') =>
  make(`sign-${label}`, 512, 128, (g, w, h, rnd) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = fg;
    g.lineWidth = 5;
    g.strokeRect(10, 10, w - 20, h - 20);
    text(g, label, w / 2, 84, 62, fg, SERIF, 'center', w - 50);
    age(g, w, h, rnd);
  }, false);

export const ironDoor = () =>
  make('iron-door', 512, 768, (g, w, h, rnd) => {
    g.fillStyle = '#4b4742';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 192) {
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(0, y, w, 7);
      g.fillStyle = 'rgba(255,240,215,.1)';
      g.fillRect(0, y + 7, w, 3);
      for (let x = 32; x < w; x += 64) {
        for (const yy of [y + 26, y + 172]) {
          g.fillStyle = 'rgba(0,0,0,.6)';
          g.beginPath();
          g.arc(x + 2, yy + 3, 8, 0, 7);
          g.fill();
          g.fillStyle = '#6d675e';
          g.beginPath();
          g.arc(x, yy, 7, 0, 7);
          g.fill();
        }
      }
    }
    g.save();
    g.beginPath();
    g.rect(0, h - 74, w, 74);
    g.clip();
    for (let x = -80; x < w + 80; x += 80) {
      g.fillStyle = '#9b7420';
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + 40, h);
      g.lineTo(x + 100, h - 74);
      g.lineTo(x + 60, h - 74);
      g.fill();
    }
    g.restore();
    text(g, 'IRON', w / 2, 300, 112, 'rgba(190,165,105,.55)');
    text(g, 'safety curtain', w / 2, 346, 40, 'rgba(190,165,105,.5)', BODY);
    blotches(g, w, h, rnd, 26, '#4a2310', 14, 90, 0.75);
    blotches(g, w, h, rnd, 20, '#050404', 40, 160, 0.6);
    grain(g, w, h, rnd, 20);
  }, false);

export const clockFace = () =>
  make('clock', 256, 256, (g, w, h, rnd) => {
    g.fillStyle = '#cdbb8b';
    g.fillRect(0, 0, w, h);
    g.translate(w / 2, h / 2);
    for (let i = 0; i < 60; i++) {
      g.save();
      g.rotate((i / 60) * Math.PI * 2);
      g.fillStyle = '#1a0f08';
      g.fillRect(-1, -118, i % 5 ? 2 : 4, i % 5 ? 6 : 12);
      g.restore();
    }
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      text(g, String(i), Math.cos(a) * 90, Math.sin(a) * 90 + 11, 32, '#1a0f08');
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    age(g, w, h, rnd);
  }, false);
