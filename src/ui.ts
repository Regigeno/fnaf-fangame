/**
 * MIDNIGHT MENAGERIE — screens, HUD and interaction chrome.
 * Screens register hitboxes each frame; main.ts feeds clicks into them.
 */

import { Sound } from './audio';
import {
  EYE_COLOR,
  Grain,
  H,
  ROOMS,
  W,
  cctvOverlay,
  glow,
  scanlines,
  text,
  vignette,
  type RoomId,
} from './art';
import { HOUR_SECONDS, type NightState } from './game';

export const FONT_SERIF = "Georgia, 'Times New Roman', serif";
export const FONT_MONO = "'Courier New', monospace";

// ------------------------------------------------------------------ hitboxes

export interface Hitbox {
  x: number;
  y: number;
  w: number;
  h: number;
  cb: () => void;
}

let hits: Hitbox[] = [];

export function beginHits(): void {
  hits = [];
}

export function addHit(x: number, y: number, w: number, h: number, cb: () => void): void {
  hits.push({ x, y, w, h, cb });
}

export function hitAt(x: number, y: number): Hitbox | null {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

// ------------------------------------------------------------------ widgets

export function button(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  opts: { small?: boolean; accent?: string; disabled?: boolean } = {},
): void {
  const accent = opts.accent ?? '#c9a94e';
  ctx.fillStyle = opts.disabled ? 'rgba(20,20,26,0.8)' : 'rgba(16,15,22,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = opts.disabled ? 'rgba(120,120,130,0.25)' : accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  // corner ticks
  ctx.strokeStyle = opts.disabled ? 'rgba(120,120,130,0.25)' : 'rgba(201,169,78,0.5)';
  const c = 9;
  for (const [cx, cy, dx, dy] of [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * c, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * c);
    ctx.stroke();
  }
  const size = opts.small ? 17 : 21;
  text(
    ctx,
    label,
    x + w / 2,
    y + h / 2 + size * 0.35,
    `${opts.small ? 'bold' : 'bold'} ${size}px ${FONT_SERIF}`,
    opts.disabled ? 'rgba(140,140,150,0.5)' : accent,
    'center',
  );
}

export function wrap(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'left',
): number {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      yy += lineH;
      line = word;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, yy);
    yy += lineH;
  }
  return yy;
}

// ------------------------------------------------------------------- title

