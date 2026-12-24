/**
 * Animatronic sprite construction.
 *
 * Every character is drawn with canvas paths in a local space where the figure
 * stands on y = 0 and is `1` unit tall, then scaled into place. Nothing here is
 * loaded from disk: the whole cast is geometry plus gradients.
 */

import type { AnimatronicId } from "../types";

export interface Pose {
  /** Seconds since the page loaded, for idle twitching. */
  t: number;
  /** 0 = pitch black, 1 = fully lit. */
  light: number;
  /** 0..1, how hard the eyes burn. */
  eyes: number;
  /** 0..1 lunge progress toward the viewer. */
  lunge?: number;
  /** Seed for deterministic jitter. */
  seed?: number;
}

function jitter(t: number, speed: number, seed = 0) {
  return Math.sin(t * speed + seed * 7.13) * 0.5 + Math.sin(t * speed * 2.37 + seed * 3.1) * 0.5;
}

function ctxSaveShade(ctx: CanvasRenderingContext2D, light: number) {
  // Everything is drawn in near-black and lifted by a light term, so the
  // animatronics sit in the room's lighting instead of floating above it.
  ctx.save();
  ctx.globalAlpha = 0.06 + light * 0.94;
}

/** A bowling-pin silhouette, filled with the current fill style. */
export function pinPath(ctx: CanvasRenderingContext2D, cx: number, top: number, h: number, w: number) {
  const b = top + h;
  const hw = w / 2;
  ctx.beginPath();
  // Crown
  ctx.moveTo(cx - hw * 0.62, top + h * 0.14);
  ctx.bezierCurveTo(cx - hw * 0.72, top - h * 0.02, cx + hw * 0.72, top - h * 0.02, cx + hw * 0.62, top + h * 0.14);
  // Shoulder into neck
  ctx.bezierCurveTo(cx + hw * 0.5, top + h * 0.26, cx + hw * 0.34, top + h * 0.3, cx + hw * 0.32, top + h * 0.38);
  // Belly
  ctx.bezierCurveTo(cx + hw * 0.3, top + h * 0.46, cx + hw, top + h * 0.62, cx + hw, top + h * 0.76);
  // Base
  ctx.bezierCurveTo(cx + hw, top + h * 0.92, cx + hw * 0.86, b, cx + hw * 0.7, b);
  ctx.lineTo(cx - hw * 0.7, b);
  ctx.bezierCurveTo(cx - hw * 0.86, b, cx - hw, top + h * 0.92, cx - hw, top + h * 0.76);
  ctx.bezierCurveTo(cx - hw, top + h * 0.62, cx - hw * 0.3, top + h * 0.46, cx - hw * 0.32, top + h * 0.38);
  ctx.bezierCurveTo(cx - hw * 0.34, top + h * 0.3, cx - hw * 0.5, top + h * 0.26, cx - hw * 0.62, top + h * 0.14);
  ctx.closePath();
}

