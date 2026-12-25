export interface AnimatronicDrawOptions {
  x: number;
  y: number;
  scale: number;
  time: number;
  nightVision?: boolean;
  jawOpen?: number; // 0..1
  eyeGlow?: number; // 0..1.5
  headTilt?: number; // radians
  silhouetteOnly?: boolean;
  pose?: 'stage' | 'stalk' | 'door' | 'close' | 'jumpscare';
}

function drawGear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  teeth: number,
  angle: number,
  fill: string,
  stroke: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.78;
    const a = (i * Math.PI) / teeth;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = '#090b10';
  ctx.fill();
  ctx.restore();
}

/**
 * ORION THE BRASS OWL
 * Victorian brass-and-midnight-feathered clockwork owl with optical lens eyes and serrated gear-beak.
 */
export function drawOrion(ctx: CanvasRenderingContext2D, opts: AnimatronicDrawOptions): void {
  const {
    x,
    y,
    scale,
    time,
    nightVision = false,
    jawOpen = 0,
    eyeGlow = 1,
    headTilt = 0,
    pose = 'stalk',
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const brassDark = nightVision ? '#3e473f' : '#5f461e';
  const brassMid = nightVision ? '#788878' : '#a88138';
  const brassBright = nightVision ? '#b7cbb4' : '#e0b75e';
  const featherDark = nightVision ? '#161d17' : '#111626';
  const featherMid = nightVision ? '#273329' : '#1d253d';
  const velvet = nightVision ? '#2e3530' : '#4a1722';
  const eyeColor = nightVision ? '#e8ffe0' : '#ffbe3d';

  const breath = Math.sin(time * 2.2) * 3;
  const gearSpin = time * (pose === 'jumpscare' ? 7 : 0.7);

  // Broad feathered shoulders & brass plates
  ctx.fillStyle = featherDark;
  ctx.beginPath();
  ctx.ellipse(0, 95 + breath, 96, 128, 0, 0, Math.PI * 2);
  ctx.fill();

  // Layered midnight plumage
  ctx.strokeStyle = featherMid;
  ctx.lineWidth = 4;
  for (let row = 0; row < 4; row++) {
    for (let col = -3; col <= 3; col++) {
      ctx.beginPath();
      ctx.arc(col * 22, 48 + row * 28 + breath, 15, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }

  // Tattered Victorian velvet waistcoat
  ctx.fillStyle = velvet;
  ctx.beginPath();
  ctx.moveTo(-48, 22 + breath);
  ctx.lineTo(48, 22 + breath);
  ctx.lineTo(62, 165 + breath);
  ctx.lineTo(0, 185 + breath);
  ctx.lineTo(-62, 165 + breath);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = brassMid;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Exposed chest clockwork gears
  drawGear(ctx, -18, 86 + breath, 18, 8, gearSpin, brassMid, brassDark);
  drawGear(ctx, 18, 102 + breath, 14, 7, -gearSpin * 1.25, brassBright, brassDark);

  // Brass bow-tie / cravat clasp
  ctx.fillStyle = brassMid;
  ctx.beginPath();
  ctx.moveTo(-26, 26 + breath);
  ctx.lineTo(0, 38 + breath);
  ctx.lineTo(26, 26 + breath);
  ctx.lineTo(26, 48 + breath);
  ctx.lineTo(0, 38 + breath);
  ctx.lineTo(-26, 48 + breath);
  ctx.closePath();
  ctx.fill();

  // Shoulder pauldrons
  ctx.fillStyle = brassDark;
  ctx.strokeStyle = brassBright;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-86, 40 + breath, 28, 38, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(86, 40 + breath, 28, 38, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head assembly (tilts eerily)
  ctx.save();
  ctx.translate(0, -48 + breath * 0.5);
  ctx.rotate(headTilt + Math.sin(time * 1.1) * 0.035);

  // Brass tufted owl ear-horns
  ctx.fillStyle = brassMid;
  ctx.strokeStyle = brassDark;
  ctx.lineWidth = 2.5;
  // Left horn
  ctx.beginPath();
  ctx.moveTo(-54, -44);
  ctx.lineTo(-82, -104);
  ctx.lineTo(-24, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Right horn
  ctx.beginPath();
  ctx.moveTo(54, -44);
  ctx.lineTo(82, -104);
  ctx.lineTo(24, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Owl head dome
  const headGrad = ctx.createRadialGradient(-16, -24, 12, 0, 0, 82);
  headGrad.addColorStop(0, featherMid);
  headGrad.addColorStop(0.75, featherDark);
  headGrad.addColorStop(1, '#06080f');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(0, -4, 76, 68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = brassDark;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Brass facial disc plates (classic owl heart-disc)
  ctx.fillStyle = nightVision ? '#263027' : '#251d13';
  ctx.strokeStyle = brassMid;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-28, -8, 34, 0, Math.PI * 2);
  ctx.arc(28, -8, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hinged lower jaw / endoskeleton mouth cavity when jawOpen > 0
  if (jawOpen > 0.05) {
    const drop = jawOpen * 42;
    // Pitch-black throat cavity
    ctx.fillStyle = '#040305';
    ctx.beginPath();
    ctx.ellipse(0, 28 + drop * 0.45, 36, 18 + drop * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner metal endoskeleton struts & teeth
    ctx.fillStyle = nightVision ? '#a7bba7' : '#c9b48a';
    for (let i = -3; i <= 3; i++) {
      // Upper gear teeth
      ctx.beginPath();
      ctx.moveTo(i * 9 - 3, 18);
      ctx.lineTo(i * 9, 28 + jawOpen * 5);
      ctx.lineTo(i * 9 + 3, 18);
      ctx.fill();
      // Lower gear teeth
      ctx.beginPath();
      ctx.moveTo(i * 9 - 3, 38 + drop);
      ctx.lineTo(i * 9, 28 + drop - jawOpen * 4);
      ctx.lineTo(i * 9 + 3, 38 + drop);
      ctx.fill();
    }

    // Hinged brass lower beak
    ctx.fillStyle = brassDark;
    ctx.strokeStyle = brassBright;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 34 + drop);
    ctx.lineTo(0, 62 + drop);
    ctx.lineTo(22, 34 + drop);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Upper hooked brass beak
  const beakGrad = ctx.createLinearGradient(-16, 4, 16, 44);
  beakGrad.addColorStop(0, brassBright);
  beakGrad.addColorStop(1, brassDark);
  ctx.fillStyle = beakGrad;
  ctx.strokeStyle = '#140f08';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, 8);
  ctx.quadraticCurveTo(0, 2, 18, 8);
  ctx.lineTo(0, 44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Giant Clockwork Optical-Lens Eyes
  [-28, 28].forEach((ex, idx) => {
    // Brass lens bezel
    ctx.fillStyle = '#07080c';
    ctx.strokeStyle = brassBright;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ex, -10, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating iris aperture blades
    ctx.save();
    ctx.translate(ex, -10);
    ctx.rotate((idx === 0 ? 1 : -1) * gearSpin * 0.5);
    ctx.strokeStyle = brassMid;
    ctx.lineWidth = 1.6;
    for (let b = 0; b < 6; b++) {
      const a = (b * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.lineTo(Math.cos(a + 0.5) * 20, Math.sin(a + 0.5) * 20);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing optical core
    if (eyeGlow > 0.05) {
      ctx.save();
      const glowRadius = 18 * Math.min(1.5, eyeGlow);
      const rad = ctx.createRadialGradient(ex, -10, 1, ex, -10, glowRadius);
      rad.addColorStop(0, '#ffffff');
      rad.addColorStop(0.32, eyeColor);
      rad.addColorStop(1, 'rgba(255, 165, 30, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(ex, -10, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Tiny predatory pinprick pupil
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, -10, pose === 'jumpscare' ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });

  // Forehead brass observatory crest
  ctx.strokeStyle = brassBright;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -44, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.lineTo(0, -30);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

/**
 * VESPER THE VELVET MOTH
 * Porcelain lunar-moth puppet with cracked ivory mask, glowing crimson-amber compound eyes,
 * draped moth-eaten crimson wings, and needle-like articulated fingers.
 */
export function drawVesper(ctx: CanvasRenderingContext2D, opts: AnimatronicDrawOptions): void {
  const {
    x,
    y,
    scale,
    time,
    nightVision = false,
    jawOpen = 0,
    eyeGlow = 1,
    headTilt = 0,
    pose = 'stalk',
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const wingDark = nightVision ? '#222a23' : '#3a0e19';
  const wingMid = nightVision ? '#475448' : '#6e1d30';
  const wingSpot = nightVision ? '#9cb39c' : '#d6a44e';
  const porcelain = nightVision ? '#c7d9c4' : '#e6dfd1';
  const porcelainShade = nightVision ? '#7e907c' : '#a89c8a';
  const eyeColor = nightVision ? '#f0ffe8' : '#ff5e3a';

  const wingSpread = pose === 'jumpscare' ? 0.45 + Math.sin(time * 32) * 0.14 : Math.sin(time * 2.8) * 0.04;
  const hover = Math.sin(time * 2.4) * 4;

  // Moth cloak wings (left & right)
  [-1, 1].forEach((dir) => {
    ctx.save();
    ctx.translate(dir * 20, 20 + hover);
    ctx.rotate(dir * -wingSpread);

    // Upper wing lobe
    ctx.fillStyle = wingMid;
    ctx.strokeStyle = wingDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.bezierCurveTo(dir * 95, -80, dir * 155, -10, dir * 126, 70);
    ctx.bezierCurveTo(dir * 95, 110, dir * 45, 95, 0, 62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lower trailing wing lobe
    ctx.fillStyle = wingDark;
    ctx.beginPath();
    ctx.moveTo(0, 52);
    ctx.bezierCurveTo(dir * 86, 84, dir * 92, 162, dir * 42, 182);
    ctx.bezierCurveTo(dir * 16, 174, dir * 8, 128, 0, 108);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eerie false eyespots on wings
    ctx.fillStyle = '#0c090e';
    ctx.strokeStyle = wingSpot;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(dir * 78, 18, 22, 14, dir * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = wingSpot;
    ctx.beginPath();
    ctx.arc(dir * 78, 18, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Slender porcelain-and-velvet torso
  ctx.fillStyle = nightVision ? '#1c241d' : '#18111a';
  ctx.beginPath();
  ctx.ellipse(0, 88 + hover, 40, 92, 0, 0, Math.PI * 2);
  ctx.fill();

  // Articulated brass rib bands
  ctx.strokeStyle = wingSpot;
  ctx.lineWidth = 2.5;
  for (let r = 0; r < 4; r++) {
    ctx.beginPath();
    ctx.ellipse(0, 52 + r * 24 + hover, 32 - r * 3, 7, 0, 0, Math.PI);
    ctx.stroke();
  }

  // Long needle-like puppet hands reaching out
  [-1, 1].forEach((dir) => {
    const reachY = pose === 'jumpscare' ? -15 : 68;
    const reachX = pose === 'jumpscare' ? dir * 105 : dir * 68;
    ctx.strokeStyle = porcelainShade;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(dir * 28, 26 + hover);
    ctx.quadraticCurveTo(dir * 66, 54 + hover, reachX, reachY + hover);
    ctx.stroke();

    // Three spidery brass needle fingers
    ctx.strokeStyle = wingSpot;
    ctx.lineWidth = 2;
    for (let f = -1; f <= 1; f++) {
      ctx.beginPath();
      ctx.moveTo(reachX, reachY + hover);
      ctx.lineTo(reachX + dir * 24, reachY + hover + f * 15 - (pose === 'jumpscare' ? 12 : -14));
      ctx.stroke();
    }
  });

  // Porcelain Moth Head
  ctx.save();
  ctx.translate(0, -48 + hover * 0.6);
  ctx.rotate(headTilt + Math.sin(time * 1.9) * 0.05);

  // Feathery tarnished-gold antennae
  [-1, 1].forEach((dir) => {
    ctx.strokeStyle = wingSpot;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dir * 22, -52);
    ctx.quadraticCurveTo(dir * 58, -112, dir * 84, -96);
    ctx.stroke();

    // Plume barbs
    ctx.lineWidth = 1.6;
    for (let i = 1; i <= 6; i++) {
      const t = i / 7;
      const ax = dir * (22 + t * 58);
      const ay = -52 - Math.sin(t * Math.PI * 0.85) * 52;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + dir * 8, ay - 12);
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - dir * 5, ay - 11);
      ctx.stroke();
    }
  });

  // Cracked porcelain oval mask
  const maskGrad = ctx.createRadialGradient(-10, -22, 8, 0, 0, 74);
  maskGrad.addColorStop(0, porcelain);
  maskGrad.addColorStop(0.8, porcelainShade);
  maskGrad.addColorStop(1, '#3f3833');
  ctx.fillStyle = maskGrad;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.bezierCurveTo(60, -62, 64, 16, 0, 62 + jawOpen * 26);
  ctx.bezierCurveTo(-64, 16, -60, -62, 0, -64);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#181214';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Hairline porcelain fractures
  ctx.strokeStyle = '#241a1d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-34, -46);
  ctx.lineTo(-18, -22);
  ctx.lineTo(-24, 4);
  ctx.moveTo(28, -42);
  ctx.lineTo(14, -18);
  ctx.lineTo(36, 12);
  ctx.stroke();

  // Hollow weeping eye sockets + glowing compound lenses
  [-24, 24].forEach((ex) => {
    ctx.fillStyle = '#070508';
    ctx.beginPath();
    ctx.ellipse(ex, -8, 17, 22, ex < 0 ? -0.18 : 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Dark tear streaks down porcelain cheeks
    ctx.fillStyle = 'rgba(20, 10, 16, 0.55)';
    ctx.beginPath();
    ctx.moveTo(ex - 4, 12);
    ctx.lineTo(ex + 4, 12);
    ctx.lineTo(ex, 40);
    ctx.closePath();
    ctx.fill();

    if (eyeGlow > 0.05) {
      const r = 14 * Math.min(1.4, eyeGlow);
      const rad = ctx.createRadialGradient(ex, -8, 1, ex, -8, r);
      rad.addColorStop(0, '#fff7e6');
      rad.addColorStop(0.4, eyeColor);
      rad.addColorStop(1, 'rgba(255, 60, 30, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(ex, -8, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Porcelain split-mouth (opens unnaturally wide on jumpscare)
  ctx.fillStyle = '#070407';
  ctx.beginPath();
  ctx.ellipse(0, 30 + jawOpen * 12, 16 + jawOpen * 14, 5 + jawOpen * 26, 0, 0, Math.PI * 2);
  ctx.fill();

  if (jawOpen > 0.15) {
    // Inner brass mandibles
    ctx.strokeStyle = wingSpot;
    ctx.lineWidth = 2.5;
    [-1, 1].forEach((d) => {
      ctx.beginPath();
      ctx.moveTo(d * 22, 22 + jawOpen * 6);
      ctx.quadraticCurveTo(d * 10, 38 + jawOpen * 18, d * 4, 30 + jawOpen * 10);
      ctx.stroke();
    });
  }

  ctx.restore();
  ctx.restore();
}

/**
 * PENDULUM — THE CLOCKWORK MARIONETTE
 * Split sun/moon porcelain mask, swinging brass pendulum inside an exposed ribcage, spidery limbs.
 */
export function drawPendulum(
  ctx: CanvasRenderingContext2D,
  opts: AnimatronicDrawOptions & { stage?: 0 | 1 | 2 | 3 }
): void {
  const {
    x,
    y,
    scale,
    time,
    nightVision = false,
    jawOpen = 0,
    eyeGlow = 1,
    stage = 1,
    pose = 'stalk',
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const brass = nightVision ? '#98ad97' : '#d2a246';
  const moonWhite = nightVision ? '#cddfc8' : '#e7e4d8';
  const sunDark = nightVision ? '#202922' : '#1b1f33';
  const swing = Math.sin(time * (stage >= 2 || pose === 'jumpscare' ? 7 : 2.1)) * 0.42;

  // Suspension cables from shaft ceiling
  if (pose !== 'jumpscare') {
    ctx.strokeStyle = nightVision ? 'rgba(150,180,150,0.45)' : 'rgba(200,160,80,0.45)';
    ctx.lineWidth = 2;
    [-34, 0, 34].forEach((cx) => {
      ctx.beginPath();
      ctx.moveTo(cx, -260);
      ctx.lineTo(cx * 0.6, -50);
      ctx.stroke();
    });
  }

  // Exposed brass ribcage & swinging pendulum weight
  ctx.strokeStyle = brass;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 84, 38, 72, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-34, 84 + i * 20);
    ctx.quadraticCurveTo(0, 96 + i * 20, 34, 84 + i * 20);
    ctx.stroke();
  }

  // Swinging pendulum inside chest
  ctx.save();
  ctx.translate(0, 26);
  ctx.rotate(swing);
  ctx.strokeStyle = brass;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 128);
  ctx.stroke();
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.arc(0, 128, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Spidery clockwork arms
  [-1, 1].forEach((dir) => {
    const reach = stage >= 2 || pose === 'jumpscare' ? 1 : 0.3;
    ctx.strokeStyle = nightVision ? '#6e806e' : '#7b6233';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(dir * 34, 30);
    ctx.lineTo(dir * (74 + reach * 34), 12 - reach * 32);
    ctx.lineTo(dir * (98 + reach * 45), 68 - reach * 86);
    ctx.stroke();
  });

  // Split Sun / Crescent-Moon Mask
  ctx.save();
  ctx.translate(0, -44);
  const tilt = stage === 0 ? 0.25 : stage === 1 ? -0.18 : Math.sin(time * 9) * 0.14;
  ctx.rotate(tilt);

  const splitOffset = jawOpen * 18 + (stage >= 2 ? 4 : 0);

  // Dark void behind split mask
  if (splitOffset > 2) {
    ctx.fillStyle = '#040406';
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
  }

  // Left half: Golden Sun Face
  ctx.save();
  ctx.translate(-splitOffset, 0);
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.arc(0, 0, 58, Math.PI * 0.5, Math.PI * 1.5);
  ctx.closePath();
  ctx.fill();
  // Sun rays
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.62 + i * 0.31;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 56, Math.sin(a) * 56);
    ctx.lineTo(Math.cos(a) * 78, Math.sin(a) * 78);
    ctx.lineTo(Math.cos(a + 0.12) * 56, Math.sin(a + 0.12) * 56);
    ctx.fill();
  }
  // Hollow eye on Sun half
  ctx.fillStyle = '#070609';
  ctx.beginPath();
  ctx.ellipse(-22, -12, 12, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Right half: Pale Crescent-Moon Face
  ctx.save();
  ctx.translate(splitOffset, 0);
  ctx.fillStyle = moonWhite;
  ctx.beginPath();
  ctx.arc(0, 0, 58, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = sunDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Weeping hollow eye on Moon half
  ctx.fillStyle = '#070609';
  ctx.beginPath();
  ctx.ellipse(22, -12, 12, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Piercing glowing pinprick eyes
  if (stage >= 1 || pose === 'jumpscare') {
    const glow = Math.min(1.5, eyeGlow);
    [-22 - splitOffset, 22 + splitOffset].forEach((ex) => {
      const rad = ctx.createRadialGradient(ex, -12, 1, ex, -12, 13 * glow);
      rad.addColorStop(0, '#ffffff');
      rad.addColorStop(0.45, nightVision ? '#d8ffd4' : '#ffcf56');
      rad.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(ex, -12, 13 * glow, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Carved wide theatrical grin across both halves
  ctx.strokeStyle = '#08070a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 10, 32, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

/**
 * THE ECLIPSE (UNIT-00 "SOLARIS")
 * Charred hollow prototype sun-frame with cracked golden halo and pinprick white optical diodes.
 */
export function drawEclipse(ctx: CanvasRenderingContext2D, opts: AnimatronicDrawOptions): void {
  const { x, y, scale, time, jawOpen = 0.25, pose = 'close' } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const twitchX = Math.sin(time * 47) > 0.88 ? (Math.random() - 0.5) * 14 : 0;
  const twitchY = Math.cos(time * 39) > 0.9 ? (Math.random() - 0.5) * 10 : 0;
  ctx.translate(twitchX, twitchY);

  // Fractured golden eclipse corona behind head
  ctx.save();
  ctx.translate(0, -40);
  ctx.rotate(time * 0.18);
  const corona = ctx.createRadialGradient(0, 0, 44, 0, 0, 118);
  corona.addColorStop(0, 'rgba(255, 198, 70, 0.85)');
  corona.addColorStop(0.45, 'rgba(180, 95, 20, 0.35)');
  corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fill();

  // Jagged broken brass halo spikes
  ctx.fillStyle = '#c49032';
  for (let i = 0; i < 12; i++) {
    if (i === 2 || i === 7) continue; // Missing broken spikes!
    const a = (i * Math.PI * 2) / 12;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.1) * 56, Math.sin(a - 0.1) * 56);
    ctx.lineTo(Math.cos(a) * 106, Math.sin(a) * 106);
    ctx.lineTo(Math.cos(a + 0.1) * 56, Math.sin(a + 0.1) * 56);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Slumped charred black chassis torso
  ctx.fillStyle = '#060609';
  ctx.strokeStyle = '#332818';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 88, 78, 102, pose === 'jumpscare' ? 0 : 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Charred sun-frame head (matte black void disc)
  ctx.fillStyle = '#030305';
  ctx.strokeStyle = '#a87d2c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -40, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hollow screaming cavity
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#5c4218';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -6 + jawOpen * 12, 24, 16 + jawOpen * 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Two terrifying pinprick pure-white optical diodes
  [-22, 22].forEach((ex) => {
    const glow = ctx.createRadialGradient(ex, -52, 1, ex, -52, 14);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, 'rgba(255,255,255,0.65)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ex, -52, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, -52, 3.4, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}