export function drawTitle(
  ctx: CanvasRenderingContext2D,
  grain: Grain,
  t: number,
  overtimeUnlocked: boolean,
  onBegin: () => void,
  onHowTo: () => void,
  onOvertime: () => void,
): void {
  // night sky
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#07080f');
  g.addColorStop(0.7, '#0a0a12');
  g.addColorStop(1, '#050508');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // stars
  for (let i = 0; i < 60; i++) {
    const sx = (i * 197 + 31) % W;
    const sy = (i * 113 + 17) % 300;
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillStyle = `rgba(200,210,235,${0.35 * tw})`;
    ctx.fillRect(sx, sy, 2, 2);
  }
  // moon
  glow(ctx, 1225, 62, 80, 'rgba(200,215,255,0.18)', 1);
  ctx.fillStyle = 'rgba(215,222,248,0.85)';
  ctx.beginPath();
  ctx.arc(1225, 62, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#07080f';
  ctx.beginPath();
  ctx.arc(1235, 55, 21, 0, Math.PI * 2);
  ctx.fill();

  // the museum facade
  const bx = 190;
  const bw = 900;
  const by = 210;
  const bh = 380;
  ctx.fillStyle = '#0a0910';
  ctx.fillRect(bx, by + 60, bw, bh - 60);
  // pediment
  ctx.beginPath();
  ctx.moveTo(bx - 30, by + 62);
  ctx.lineTo(bx + bw / 2, by - 40);
  ctx.lineTo(bx + bw + 30, by + 62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(170,150,100,0.16)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // columns
  for (let i = 0; i <= 8; i++) {
    const cx = bx + 40 + i * ((bw - 80) / 8) - 16;
    ctx.fillStyle = '#0c0b13';
    ctx.fillRect(cx, by + 70, 32, bh - 70);
    ctx.strokeStyle = 'rgba(160,150,120,0.09)';
    ctx.strokeRect(cx, by + 70, 32, bh - 70);
  }
  // windows — one of them is sometimes watching
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 7; c++) {
      const wx = bx + 80 + c * 118;
      const wy = by + 110 + r * 130;
      ctx.fillStyle = '#060609';
      ctx.fillRect(wx, wy, 72, 84);
      ctx.strokeStyle = 'rgba(150,150,170,0.08)';
      ctx.strokeRect(wx, wy, 72, 84);
    }
  }
  const watchWin = Math.floor(t / 9) % 14;
  if (Math.sin(t * 0.5) > 0.55) {
    const wx = bx + 80 + (watchWin % 7) * 118 + 36;
    const wy = by + 110 + Math.floor(watchWin / 7) * 130 + 38;
    ctx.fillStyle = 'rgba(207,169,255,0.75)';
    ctx.beginPath();
    ctx.arc(wx - 10, wy, 3, 0, Math.PI * 2);
    ctx.arc(wx + 10, wy, 3, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, wx, wy, 34, 'rgba(207,169,255,0.25)', 0.9);
  }
  // entrance glow
  glow(ctx, W / 2, by + bh, 200, 'rgba(255,200,120,0.07)', 1);
  ctx.fillStyle = 'rgba(255,200,120,0.10)';
  ctx.fillRect(W / 2 - 60, by + bh - 130, 120, 130);

  // flickering marquee sign
  const sign = "MARLOWE'S MUSEUM OF AUTOMATA";
  ctx.font = `bold 26px ${FONT_SERIF}`;
  const total = ctx.measureText(sign).width;
  let sx = W / 2 - total / 2;
  const bucket = Math.floor(t * 2.5);
  for (let i = 0; i < sign.length; i++) {
    const ch = sign[i];
    const cw = ctx.measureText(ch).width;
    const seed = Math.sin(i * 127.1 + bucket * 311.7) * 43758.5453;
    const fr = seed - Math.floor(seed);
    const dropout = fr < 0.05 ? 0.12 : 1;
    const flick = 0.72 + 0.28 * Math.sin(t * 9 + i * 2.7);
    ctx.fillStyle = `rgba(255,214,140,${0.85 * flick * dropout})`;
    ctx.textAlign = 'left';
    ctx.fillText(ch, sx, by + 34);
    sx += cw;
  }

  // ground fog
  for (let i = 0; i < 5; i++) {
    const fx = ((t * 12 + i * 300) % (W + 400)) - 200;
    ctx.fillStyle = 'rgba(120,125,150,0.045)';
    ctx.beginPath();
    ctx.ellipse(fx, 660 + Math.sin(i * 2) * 8, 220, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // title
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 24;
  text(ctx, 'MIDNIGHT MENAGERIE', W / 2, 120, `bold 84px ${FONT_SERIF}`, '#c9a94e', 'center');
  ctx.restore();
  text(
    ctx,
    'a night shift at the museum of automata',
    W / 2,
    158,
    `italic 22px ${FONT_SERIF}`,
    'rgba(190,180,160,0.75)',
    'center',
  );
  text(
    ctx,
    'HOLLOW CREEK  —  NOVEMBER 1987',
    W / 2,
    188,
    `14px ${FONT_MONO}`,
    'rgba(160,150,130,0.5)',
    'center',
  );

  // menu
  const mx = W / 2 - 150;
  button(ctx, mx, 470, 300, 58, 'BEGIN SHIFT', {});
  addHit(mx, 470, 300, 58, onBegin);
  button(ctx, mx, 542, 300, 46, 'HOW TO PLAY', { small: true, accent: '#9a8f78' });
  addHit(mx, 542, 300, 46, onHowTo);
  button(
    ctx,
    mx,
    600,
    300,
    46,
    overtimeUnlocked ? 'OVERTIME SHIFT' : 'OVERTIME — LOCKED',
    { small: true, accent: overtimeUnlocked ? '#b06a5a' : '#666', disabled: !overtimeUnlocked },
  );
  if (overtimeUnlocked) addHit(mx, 600, 300, 46, onOvertime);
  text(
    ctx,
    'an original FNAF-style survival horror — headphones recommended',
    W / 2,
    672,
    `13px ${FONT_MONO}`,
    'rgba(150,140,125,0.45)',
    'center',
  );
  text(
    ctx,
    'v1.0',
    W - 20,
    H - 16,
    `12px ${FONT_MONO}`,
    'rgba(120,115,105,0.35)',
    'right',
  );

  grain.draw(ctx, 0.06);
  vignette(ctx, 0.7);
}

// ------------------------------------------------------------------ how-to

export function drawHowTo(
  ctx: CanvasRenderingContext2D,
  onBack: () => void,
): void {
  ctx.fillStyle = '#060609';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'NIGHT WATCH — ORIENTATION', W / 2, 80, `bold 40px ${FONT_SERIF}`, '#c9a94e', 'center');

  let y = 130;
  y = wrap(
    ctx,
    'THE JOB: Sit in the watch office from 12 AM to 6 AM. Keep the mainsprings calm. Do not let the exhibits finish their performance.',
    140, y, 1000, 25, `18px ${FONT_SERIF}`, 'rgba(215,205,185,0.95)',
  ) + 14;

  const cols: [string, string][] = [
    [
      'MADAME VESPER — the fortune teller',
      'Comes down the east side. If the right door light shows her at the doorway, shut the door until she loses interest.',
    ],
    [
      'CORPORAL BRASS — the tin drummer',
      'Comes down the west side. He will not take a single step while you are watching his room on camera. He is very patient. You must not be lazy.',
    ],
    [
      'MAESTRO ORPHEUS — the conductor',
      'You will hear his beat from the office. The longer you leave him unwatched, the faster the tempo — and the faster everything else moves. Watch him to slow him down.',
    ],
    [
      'PIP — the marionette',
      'Hangs in the glass atrium. Ignore him too long and he comes down. A closed door turns him away, but it costs power. If you ever find him in your office chair, raise the monitor immediately.',
    ],
  ];
  for (const [head, body] of cols) {
    text(ctx, head, 140, y, `bold 19px ${FONT_SERIF}`, '#d4b56a');
    y += 26;
    y = wrap(ctx, body, 140, y, 1000, 22, `16px ${FONT_SERIF}`, 'rgba(205,196,178,0.92)') + 10;
  }

  y += 6;
  text(ctx, 'POWER — everything costs the generator:', 140, y, `bold 19px ${FONT_SERIF}`, '#d4b56a');
  y += 26;
  wrap(
    ctx,
    'Doors, lights and the monitor each add a bar of usage. At 0% the doors open themselves and Madame Vesper pays you a visit. Usage is shown bottom-left.',
    140, y, 1000, 22, `16px ${FONT_SERIF}`, 'rgba(205,196,178,0.92)',
  );

  text(
    ctx,
    'CONTROLS:  mouse for everything  ·  SPACE monitor  ·  1–8 cameras  ·  ESC pause  ·  M mute',
    W / 2,
    668,
    `15px ${FONT_MONO}`,
    'rgba(170,160,140,0.7)',
    'center',
  );

  button(ctx, W / 2 - 110, 682 - 8, 220, 40, 'BACK', { small: true });
  addHit(W / 2 - 110, 674, 220, 40, onBack);
  vignette(ctx, 0.6);
}

// ------------------------------------------------------------------- intro

const INTRO_CARDS: { head: string; sub: string; body: string[] }[] = [
  {
    head: 'THE HOLLOW CREEK GAZETTE',
    sub: 'November 8, 1987 — Evening Edition',
    body: [
      'MARLOWE\'S MUSEUM TO REOPEN AFTER 33 YEARS',
      'The Hollow Creek Preservation Society announced Friday that the Marlowe Museum of Automata, sealed since the caretaker\'s reports of 1971, will open its doors to the public this month.',
      '"The collection is intact. Remarkably intact," said Society chairman E. Marlowe. "The automata need only winding."',
      'The museum was closed in 1954 following a fire in the east wing and the death of night watchman H. Dalgleish. The Society reminds visitors that the east gallery exhibit, THE SIBYL OF HOLLOW CREEK (c.1934), is not to be photographed after dark.',
      'NIGHT WATCHMAN WANTED — 12AM–6AM. No experience necessary. Inquire at the Society office. Applicants must be comfortable being locked in.',
    ],
  },
  {
    head: 'WELCOME TO THE NIGHT SHIFT',
    sub: 'a note left in the desk drawer',
    body: [
      'If you are reading this, I am gone and they have already hired you. Read fast.',
      '1. The doors and lights run off the generator. It dies before dawn if you are careless. If it dies, SHE comes.',
      '2. Check the cameras. The tin soldier only moves when nobody is watching his room. The conductor speeds the others up — watch him and he slows.',
      '3. Do not ignore the atrium. The little one hates being ignored.',
      '4. If you see him sitting in your chair, do not blink. Raise the monitor.',
      'They are not trying to get out. They are trying to finish the show. Do not let them finish the show.',
      '— R.D., the last one',
    ],
  },
];

export function drawIntro(
  ctx: CanvasRenderingContext2D,
  grain: Grain,
  card: number,
  onNext: () => void,
): void {
  ctx.fillStyle = '#040406';
  ctx.fillRect(0, 0, W, H);
  const c = INTRO_CARDS[card];
  const px = 190;
  const py = 70;
  const pw = W - px * 2;
  const ph = H - py * 2 - 20;

  // paper
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((card === 0 ? -1 : 1) * 0.006);
  ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = 'rgba(206,198,178,0.93)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = 'rgba(60,55,45,0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  // fold line
  ctx.strokeStyle = 'rgba(60,55,45,0.15)';
  ctx.beginPath();
  ctx.moveTo(px, py + 90);
  ctx.lineTo(px + pw, py + 90);
  ctx.stroke();
  // coffee ring
  ctx.strokeStyle = 'rgba(110,80,50,0.14)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(px + pw - 110, py + ph - 90, 38, 0, Math.PI * 2);
  ctx.stroke();

  let y = py + 52;
  text(ctx, c.head, W / 2, y, `bold 34px ${FONT_SERIF}`, '#1d1710', 'center');
  y += 30;
  text(ctx, c.sub, W / 2, y, `italic 17px ${FONT_SERIF}`, 'rgba(50,40,28,0.75)', 'center');
  y += 40;

  for (const para of c.body) {
    const isHead = para === para.toUpperCase() && para.length > 12;
    y = wrap(
      ctx,
      para,
      px + 56,
      y,
      pw - 112,
      24,
      isHead ? `bold 21px ${FONT_SERIF}` : `16px ${FONT_SERIF}`,
      isHead ? '#2a1c10' : 'rgba(35,28,20,0.88)',
    );
    y += 12;
  }
  ctx.restore();

  text(
    ctx,
    'click to continue',
    W / 2,
    H - 34,
    `14px ${FONT_MONO}`,
    'rgba(180,170,150,0.6)',
    'center',
  );
  addHit(0, 0, W, H, onNext);
  grain.draw(ctx, 0.05);
  vignette(ctx, 0.55);
}

// ------------------------------------------------------------------- memo

export class MemoTyper {
  private lines: string[];
  private shown = 0;
  private total: number;
  private acc = 0;

  constructor(lines: string[]) {
    this.lines = lines;
    this.total = lines.join('\n').length;
  }

  update(dt: number): void {
    if (this.shown >= this.total) return;
    const speed = 46;
    const before = this.shown;
    this.shown = Math.min(this.total, this.shown + speed * dt);
    this.acc += this.shown - before;
    while (this.acc > 2) {
      this.acc -= 2;
      Sound.typeKey();
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const x = 450;
    const y = 96;
    const w = 400;
    const h = 330;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(-0.012);
    ctx.translate(-(x + w / 2), -(y + h / 2));
    ctx.fillStyle = 'rgba(204,196,176,0.94)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(60,55,45,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    // pin
    ctx.fillStyle = '#7a2020';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 14, 6, 0, Math.PI * 2);
    ctx.fill();

    let remaining = Math.floor(this.shown);
    let yy = y + 44;
    for (const line of this.lines) {
      const take = Math.min(remaining, line.length);
      remaining -= take;
      const visible = line.slice(0, take);
      if (visible.length > 0) {
        text(ctx, visible, x + 24, yy, `14px ${FONT_MONO}`, 'rgba(35,28,20,0.9)');
      }
      if (remaining <= 0 && take < line.length) break;
      yy += 22;
      if (remaining <= 0) break;
    }
    text(
      ctx,
      '— click the note to put it down —',
      x + w / 2,
      y + h - 18,
      `12px ${FONT_MONO}`,
      'rgba(60,50,40,0.55)',
      'center',
    );
    ctx.restore();
  }
}

// ---------------------------------------------------------------- night HUD

export function drawNightHUD(
  ctx: CanvasRenderingContext2D,
  night: NightState,
  t: number,
  onToggleMute: () => void,
): void {
  // power
  const low = night.power <= 20;
  const flash = low && Math.sin(t * 8) > 0;
  text(
    ctx,
    'POWER LEFT:',
    28,
    H - 64,
    `bold 19px ${FONT_MONO}`,
    'rgba(230,225,210,0.85)',
  );
  text(
    ctx,
    `${Math.ceil(night.power)}%`,
    168,
    H - 64,
    `bold 19px ${FONT_MONO}`,
    flash ? '#e05050' : low ? '#d08050' : 'rgba(230,225,210,0.9)',
  );
  // usage bars
  text(ctx, 'USAGE:', 28, H - 36, `bold 17px ${FONT_MONO}`, 'rgba(230,225,210,0.7)');
  const bars = night.usageBars();
  for (let i = 0; i < bars; i++) {
    const bx = 108 + i * 20;
    ctx.fillStyle =
      i < 2 ? '#5a9e5a' : i === 2 ? '#c9a94e' : i === 3 ? '#d0813e' : '#c04040';
    ctx.fillRect(bx, H - 52, 14, 22);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.strokeRect(bx, H - 52, 14, 22);
  }

  // time — smaller and tucked under the camera label while the monitor is up
  if (night.camUp) {
    text(ctx, night.hourLabel(), W - 32, 108, `bold 30px ${FONT_SERIF}`, 'rgba(235,228,210,0.85)', 'right');
  } else {
    text(ctx, night.hourLabel(), W - 32, 64, `bold 42px ${FONT_SERIF}`, 'rgba(235,228,210,0.9)', 'right');
  }
  text(
    ctx,
    night.overtime ? 'OVERTIME' : 'NIGHT 1',
    W - 32,
    night.camUp ? 130 : 92,
    `bold 16px ${FONT_MONO}`,
    'rgba(201,169,78,0.7)',
    'right',
  );

  // mute toggle
  const mutLabel = `SOUND ${Sound.isMuted() ? 'OFF' : 'ON'}  [M]`;
  text(ctx, mutLabel, 28, 34, `13px ${FONT_MONO}`, 'rgba(190,185,170,0.55)');
  addHit(20, 16, 170, 30, onToggleMute);

  if (low && !flash) {
    text(
      ctx,
      'GENERATOR CRITICAL',
      28,
      H - 88,
      `bold 14px ${FONT_MONO}`,
      '#d05050',
    );
  }
}

export function drawOfficeButtons(
  ctx: CanvasRenderingContext2D,
  night: NightState,
): void {
  // door / light control panels beside each doorway
  const panels: { side: 'left' | 'right'; x: number }[] = [
    { side: 'left', x: 306 },
    { side: 'right', x: 942 },
  ];
  for (const p of panels) {
    const doorOn = night.doors[p.side];
    const lightOn = night.lights[p.side];
    // panel plate
    ctx.fillStyle = 'rgba(12,11,17,0.92)';
    ctx.fillRect(p.x - 8, 330, 66, 190);
    ctx.strokeStyle = 'rgba(150,140,110,0.2)';
    ctx.strokeRect(p.x - 8, 330, 66, 190);

    // DOOR button
    ctx.fillStyle = doorOn ? '#8a2626' : '#3a1518';
    ctx.fillRect(p.x, 344, 50, 64);
    ctx.strokeStyle = doorOn ? '#ff9090' : 'rgba(200,120,120,0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, 344, 50, 64);
    text(ctx, 'DOOR', p.x + 25, 382, `bold 15px ${FONT_MONO}`, doorOn ? '#ffdada' : 'rgba(220,160,160,0.7)', 'center');
    addHit(p.x - 8, 336, 66, 80, () => night.toggleDoor(p.side));

    // LIGHT button
    ctx.fillStyle = lightOn ? '#9a8c50' : '#3a3628';
    ctx.fillRect(p.x, 428, 50, 64);
    ctx.strokeStyle = lightOn ? '#ffe9a0' : 'rgba(200,190,140,0.4)';
    ctx.strokeRect(p.x, 428, 50, 64);
    text(ctx, 'LIGHT', p.x + 25, 466, `bold 14px ${FONT_MONO}`, lightOn ? '#fff7d0' : 'rgba(210,200,160,0.7)', 'center');
    addHit(p.x - 8, 420, 66, 80, () => night.toggleLight(p.side));
  }
}

export function drawMonitorToggle(
  ctx: CanvasRenderingContext2D,
  night: NightState,
  t: number,
): void {
  const bob = Math.sin(t * 2) * 3;
  const bw = 300;
  const bx = W / 2 - bw / 2;
  const by = H - 52 + bob;
  ctx.fillStyle = 'rgba(14,13,20,0.9)';
  ctx.fillRect(bx, by, bw, 40);
  ctx.strokeStyle = 'rgba(201,169,78,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, bw, 40);
  text(
    ctx,
    night.camUp ? '▼  LOWER MONITOR' : '▲  MONITOR',
    W / 2,
    by + 27,
    `bold 18px ${FONT_MONO}`,
    'rgba(201,169,78,0.85)',
    'center',
  );
  addHit(bx, by, bw, 40, () => night.setCamUp(!night.camUp));
}

// -------------------------------------------------------------- camera view

const CAM_LAYOUT: { room: RoomId; x: number; y: number }[] = [
  { room: 'atrium', x: 1010, y: 452 },
  { room: 'workshop', x: 880, y: 500 },
  { room: 'stage', x: 1010, y: 500 },
  { room: 'gallery', x: 1140, y: 500 },
  { room: 'westhall', x: 880, y: 548 },
  { room: 'foyer', x: 1010, y: 548 },
  { room: 'easthall', x: 1140, y: 548 },
  { room: 'storage', x: 1010, y: 596 },
];

export function drawCameraView(
  ctx: CanvasRenderingContext2D,
  night: NightState,
  grain: Grain,
  t: number,
): void {
  const room = ROOMS[night.cam];
  room.draw(ctx, t, night.occupantsIn(night.cam));

  // slow camera pan
  // (pan is baked into room draw via occupant sway; add gentle drift here)
  const glitch = night.glitchT > 0 ? 1 : 0;
  const mins = Math.floor(((night.time % HOUR_SECONDS) / HOUR_SECONDS) * 60);
  const clock = `${night.hour === 0 ? 12 : night.hour}:${String(mins).padStart(2, '0')} AM`;
  cctvOverlay(ctx, `CAM ${String(room.cam).padStart(2, '0')} — ${room.name}`, t, grain, clock, glitch);

  // the anomaly: every feed is the same eye
  if (night.glitchT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, night.glitchT * 2);
    ctx.fillStyle = 'rgba(4,4,8,0.82)';
    ctx.fillRect(0, 0, W, H);
    // one enormous eye
    ctx.strokeStyle = 'rgba(207,169,255,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2 - 40, 190, 100, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(10,6,16,0.95)';
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2 - 40, 190, 100, 0, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, W / 2, H / 2 - 40, 130, 'rgba(207,169,255,0.30)', 1);
    ctx.fillStyle = '#cfa9ff';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2 - 40, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a0612';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2 - 40, 22, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'SIGNAL ANOMALY', W / 2, H / 2 + 140, `bold 26px ${FONT_MONO}`, 'rgba(220,90,90,0.9)', 'center');
    ctx.restore();
  }

  // Pip status when watching the atrium
  if (night.cam === 'atrium') {
    const st = night.pipStatus();
    const urgent = night.pipPhase >= 2;
    text(
      ctx,
      `PIP: ${st}`,
      40,
      H - 120,
      `bold 18px ${FONT_MONO}`,
      urgent && Math.sin(t * 10) > 0 ? '#e05050' : 'rgba(125,255,169,0.75)',
    );
  }
  // Brass reminder in his home
  if (night.cam === 'workshop') {
    text(
      ctx,
      'REMINDER: EXHIBIT 02 ADVANCES ONLY WHILE UNOBSERVED',
      40,
      H - 120,
      `13px ${FONT_MONO}`,
      'rgba(255,179,71,0.55)',
    );
  }

  // map panel
  ctx.fillStyle = 'rgba(8,8,12,0.88)';
  ctx.fillRect(856, 420, 388, 276);
  ctx.strokeStyle = 'rgba(201,169,78,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(856, 420, 388, 276);
  text(ctx, 'MUSEUM MAP', 876, 444, `bold 15px ${FONT_MONO}`, 'rgba(201,169,78,0.7)');

  for (const item of CAM_LAYOUT) {
    const spec = ROOMS[item.room];
    const active = night.cam === item.room;
    const bx = item.x - 55;
    const by = item.y;
    ctx.fillStyle = active ? 'rgba(201,169,78,0.25)' : 'rgba(20,19,28,0.95)';
    ctx.fillRect(bx, by, 110, 44);
    ctx.strokeStyle = active ? '#c9a94e' : 'rgba(150,140,110,0.3)';
    ctx.strokeRect(bx, by, 110, 44);
    text(
      ctx,
      `CAM ${String(spec.cam).padStart(2, '0')}`,
      bx + 55,
      by + 19,
      `bold 14px ${FONT_MONO}`,
      active ? '#ffe9b0' : 'rgba(210,200,180,0.8)',
      'center',
    );
    text(
      ctx,
      spec.name,
      bx + 55,
      by + 36,
      `9px ${FONT_MONO}`,
      active ? 'rgba(255,233,176,0.8)' : 'rgba(180,170,150,0.55)',
      'center',
    );
    addHit(bx, by, 110, 44, () => night.selectCam(item.room));
  }
  // YOU marker
  ctx.fillStyle = 'rgba(90,158,90,0.2)';
  ctx.fillRect(980, 648, 140, 30);
  ctx.strokeStyle = 'rgba(120,200,120,0.5)';
  ctx.strokeRect(980, 648, 140, 30);
  text(ctx, 'YOU', 1050, 668, `bold 13px ${FONT_MONO}`, 'rgba(150,220,150,0.8)', 'center');
}