function crackedSkin(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, seed: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = "rgba(20,16,14,0.85)";
  ctx.lineWidth = Math.max(0.6, r * 0.02);
  let s = seed * 991;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  for (let i = 0; i < 7; i++) {
    let x = cx + (rnd() - 0.5) * r * 1.4;
    let y = cy + (rnd() - 0.5) * r * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < steps; k++) {
      x += (rnd() - 0.5) * r * 0.5;
      y += (rnd() - 0.5) * r * 0.5;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function eye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  glow: number,
  color = "255,60,40",
) {
  ctx.save();
  // Socket
  ctx.fillStyle = "#050406";
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.12, 0, 0, Math.PI * 2);
  ctx.fill();
  if (glow > 0.02) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
    g.addColorStop(0, `rgba(${color},${0.95 * glow})`);
    g.addColorStop(0.28, `rgba(${color},${0.5 * glow})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = `rgba(${color},${0.95 * glow})`;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// MISTER SPARE — lane attendant. Pin body, wide painted grin, carries a ball.
// ---------------------------------------------------------------------------

export function drawSpare(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, p: Pose) {
  const tw = jitter(p.t, 1.7, p.seed ?? 1);
  const lung = p.lunge ?? 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(tw * 0.006);
  ctxSaveShade(ctx, p.light);

  const H = 1;
  // Long, thin legs.
  ctx.strokeStyle = "#151216";
  ctx.lineWidth = 0.032;
  ctx.lineCap = "round";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sgn * 0.075, -0.42);
    ctx.quadraticCurveTo(sgn * 0.1, -0.22, sgn * 0.085 + tw * 0.01, -0.02);
    ctx.stroke();
    // Shoe
    ctx.fillStyle = "#0d0b0e";
    ctx.beginPath();
    ctx.ellipse(sgn * 0.09, -0.012, 0.05, 0.022, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Torso: mustard bowling shirt, unbuttoned over a pale pin chest.
  const torsoGrad = ctx.createLinearGradient(-0.2, -0.78, 0.2, -0.34);
  torsoGrad.addColorStop(0, "#8a6520");
  torsoGrad.addColorStop(0.45, "#b8862b");
  torsoGrad.addColorStop(1, "#5d4315");
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(-0.155, -0.74);
  ctx.quadraticCurveTo(-0.185, -0.56, -0.135, -0.38);
  ctx.lineTo(0.135, -0.38);
  ctx.quadraticCurveTo(0.185, -0.56, 0.155, -0.74);
  ctx.quadraticCurveTo(0, -0.8, -0.155, -0.74);
  ctx.closePath();
  ctx.fill();

  // Collar + name patch
  ctx.fillStyle = "#d8cfb4";
  ctx.beginPath();
  ctx.moveTo(-0.05, -0.755);
  ctx.lineTo(0, -0.69);
  ctx.lineTo(0.05, -0.755);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(210,40,30,0.85)";
  ctx.beginPath();
  ctx.ellipse(0.1, -0.63, 0.028, 0.02, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // League stripe
  ctx.strokeStyle = "rgba(30,20,14,0.55)";
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.moveTo(-0.14, -0.46);
  ctx.lineTo(0.14, -0.46);
  ctx.stroke();

  // Left arm hangs, right arm holds the ball.
  ctx.strokeStyle = "#b8862b";
  ctx.lineWidth = 0.045;
  ctx.beginPath();
  ctx.moveTo(-0.15, -0.71);
  ctx.quadraticCurveTo(-0.25, -0.6, -0.225, -0.44);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.15, -0.71);
  ctx.quadraticCurveTo(0.26, -0.58, 0.245, -0.42);
  ctx.stroke();
  // Hands
  ctx.fillStyle = "#cfc6ad";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sgn * 0.228, -0.425, 0.028, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bowling ball, held low. Drilled with three holes.
  const ballX = 0.265;
  const ballY = -0.335 + lung * 0.02;
  const ballR = 0.082;
  const bg = ctx.createRadialGradient(ballX - ballR * 0.4, ballY - ballR * 0.4, ballR * 0.1, ballX, ballY, ballR);
  bg.addColorStop(0, "#3a2f6b");
  bg.addColorStop(0.55, "#1d1740");
  bg.addColorStop(1, "#0a0818");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#05040a";
  for (let i = 0; i < 3; i++) {
    const a = -2.2 + i * 0.32;
    ctx.beginPath();
    ctx.ellipse(ballX + Math.cos(a) * ballR * 0.42, ballY + Math.sin(a) * ballR * 0.42, ballR * 0.11, ballR * 0.14, a, 0, Math.PI * 2);
    ctx.fill();
  }
  // Highlight
  ctx.fillStyle = "rgba(200,210,255,0.16)";
  ctx.beginPath();
  ctx.ellipse(ballX - ballR * 0.35, ballY - ballR * 0.42, ballR * 0.3, ballR * 0.18, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // ---- Head: a porcelain pin head, upright, with a painted face.
  const headY = -0.9;
  const headH = 0.34;
  const headW = 0.2;
  ctx.save();
  ctx.translate(0, 0);
  ctx.rotate(tw * 0.02 + lung * 0.05);
  const skin = ctx.createLinearGradient(-headW, headY, headW, headY + headH);
  skin.addColorStop(0, "#5d564c");
  skin.addColorStop(0.35, "#d9d0bc");
  skin.addColorStop(0.7, "#b3a894");
  skin.addColorStop(1, "#4a443c");
  ctx.fillStyle = skin;
  pinPath(ctx, 0, headY, headH, headW);
  ctx.fill();

  // Red neck stripes — the classic pin banding, repurposed as war paint.
  ctx.save();
  pinPath(ctx, 0, headY, headH, headW);
  ctx.clip();
  ctx.fillStyle = "rgba(150,26,26,0.9)";
  ctx.fillRect(-headW, headY + headH * 0.36, headW * 2, headH * 0.045);
  ctx.fillRect(-headW, headY + headH * 0.44, headW * 2, headH * 0.03);
  ctx.restore();

  crackedSkin(ctx, 0, headY + headH * 0.5, headW * 0.8, 3, 0.7);

  // Eyes — uneven, one bigger, both burning.
  const eyeGlow = p.eyes * (0.55 + 0.45 * Math.abs(Math.sin(p.t * 0.7)));
  eye(ctx, -0.052, headY + headH * 0.36, 0.032, eyeGlow, "255,54,36");
  eye(ctx, 0.055, headY + headH * 0.34, 0.038, eyeGlow * 0.85, "255,54,36");

  // The grin. Too wide, painted on, teeth painted as separate blocks.
  const grinY = headY + headH * 0.66;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-0.085, grinY - 0.014);
  ctx.quadraticCurveTo(0, grinY + 0.075, 0.085, grinY - 0.014);
  ctx.quadraticCurveTo(0, grinY + 0.028, -0.085, grinY - 0.014);
  ctx.closePath();
  ctx.fillStyle = "#1a0f0c";
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = "#e6dcc6";
  ctx.lineWidth = 0.012;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 0.026, grinY - 0.03);
    ctx.lineTo(i * 0.026, grinY + 0.08);
    ctx.stroke();
  }
  ctx.restore();

  // Painted cheeks
  ctx.fillStyle = "rgba(180,50,44,0.35)";
  ctx.beginPath();
  ctx.ellipse(-0.075, grinY - 0.045, 0.024, 0.014, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0.078, grinY - 0.045, 0.024, 0.014, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // The party hat he was given and never removed.
  ctx.save();
  ctx.translate(0.01, headY + 0.005);
  ctx.rotate(-0.16);
  const hatG = ctx.createLinearGradient(0, -0.16, 0, 0.02);
  hatG.addColorStop(0, "#2b8f86");
  hatG.addColorStop(1, "#124a46");
  ctx.fillStyle = hatG;
  ctx.beginPath();
  ctx.moveTo(-0.062, 0.012);
  ctx.lineTo(0.012, -0.155);
  ctx.lineTo(0.07, 0.012);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(230,220,190,0.5)";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-0.03 + i * 0.03, -0.02 - i * 0.03, 0.008, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore(); // head
  ctx.restore(); // figure
}

// ---------------------------------------------------------------------------
// DOLLY DROP — party host. Bowling-ball head, vinyl dress, sings the lullaby.
// ---------------------------------------------------------------------------

export function drawDolly(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, p: Pose) {
  const tw = jitter(p.t, 1.1, p.seed ?? 2);
  const sway = Math.sin(p.t * 0.9) * 0.012 + tw * 0.008;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctxSaveShade(ctx, p.light);

  // Dress: wide bell of lane-curtain vinyl with fringe.
  const dressG = ctx.createLinearGradient(-0.3, -0.6, 0.3, -0.1);
  dressG.addColorStop(0, "#6d1f2e");
  dressG.addColorStop(0.4, "#a8303f");
  dressG.addColorStop(1, "#4a1220");
  ctx.fillStyle = dressG;
  ctx.beginPath();
  ctx.moveTo(-0.075, -0.72);
  ctx.quadraticCurveTo(-0.12, -0.5, -0.24, -0.12);
  ctx.quadraticCurveTo(0, -0.045, 0.24, -0.12);
  ctx.quadraticCurveTo(0.12, -0.5, 0.075, -0.72);
  ctx.closePath();
  ctx.fill();

  // Polka dots
  ctx.fillStyle = "rgba(240,226,196,0.28)";
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rr = 0.05 + (i % 3) * 0.045;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rr * 1.7, -0.42 + Math.sin(a) * rr * 1.9, 0.011, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fringe hem
  ctx.strokeStyle = "#2a0a12";
  ctx.lineWidth = 0.012;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 0.043, -0.13);
    ctx.lineTo(i * 0.043 + sway * 2, -0.055);
    ctx.stroke();
  }

  // Thin arms, doll joints, hands folded at the waist.
  ctx.strokeStyle = "#c3b9a4";
  ctx.lineWidth = 0.026;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-0.085, -0.69);
  ctx.quadraticCurveTo(-0.2, -0.6, -0.135, -0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.085, -0.69);
  ctx.quadraticCurveTo(0.2, -0.6, 0.135, -0.5);
  ctx.stroke();
  ctx.fillStyle = "#b8ae99";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sgn * 0.132, -0.497, 0.022, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shoulder ball joints
  ctx.fillStyle = "#8c8272";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sgn * 0.083, -0.695, 0.021, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Head: a huge house bowling ball. Three finger holes read as a face.
  const hx = sway;
  const hy = -0.9;
  const hr = 0.175;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(sway * 0.6);
  const bg = ctx.createRadialGradient(-hr * 0.4, -hr * 0.45, hr * 0.08, 0, 0, hr);
  bg.addColorStop(0, "#1f6f6a");
  bg.addColorStop(0.5, "#0f3d3b");
  bg.addColorStop(1, "#04100f");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, hr, 0, Math.PI * 2);
  ctx.fill();

  // Marble swirls in the ball resin.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, hr, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha *= 0.4;
  ctx.strokeStyle = "#5fd0c4";
  ctx.lineWidth = 0.01;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 2; a += 0.2) {
      const r = hr * (0.3 + i * 0.12) + Math.sin(a * 3 + i) * hr * 0.09;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.9;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Highlight
  ctx.fillStyle = "rgba(190,255,246,0.18)";
  ctx.beginPath();
  ctx.ellipse(-hr * 0.4, -hr * 0.48, hr * 0.34, hr * 0.2, -0.7, 0, Math.PI * 2);
  ctx.fill();

  // Two holes = eyes. The third = the mouth, and it is not round.
  const eyeGlow = p.eyes * (0.5 + 0.5 * Math.abs(Math.sin(p.t * 1.4 + 1)));
  eye(ctx, -hr * 0.36, -hr * 0.16, hr * 0.19, eyeGlow, "120,255,240");
  eye(ctx, hr * 0.36, -hr * 0.16, hr * 0.19, eyeGlow * 0.9, "120,255,240");

  // Mouth hole: an open socket that widens when she "sings".
  const sing = Math.abs(Math.sin(p.t * 2.1)) * 0.5 + 0.5;
  ctx.save();
  ctx.translate(0, hr * 0.42);
  ctx.fillStyle = "#020606";
  ctx.beginPath();
  ctx.ellipse(0, 0, hr * 0.26, hr * (0.1 + sing * 0.09), 0, 0, Math.PI * 2);
  ctx.fill();
  // Something pale and ridged inside the throat.
  ctx.fillStyle = "rgba(226,214,190,0.5)";
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(i * hr * 0.09, -hr * 0.02, hr * 0.032, hr * (0.05 + sing * 0.03), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Party hat, permanently riveted on.
  ctx.save();
  ctx.translate(hr * 0.06, -hr * 0.86);
  ctx.rotate(0.24);
  const hatG = ctx.createLinearGradient(0, -hr * 0.9, 0, 0.02);
  hatG.addColorStop(0, "#d9a12c");
  hatG.addColorStop(1, "#7a4d0c");
  ctx.fillStyle = hatG;
  ctx.beginPath();
  ctx.moveTo(-hr * 0.36, 0.01);
  ctx.lineTo(0, -hr * 0.82);
  ctx.lineTo(hr * 0.36, 0.01);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2b8f86";
  ctx.beginPath();
  ctx.moveTo(-hr * 0.2, -hr * 0.34);
  ctx.lineTo(hr * 0.2, -hr * 0.34);
  ctx.lineTo(hr * 0.1, -hr * 0.56);
  ctx.lineTo(-hr * 0.1, -hr * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f0e2c4";
  ctx.beginPath();
  ctx.arc(0, -hr * 0.86, hr * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore(); // head
  ctx.restore();
}

// ---------------------------------------------------------------------------
// THE GUTTER — what lives under the lanes. Pins, wire, one enormous eye.
// ---------------------------------------------------------------------------

export function drawGutter(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, p: Pose) {
  const tw = jitter(p.t, 2.3, p.seed ?? 3);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctxSaveShade(ctx, p.light);

  // A knot of pin-necks fanning out from a central mass.
  const limbs = 9;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + tw * 0.06;
    const len = 0.32 + ((i * 37) % 10) / 22 + Math.sin(p.t * 1.4 + i) * 0.02;
    const ex = Math.cos(a) * len;
    const ey = Math.sin(a) * len * 0.82;
    ctx.strokeStyle = i % 3 === 0 ? "#c9c0aa" : "#8f8574";
    ctx.lineWidth = 0.016 + (i % 4) * 0.007;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 0.08, Math.sin(a) * 0.06);
    ctx.quadraticCurveTo(ex * 0.5, ey * 0.5 + 0.06, ex, ey);
    ctx.stroke();
    // A pin head on the end of some of them.
    if (i % 2 === 0) {
      ctx.fillStyle = "#ded4bd";
      ctx.beginPath();
      ctx.ellipse(ex, ey, 0.022, 0.03, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(150,26,26,0.9)";
      ctx.fillRect(ex - 0.02, ey - 0.004, 0.04, 0.006);
    }
  }

  // Central mass
  const mg = ctx.createRadialGradient(-0.05, -0.06, 0.02, 0, 0, 0.24);
  mg.addColorStop(0, "#3c2a22");
  mg.addColorStop(0.6, "#1b1210");
  mg.addColorStop(1, "#080505");
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.2, 0.16, tw * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // One eye. It does not blink.
  const eyeGlow = p.eyes;
  eye(ctx, 0, -0.01, 0.062, eyeGlow, "255,180,40");
  // Iris ring
  if (eyeGlow > 0.05) {
    ctx.save();
    ctx.globalAlpha *= eyeGlow;
    ctx.strokeStyle = "rgba(255,220,140,0.55)";
    ctx.lineWidth = 0.006;
    ctx.beginPath();
    ctx.arc(0, -0.01, 0.042, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Grease drips
  ctx.strokeStyle = "rgba(10,8,6,0.7)";
  ctx.lineWidth = 0.008;
  for (let i = 0; i < 5; i++) {
    const px = -0.14 + i * 0.07;
    ctx.beginPath();
    ctx.moveTo(px, 0.09);
    ctx.lineTo(px + tw * 0.004, 0.16 + Math.sin(p.t + i) * 0.01);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawAnimatronic(
  ctx: CanvasRenderingContext2D,
  id: AnimatronicId,
  x: number,
  y: number,
  scale: number,
  p: Pose,
) {
  if (id === "spare") drawSpare(ctx, x, y, scale, p);
  else if (id === "dolly") drawDolly(ctx, x, y, scale, p);
  else drawGutter(ctx, x, y, scale, p);
}

// ---------------------------------------------------------------------------
// Full-screen jumpscare faces.
// ---------------------------------------------------------------------------

export function drawJumpscareFace(
  ctx: CanvasRenderingContext2D,
  who: AnimatronicId | "powerout",
  t: number,
  w: number,
  h: number,
) {
  ctx.save();
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);

  const zoom = 1 + t * 0.55;
  const shake = Math.min(1, t * 8);
  const sx = (Math.random() - 0.5) * 44 * shake;
  const sy = (Math.random() - 0.5) * 44 * shake;

  ctx.translate(w / 2 + sx, h / 2 + sy);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h / 2);

  const cx = w / 2;
  const cy = h / 2;

  // Sickly light behind the face
  const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, w * 0.7);
  const tint = who === "dolly" ? "40,120,110" : who === "gutter" ? "120,80,20" : "110,20,16";
  g.addColorStop(0, `rgba(${tint},0.55)`);
  g.addColorStop(0.5, `rgba(${tint},0.18)`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  if (who === "gutter") {
    // A mouth of pins, opened wide.
    ctx.save();
    ctx.translate(cx, cy);
    const sc = h / 380;
    ctx.scale(sc, sc);
    // Throat
    ctx.fillStyle = "#060303";
    ctx.beginPath();
    ctx.ellipse(0, 0, 190, 220, 0, 0, Math.PI * 2);
    ctx.fill();
    // Teeth: bowling pins, pointing inward.
    for (let ring = 0; ring < 2; ring++) {
      const n = ring === 0 ? 14 : 10;
      const r = ring === 0 ? 180 : 120;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (ring ? 0.2 : 0) + Math.sin(t * 9 + i) * 0.02;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r * 1.1;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + Math.PI / 2);
        const grad = ctx.createLinearGradient(0, -40, 0, 40);
        grad.addColorStop(0, "#efe6cf");
        grad.addColorStop(1, "#8b8071");
        ctx.fillStyle = grad;
        pinPath(ctx, 0, -46, 92, 34);
        ctx.fill();
        ctx.fillStyle = "rgba(150,20,20,0.85)";
        ctx.fillRect(-17, -6, 34, 5);
        ctx.restore();
      }
    }
    // Eye
    eye(ctx, 0, -20, 60, 1, "255,180,40");
    ctx.restore();
  } else if (who === "dolly") {
    const sc = h / 420;
    ctx.save();
    ctx.translate(cx, cy + 10);
    ctx.scale(sc, sc);
    const hr = 210;
    const bg = ctx.createRadialGradient(-hr * 0.4, -hr * 0.45, hr * 0.06, 0, 0, hr);
    bg.addColorStop(0, "#2a8f88");
    bg.addColorStop(0.5, "#0f3d3b");
    bg.addColorStop(1, "#020908");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, hr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(190,255,246,0.16)";
    ctx.beginPath();
    ctx.ellipse(-hr * 0.4, -hr * 0.48, hr * 0.34, hr * 0.18, -0.7, 0, Math.PI * 2);
    ctx.fill();
    eye(ctx, -hr * 0.36, -hr * 0.18, hr * 0.2, 1, "140,255,240");
    eye(ctx, hr * 0.36, -hr * 0.18, hr * 0.2, 1, "140,255,240");
    // Screaming mouth
    ctx.fillStyle = "#010404";
    ctx.beginPath();
    ctx.ellipse(0, hr * 0.46, hr * 0.34, hr * 0.3 + Math.sin(t * 20) * 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d8ccae";
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(i * hr * 0.09, hr * 0.26, hr * 0.035, hr * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    // Mister Spare, right in your face.
    const sc = h / 460;
    ctx.save();
    ctx.translate(cx, cy + 30);
    ctx.scale(sc, sc);
    const headW = 300;
    const headH = 500;
    const skin = ctx.createLinearGradient(-headW / 2, -headH / 2, headW / 2, headH / 2);
    skin.addColorStop(0, "#6b6459");
    skin.addColorStop(0.35, "#e2d9c5");
    skin.addColorStop(0.7, "#b3a894");
    skin.addColorStop(1, "#443f38");
    ctx.fillStyle = skin;
    pinPath(ctx, 0, -headH / 2, headH, headW);
    ctx.fill();
    ctx.save();
    pinPath(ctx, 0, -headH / 2, headH, headW);
    ctx.clip();
    ctx.fillStyle = "rgba(150,26,26,0.9)";
    ctx.fillRect(-headW, headH * 0.13, headW * 2, 18);
    ctx.fillRect(-headW, headH * 0.19, headW * 2, 12);
    crackedSkin(ctx, 0, 0, 150, 7, 0.85);
    ctx.restore();
    // Eyes, one much larger, both wild
    const eg = 0.85 + Math.sin(t * 40) * 0.15;
    eye(ctx, -78, -60, 46, eg, "255,54,36");
    eye(ctx, 82, -52, 58, eg, "255,54,36");
    // Grin, split wide
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-130, 44);
    ctx.quadraticCurveTo(0, 190, 130, 40);
    ctx.quadraticCurveTo(0, 96, -130, 44);
    ctx.closePath();
    ctx.fillStyle = "#0e0806";
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = "#efe5cf";
    ctx.lineWidth = 13;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 24, 20);
      ctx.lineTo(i * 26, 200);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  ctx.restore();

  // Hard white flash on the first frames
  if (t < 0.09) {
    ctx.fillStyle = `rgba(255,255,255,${0.9 * (1 - t / 0.09)})`;
    ctx.fillRect(0, 0, w, h);
  }
}