// --------------------------------------------------------------- game over

export const KILLER_LINES: Record<string, string> = {
  vesper: 'The cards always said it would end like this.',
  brass: 'He only ever needed you to look away.',
  maestro: 'You simply fell out of tempo.',
  pip: 'The show needed one more volunteer.',
};

export function drawGameOver(
  ctx: CanvasRenderingContext2D,
  grain: Grain,
  t: number,
  killer: string,
  hourLabel: string,
  onRetry: () => void,
  onMenu: () => void,
): void {
  ctx.fillStyle = '#020203';
  ctx.fillRect(0, 0, W, H);
  grain.draw(ctx, 0.35 + 0.1 * Math.sin(t * 30));
  scanlines(ctx, 0.2);
  // torn bands
  for (let i = 0; i < 3; i++) {
    if (Math.random() < 0.4) {
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(0, Math.random() * H, W, 2 + Math.random() * 10);
    }
  }

  const flick = Math.random() < 0.08 ? 0.4 : 1;
  text(ctx, 'GAME OVER', W / 2, 250, `bold 96px ${FONT_SERIF}`, `rgba(200,60,60,${0.9 * flick})`, 'center');
  text(ctx, KILLER_LINES[killer] ?? '', W / 2, 310, `italic 24px ${FONT_SERIF}`, 'rgba(190,180,165,0.75)', 'center');
  text(ctx, `you lasted until ${hourLabel}`, W / 2, 352, `16px ${FONT_MONO}`, 'rgba(160,150,135,0.6)', 'center');
  text(
    ctx,
    'THE HOLLOW CREEK PRESERVATION SOCIETY THANKS YOU FOR YOUR SERVICE.',
    W / 2,
    396,
    `13px ${FONT_MONO}`,
    'rgba(140,130,120,0.45)',
    'center',
  );

  // the killer's eyes linger in the static
  const who = killer as keyof typeof EYE_COLOR;
  const ey = 470 + Math.sin(t * 1.4) * 4;
  glow(ctx, W / 2, ey, 60, EYE_COLOR[who], 0.5);
  ctx.fillStyle = EYE_COLOR[who];
  ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 2.2);
  ctx.beginPath();
  ctx.arc(W / 2 - 22, ey, 5, 0, Math.PI * 2);
  ctx.arc(W / 2 + 22, ey, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  button(ctx, W / 2 - 300, 560, 280, 52, 'RETRY NIGHT', {});
  addHit(W / 2 - 300, 560, 280, 52, onRetry);
  button(ctx, W / 2 + 20, 560, 280, 52, 'MAIN MENU', { accent: '#9a8f78' });
  addHit(W / 2 + 20, 560, 280, 52, onMenu);
  vignette(ctx, 0.8);
}

// --------------------------------------------------------------------- win

export function drawWin(
  ctx: CanvasRenderingContext2D,
  grain: Grain,
  t: number,
  night: NightState,
  firstClear: boolean,
  onOvertime: () => void,
  onMenu: () => void,
): void {
  // dawn
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d1020');
  g.addColorStop(0.6, '#1a1626');
  g.addColorStop(1, '#0a0a10');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  glow(ctx, W / 2, -80, 500, 'rgba(255,190,120,0.10)', 1);

  text(ctx, '6:00 AM', W / 2, 140, `bold 110px ${FONT_SERIF}`, '#e8d9a8', 'center');
  text(ctx, 'SHIFT COMPLETE', W / 2, 190, `bold 22px ${FONT_MONO}`, 'rgba(201,169,78,0.8)', 'center');

  // paycheck
  const px = 320;
  const py = 230;
  const pw = 640;
  const ph = 250;
  ctx.save();
  ctx.translate(W / 2, py + ph / 2);
  ctx.rotate(-0.008);
  ctx.translate(-W / 2, -(py + ph / 2));
  ctx.fillStyle = 'rgba(208,200,180,0.95)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = 'rgba(60,55,45,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  text(ctx, 'HOLLOW CREEK PRESERVATION SOCIETY', W / 2, py + 40, `bold 20px ${FONT_SERIF}`, '#241c12', 'center');
  ctx.strokeStyle = 'rgba(60,55,45,0.3)';
  ctx.beginPath();
  ctx.moveTo(px + 30, py + 56);
  ctx.lineTo(px + pw - 30, py + 56);
  ctx.stroke();
  text(ctx, 'PAY TO THE ORDER OF:   NIGHT WATCHMAN', px + 40, py + 92, `16px ${FONT_MONO}`, '#2a2118');
  text(ctx, 'AMOUNT:   $96.20', px + 40, py + 120, `16px ${FONT_MONO}`, '#2a2118');
  text(ctx, 'DATE:   NOV 14 1987', px + 40, py + 148, `16px ${FONT_MONO}`, '#2a2118');
  text(ctx, 'MEMO:   DO NOT DISCUSS WHAT YOU SAW.', px + 40, py + 176, `16px ${FONT_MONO}`, '#2a2118');
  // stamp
  ctx.save();
  ctx.translate(px + pw - 120, py + 130);
  ctx.rotate(-0.25);
  ctx.strokeStyle = 'rgba(160,50,50,0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(-80, -22, 160, 44);
  text(ctx, 'PAID IN FULL', 0, 8, `bold 22px ${FONT_SERIF}`, 'rgba(160,50,50,0.7)', 'center');
  ctx.restore();
  ctx.restore();

  // stats
  const stats: [string, string][] = [
    ['POWER REMAINING', `${Math.ceil(night.power)}%`],
    ['CLOSE CALLS', `${night.closeCalls}`],
    ['PIP TURNED AWAY', `${night.pipBangs}`],
    ['CAMERAS CHECKED', `${night.camsChecked}`],
  ];
  stats.forEach(([k, v], i) => {
    const sx = 360 + (i % 2) * 320;
    const sy = 530 + Math.floor(i / 2) * 40;
    text(ctx, `${k}:`, sx, sy, `15px ${FONT_MONO}`, 'rgba(180,172,155,0.7)');
    text(ctx, v, sx + 250, sy, `bold 15px ${FONT_MONO}`, 'rgba(230,220,200,0.9)', 'right');
  });

  if (night.overtime) {
    wrap(
      ctx,
      'They let you leave twice now. The Society has asked whether you would consider a permanent position. The letter was signed E.M. Nobody named E. Marlowe has answered the Society telephone in thirty-three years.',
      320, 618, 640, 20, `italic 14px ${FONT_SERIF}`, 'rgba(190,180,165,0.6)',
    );
  } else if (firstClear) {
    text(ctx, 'OVERTIME SHIFT UNLOCKED', W / 2, 612, `bold 18px ${FONT_MONO}`, 'rgba(201,169,78,0.9)', 'center');
  }

  const by = 648;
  if (!night.overtime) {
    button(ctx, W / 2 - 300, by, 280, 48, 'OVERTIME SHIFT', { accent: '#b06a5a' });
    addHit(W / 2 - 300, by, 280, 48, onOvertime);
  }
  button(ctx, W / 2 + 20, by, 280, 48, 'MAIN MENU', { accent: '#9a8f78' });
  addHit(W / 2 + 20, by, 280, 48, onMenu);

  grain.draw(ctx, 0.04);
  vignette(ctx, 0.5);
  void t;
}

/** The brief "6 AM" beat right before the win screen. */
export function drawSixAM(ctx: CanvasRenderingContext2D, t: number): void {
  ctx.fillStyle = '#040406';
  ctx.fillRect(0, 0, W, H);
  const fade = Math.min(1, t / 0.6);
  ctx.globalAlpha = fade;
  text(ctx, '6:00 AM', W / 2, H / 2 + 30, `bold 140px ${FONT_SERIF}`, '#e8d9a8', 'center');
  ctx.globalAlpha = 1;
  glow(ctx, W / 2, H / 2, 400, 'rgba(255,220,150,0.05)', 1);
}

// -------------------------------------------------------------------- lore

export const FINCH_PAGES: string[][] = [
  [
    'AURELIA FINCH — JOURNAL, 1934',
    'Edmund wanted wonders. I built him clockwork that could smile, that could bow, that could play a waltz without tiring. He asked for more. I asked why the mainsprings had to be so very large.',
    'He said: "A wonder must be able to hold you."',
    'I should have taken the train that night.',
  ],
  [
    'JOURNAL, 1939',
    'They know the show by heart now. Every night the same waltz, every night the same bow. Vesper dealt her cards to an empty room for an hour and I could not stop her.',
    'Her card never changes. The same word, over and over, in a hand no one taught her.',
    'I will not write the word here.',
  ],
  [
    'JOURNAL, 1946',
    'Edmund says the museum must never close, not even at night. Someone must keep the mainsprings wound. Someone must keep them company.',
    'I told him no.',
    'He told me I was already part of the collection.',
    'I have stopped signing these pages. My hands are so cold, and they keep perfect time.',
  ],
  [
    'JOURNAL, 1954',
    'The fire was a mercy. It was meant to be an ending.',
    'But springs do not burn, Aurelia. Springs hold whatever you wind into them, and what I wound into them was thirty years of wanting to finish the show.',
    'The new watchman is a nice man. He whistles while he makes his rounds. He whistles in E minor without knowing why.',
  ],
  [
    'IF YOU FOUND THIS',
    'Then you are the night watch now, and I am sorry.',
    'Keep the doors shut. Keep the lights brief. Watch the soldier, slow the conductor, and never ignore the little one.',
    'Above all: do not let them finish the waltz.',
    'They only want to finish the waltz.',
    '— A.F.',
  ],
];

export function drawLore(
  ctx: CanvasRenderingContext2D,
  grain: Grain,
  page: number,
  onPrev: () => void,
  onNext: () => void,
  onBack: () => void,
): void {
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, W, H);
  const lines = FINCH_PAGES[page];
  const px = 250;
  const py = 80;
  const pw = 780;
  const ph = 520;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(0.004);
  ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = 'rgba(196,188,168,0.93)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = 'rgba(60,55,45,0.5)';
  ctx.strokeRect(px, py, pw, ph);
  // burn marks on the corner
  ctx.fillStyle = 'rgba(40,30,22,0.35)';
  ctx.beginPath();
  ctx.moveTo(px + pw, py + ph);
  ctx.lineTo(px + pw - 90, py + ph);
  ctx.quadraticCurveTo(px + pw, py + ph - 60, px + pw, py + ph - 100);
  ctx.fill();

  let y = py + 56;
  text(ctx, lines[0], W / 2, y, `bold 26px ${FONT_SERIF}`, '#221a10', 'center');
  y += 40;
  for (let i = 1; i < lines.length; i++) {
    y = wrap(ctx, lines[i], px + 60, y, pw - 120, 26, `17px ${FONT_SERIF}`, 'rgba(38,30,22,0.88)') + 12;
  }
  ctx.restore();

  text(ctx, `page ${page + 1} of ${FINCH_PAGES.length}`, W / 2, py + ph + 40, `14px ${FONT_MONO}`, 'rgba(170,160,140,0.6)', 'center');

  button(ctx, 250, 650, 130, 44, 'PREV', { small: true, disabled: page === 0 });
  if (page > 0) addHit(250, 650, 130, 44, onPrev);
  button(ctx, 900, 650, 130, 44, 'NEXT', { small: true, disabled: page === FINCH_PAGES.length - 1 });
  if (page < FINCH_PAGES.length - 1) addHit(900, 650, 130, 44, onNext);
  button(ctx, W / 2 - 90, 650, 180, 44, 'BACK', { small: true });
  addHit(W / 2 - 90, 650, 180, 44, onBack);
  grain.draw(ctx, 0.06);
  vignette(ctx, 0.6);
}

// ------------------------------------------------------------------- pause

export function drawPause(
  ctx: CanvasRenderingContext2D,
  onResume: () => void,
  onRestart: () => void,
  onMute: () => void,
  onMenu: () => void,
): void {
  ctx.fillStyle = 'rgba(3,3,6,0.82)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, 200, `bold 64px ${FONT_SERIF}`, '#c9a94e', 'center');
  text(ctx, 'the exhibits are patient', W / 2, 240, `italic 18px ${FONT_SERIF}`, 'rgba(180,170,155,0.6)', 'center');

  const items: [string, () => void][] = [
    ['RESUME', onResume],
    ['RESTART NIGHT', onRestart],
    [`SOUND ${Sound.isMuted() ? 'OFF' : 'ON'}`, onMute],
    ['MAIN MENU', onMenu],
  ];
  items.forEach(([label, cb], i) => {
    const y = 300 + i * 66;
    button(ctx, W / 2 - 150, y, 300, 50, label, { small: true });
    addHit(W / 2 - 150, y, 300, 50, cb);
  });
}

// --------------------------------------------------------------- HUD extras

/** Small toast for hidden discoveries. */
export function drawToast(ctx: CanvasRenderingContext2D, msg: string, t: number): void {
  const a = Math.min(1, t * 2) * (t > 4 ? Math.max(0, 1 - (t - 4) / 1.2) : 1);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(10,10,14,0.85)';
  ctx.fillRect(W / 2 - 260, 20, 520, 40);
  ctx.strokeStyle = 'rgba(201,169,78,0.4)';
  ctx.strokeRect(W / 2 - 260, 20, 520, 40);
  text(ctx, msg, W / 2, 46, `14px ${FONT_MONO}`, 'rgba(220,210,190,0.85)', 'center');
  ctx.restore();
}
