/* art.js — all visuals are drawn procedurally on canvas. No image assets.
   Visual identity: a fog-drowned seaside boardwalk arcade — brass, teal,
   salt-rotted wood, and one sweeping lighthouse beam. */
(function () {
  const GG = (window.GG = window.GG || {});
  const art = {};

  const OFFICE_W = 1920, VIEW_W = 1280, VIEW_H = 720;
  art.OFFICE_W = OFFICE_W;

  // ---------- shared helpers ----------
  function lg(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s) => g.addColorStop(s[0], s[1]));
    return g;
  }
  function rg(ctx, x, y, r0, r1, stops) {
    const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
    stops.forEach((s) => g.addColorStop(s[0], s[1]));
    return g;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // pre-baked noise tile for film grain
  let noiseTile = null;
  function getNoise() {
    if (noiseTile) return noiseTile;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const nctx = c.getContext('2d');
    const img = nctx.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 22;
    }
    nctx.putImageData(img, 0, 0);
    noiseTile = c;
    return c;
  }

  art.grain = function (ctx, alpha) {
    const t = getNoise();
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.5 : alpha;
    const ox = Math.floor(Math.random() * 128), oy = Math.floor(Math.random() * 128);
    for (let x = -ox; x < VIEW_W; x += 128)
      for (let y = -oy; y < VIEW_H; y += 128) ctx.drawImage(t, x, y);
    ctx.restore();
  };

  art.vignette = function (ctx, strength) {
    ctx.save();
    ctx.fillStyle = rg(ctx, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_H * 0.95, [
      [0, 'rgba(0,0,0,0)'],
      [1, `rgba(0,0,0,${strength == null ? 0.75 : strength})`],
    ]);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  };

  art.scanlines = function (ctx, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.08 : alpha;
    ctx.fillStyle = '#000';
    for (let y = 0; y < VIEW_H; y += 3) ctx.fillRect(0, y, VIEW_W, 1);
    ctx.restore();
  };

  art.staticBurst = function (ctx, amount) {
    // heavy tv static for camera transitions / outages
    ctx.save();
    const n = Math.floor(2600 * amount);
    for (let i = 0; i < n; i++) {
      const v = Math.floor(Math.random() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},${0.5 * amount})`;
      ctx.fillRect(Math.random() * VIEW_W, Math.random() * VIEW_H, 2 + Math.random() * 5, 1 + Math.random() * 3);
    }
    ctx.restore();
  };

  // ============================================================
  //  CHARACTERS
  // ============================================================

  // glowing eyes helper
  function eyes(ctx, x, y, dx, r, color, glow) {
    ctx.save();
    [-dx, dx].forEach((off) => {
      ctx.fillStyle = glow ? rg(ctx, x + off, y, 0, r * 3, [[0, color], [1, 'rgba(0,0,0,0)']]) : color;
      ctx.beginPath(); ctx.arc(x + off, y, glow ? r * 3 : r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x + off, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x + off, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  /* Barnacle Ben — a hulking fisherman mascot in a mustard slicker.
     One eye glows lantern-yellow; the other is a dead black socket. */
  art.drawBen = function (ctx, x, y, h, pose, t) {
    const s = h / 220;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const sway = pose === 'stage' ? Math.sin(t * 0.8) * 2 : 0;
    ctx.translate(sway, 0);

    // shadow bulk / slicker
    ctx.fillStyle = '#5a4a12';
    rr(ctx, -62, -150, 124, 160, 40); ctx.fill();
    ctx.fillStyle = '#7a6417';
    rr(ctx, -55, -155, 110, 150, 36); ctx.fill();
    // slicker sheen
    ctx.fillStyle = 'rgba(255,240,170,0.10)';
    rr(ctx, -50, -150, 40, 140, 20); ctx.fill();
    // buttons
    ctx.fillStyle = '#2e2607';
    [-120, -95, -70, -45].forEach((by) => { ctx.beginPath(); ctx.arc(0, by, 4, 0, Math.PI * 2); ctx.fill(); });

    // arms: left arm ends in a hook
    ctx.strokeStyle = '#6b5714'; ctx.lineWidth = 20; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-52, -120); ctx.quadraticCurveTo(-85, -80, -78, -45); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(52, -120); ctx.quadraticCurveTo(82, -85, 76, -50); ctx.stroke();
    // hook
    ctx.strokeStyle = '#9aa3a8'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-78, -45); ctx.quadraticCurveTo(-92, -30, -80, -18); ctx.stroke();

    // head
    ctx.fillStyle = '#8a6f4a';
    ctx.beginPath(); ctx.arc(0, -185, 42, 0, Math.PI * 2); ctx.fill();
    // sou'wester hat
    ctx.fillStyle = '#7a6417';
    ctx.beginPath(); ctx.ellipse(0, -208, 52, 16, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -212, 60, 10, 0, 0, Math.PI * 2); ctx.fill();
    // beard
    ctx.fillStyle = '#3d3428';
    ctx.beginPath(); ctx.ellipse(0, -168, 30, 22, 0, 0, Math.PI); ctx.fill();
    // barnacles on shoulder
    ctx.fillStyle = '#c8c2b0';
    [[-48, -148], [-40, -140], [-52, -138]].forEach((b) => {
      ctx.beginPath(); ctx.arc(b[0], b[1], 4, 0, Math.PI * 2); ctx.fill();
    });
    // eyes: left glows, right is dead
    if (pose === 'dark') {
      eyes(ctx, -12, -192, 0, 5, '#ffd94d', true);
    } else {
      ctx.fillStyle = rg(ctx, -12, -192, 0, 16, [[0, 'rgba(255,217,77,0.8)'], [1, 'rgba(255,217,77,0)']]);
      ctx.beginPath(); ctx.arc(-12, -192, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(-12, -192, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0a0a0a'; ctx.beginPath(); ctx.arc(14, -192, 6, 0, Math.PI * 2); ctx.fill();
    }
    // mouth: a stitched grin
    ctx.strokeStyle = '#241d10'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-16, -166); ctx.quadraticCurveTo(0, -158, 16, -166); ctx.stroke();
    ctx.restore();
  };

  /* Coral — a mermaid mascot. Porcelain-pale face, seaweed hair,
     a smile painted just a little too wide. */
  art.drawCoral = function (ctx, x, y, h, pose, t) {
    const s = h / 210;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const sway = Math.sin(t * 1.3) * 3;
    ctx.translate(sway, 0);

    // tail
    ctx.fillStyle = '#1f6f6a';
    ctx.beginPath();
    ctx.moveTo(-28, -70);
    ctx.quadraticCurveTo(-38, -10, -18, 30);
    ctx.quadraticCurveTo(-34, 44, -30, 60);
    ctx.quadraticCurveTo(-8, 52, 0, 34);
    ctx.quadraticCurveTo(8, 52, 30, 60);
    ctx.quadraticCurveTo(34, 44, 18, 30);
    ctx.quadraticCurveTo(38, -10, 28, -70);
    ctx.closePath(); ctx.fill();
    // scale shimmer
    ctx.fillStyle = 'rgba(140,230,220,0.12)';
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.arc(-16 + (i % 4) * 11, -52 + Math.floor(i / 4) * 22, 5, 0, Math.PI);
      ctx.fill();
    }
    // torso
    ctx.fillStyle = '#d8c9c0';
    rr(ctx, -26, -140, 52, 76, 22); ctx.fill();
    // shell top
    ctx.fillStyle = '#b06a8a';
    ctx.beginPath(); ctx.ellipse(-13, -108, 12, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(13, -108, 12, 9, 0, 0, Math.PI * 2); ctx.fill();
    // arms — too long, fingerless mitts
    ctx.strokeStyle = '#d8c9c0'; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, -126); ctx.quadraticCurveTo(-52, -95, -46, -60); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, -126); ctx.quadraticCurveTo(52, -95, 46, -60); ctx.stroke();

    // head
    ctx.fillStyle = '#e5d8cf';
    ctx.beginPath(); ctx.arc(0, -168, 34, 0, Math.PI * 2); ctx.fill();
    // hair: dark kelp mass
    ctx.fillStyle = '#173b35';
    ctx.beginPath(); ctx.arc(0, -180, 38, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-30, -150, 12, 34, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(30, -150, 12, 34, -0.25, 0, Math.PI * 2); ctx.fill();
    // starfish clip
    ctx.fillStyle = '#c98436';
    ctx.beginPath(); ctx.arc(24, -186, 6, 0, Math.PI * 2); ctx.fill();
    // glassy eyes
    if (pose === 'dark') {
      eyes(ctx, 0, -172, 12, 5, '#7de8e0', true);
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-12, -172, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(12, -172, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#123';
      ctx.beginPath(); ctx.arc(-12, -172, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(12, -172, 3.4, 0, Math.PI * 2); ctx.fill();
      // eye shine
      ctx.fillStyle = 'rgba(125,232,224,0.9)';
      ctx.beginPath(); ctx.arc(-13.5, -174, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10.5, -174, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    // the too-wide smile
    ctx.strokeStyle = '#7a2e3e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-20, -152); ctx.quadraticCurveTo(0, -138, 20, -152); ctx.stroke();
    ctx.fillStyle = 'rgba(122,46,62,0.35)';
    ctx.beginPath(); ctx.moveTo(-20, -152); ctx.quadraticCurveTo(0, -138, 20, -152); ctx.quadraticCurveTo(0, -146, -20, -152); ctx.fill();
    ctx.restore();
  };

  /* Captain Squawk — a threadbare parrot with a sailor cap. */
  art.drawSquawk = function (ctx, x, y, h, pose, t, agitation) {
    const s = h / 160;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const ruffle = (agitation || 0) / 100;
    const jitter = ruffle > 0.6 ? (Math.random() - 0.5) * 4 * ruffle : 0;
    ctx.translate(jitter, Math.sin(t * 2) * 1.5);

    // body
    ctx.fillStyle = '#7a1f24';
    ctx.beginPath(); ctx.ellipse(0, -60, 34, 48, 0, 0, Math.PI * 2); ctx.fill();
    // wings flare with agitation
    ctx.fillStyle = '#5a161b';
    ctx.save(); ctx.rotate(-0.3 - ruffle * 0.5);
    ctx.beginPath(); ctx.ellipse(-30, -60, 14, 36, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save(); ctx.rotate(0.3 + ruffle * 0.5);
    ctx.beginPath(); ctx.ellipse(30, -60, 14, 36, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // tail feathers
    ctx.fillStyle = '#1f3a5a';
    ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(-16, 26); ctx.lineTo(-4, 22); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -20); ctx.lineTo(4, 28); ctx.lineTo(14, 22); ctx.closePath(); ctx.fill();
    // head
    ctx.fillStyle = '#8e2830';
    ctx.beginPath(); ctx.arc(0, -118, 26, 0, Math.PI * 2); ctx.fill();
    // sailor cap
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath(); ctx.ellipse(0, -136, 24, 10, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f3a5a';
    ctx.fillRect(-24, -138, 48, 5);
    // beak
    ctx.fillStyle = '#d8a02c';
    ctx.beginPath(); ctx.moveTo(-8, -112); ctx.quadraticCurveTo(0, -96, 10, -110); ctx.quadraticCurveTo(4, -114, -8, -112); ctx.fill();
    // eye + patch
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-10, -122, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ruffle > 0.75 ? '#c92c2c' : '#111';
    ctx.beginPath(); ctx.arc(-10, -122, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(11, -122, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(11, -122); ctx.lineTo(-2, -140); ctx.stroke();
    // feet on perch
    ctx.strokeStyle = '#d8a02c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-10, -4); ctx.moveTo(10, -14); ctx.lineTo(10, -4); ctx.stroke();
    ctx.restore();
  };

  /* The Tidecaller — a deep-sea marionette salvaged from a wreck.
     Tall, jointed, draped in kelp, with a porcelain mask. */
  art.drawTidecaller = function (ctx, x, y, h, pose, t) {
    const s = h / 300;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const drift = Math.sin(t * 0.6) * 3;
    ctx.translate(drift, 0);

    // kelp drape
    ctx.fillStyle = 'rgba(16,42,34,0.9)';
    for (let i = 0; i < 7; i++) {
      const kx = -40 + i * 13;
      ctx.beginPath();
      ctx.moveTo(kx, -180);
      ctx.quadraticCurveTo(kx + Math.sin(t + i) * 8, -90, kx + Math.sin(t * 0.7 + i) * 12, 0);
      ctx.lineTo(kx + 7, 0);
      ctx.quadraticCurveTo(kx + 6 + Math.sin(t + i) * 8, -90, kx + 7, -180);
      ctx.fill();
    }
    // long jointed limbs
    ctx.strokeStyle = '#10161a'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, -200); ctx.quadraticCurveTo(-58, -140, -50, -70); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18, -200); ctx.quadraticCurveTo(58, -140, 50, -70); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, -80); ctx.quadraticCurveTo(-22, -30, -16, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -80); ctx.quadraticCurveTo(22, -30, 16, 0); ctx.stroke();
    // torso
    ctx.fillStyle = '#10161a';
    rr(ctx, -22, -230, 44, 160, 18); ctx.fill();
    // porcelain mask
    ctx.fillStyle = '#ddd6c8';
    ctx.beginPath(); ctx.ellipse(0, -258, 24, 32, 0, 0, Math.PI * 2); ctx.fill();
    // hollow eyes that glow when he wakes
    if (pose === 'awake' || pose === 'dark') {
      eyes(ctx, 0, -262, 10, 4, '#e8f4ff', true);
    } else {
      ctx.fillStyle = '#0a0a0a';
      ctx.beginPath(); ctx.ellipse(-10, -262, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(10, -262, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
    }
    // thin painted mouth
    ctx.strokeStyle = '#4a3a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, -240); ctx.lineTo(8, -240); ctx.stroke();
    // strings rising into the dark
    ctx.strokeStyle = 'rgba(200,200,200,0.25)'; ctx.lineWidth = 1;
    [-14, 0, 14].forEach((sx) => {
      ctx.beginPath(); ctx.moveTo(sx, -285); ctx.lineTo(sx * 2, -400); ctx.stroke();
    });
    ctx.restore();
  };

  // ============================================================
  //  JUMPSCARES
  // ============================================================
  art.drawJumpscare = function (ctx, who, t) {
    // violent shake + red strobe
    const shake = 26;
    const dx = (Math.random() - 0.5) * shake;
    const dy = (Math.random() - 0.5) * shake;
    ctx.fillStyle = Math.floor(t * 14) % 2 ? '#1a0202' : '#000';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(VIEW_W / 2 + dx, VIEW_H * 0.72 + dy);
    const pop = Math.min(1, t * 5);
    ctx.scale(pop, pop);

    if (who === 'coral') {
      art.drawCoral(ctx, 0, 0, 760, 'dark', t * 30);
      // gaping mouth
      ctx.fillStyle = '#20060c';
      ctx.beginPath(); ctx.ellipse(0, -545, 90, 120, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a2e3e';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        const tx = -70 + i * 20;
        ctx.moveTo(tx, -620); ctx.lineTo(tx + 9, -585); ctx.lineTo(tx + 18, -620);
        ctx.fill();
      }
    } else if (who === 'tidecaller') {
      art.drawTidecaller(ctx, 0, 40, 900, 'awake', t * 30);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-VIEW_W, -VIEW_H, VIEW_W * 2, VIEW_H * 2);
      eyes(ctx, 0, -745, 30, 12, '#e8f4ff', true);
    } else {
      // ben (also the power-out attacker)
      art.drawBen(ctx, 0, 0, 820, 'dark', t * 30);
      ctx.fillStyle = '#180c04';
      ctx.beginPath(); ctx.ellipse(0, -600, 70, 95, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9b98a';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        const tx = -55 + i * 22;
        ctx.rect(tx, -680, 14, 26);
        ctx.fill();
      }
    }
    ctx.restore();
    art.staticBurst(ctx, 0.35);
    art.grain(ctx, 0.9);
  };

  // ============================================================
  //  OFFICE
  // ============================================================

  function drawWall(ctx, t) {
    // salt-rotted wood paneling
    ctx.fillStyle = lg(ctx, 0, 0, 0, VIEW_H, [
      [0, '#1a2a2a'], [0.55, '#14201f'], [1, '#0a1214'],
    ]);
    ctx.fillRect(0, 0, OFFICE_W, VIEW_H);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
    for (let x = 0; x < OFFICE_W; x += 96) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIEW_H); ctx.stroke();
    }
    // water stain
    ctx.fillStyle = 'rgba(20,40,38,0.5)';
    ctx.beginPath(); ctx.ellipse(420, 120, 180, 90, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(1500, 200, 220, 110, -0.3, 0, Math.PI * 2); ctx.fill();
    // baseboard shadow
    ctx.fillStyle = lg(ctx, 0, 560, 0, VIEW_H, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.7)']]);
    ctx.fillRect(0, 560, OFFICE_W, VIEW_H - 560);
  }

  function drawWindow(ctx, t) {
    // center window: fog, black sea, the lighthouse beam
    const x = 830, y = 110, w = 260, h = 210;
    ctx.fillStyle = '#0a0f14';
    ctx.fillRect(x - 12, y - 12, w + 24, h + 24);
    ctx.fillStyle = lg(ctx, 0, y, 0, y + h, [[0, '#0d1c26'], [0.7, '#081018'], [1, '#050a0e']]);
    ctx.fillRect(x, y, w, h);
    // fog bands
    ctx.fillStyle = 'rgba(120,150,150,0.06)';
    for (let i = 0; i < 3; i++) {
      const fy = y + 30 + i * 55 + Math.sin(t * 0.2 + i) * 8;
      ctx.fillRect(x, fy, w, 22);
    }
    // sweeping lighthouse beam
    const beamT = (t * 0.25) % (Math.PI * 2);
    const bx = x + w * 0.78, by = y + 40;
    const ang = Math.PI + Math.sin(beamT) * 0.9;
    ctx.save();
    ctx.globalAlpha = 0.16 + 0.1 * Math.cos(beamT * 2);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.arc(bx, by, 320, ang - 0.12, ang + 0.12);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(bx, by, 3, 0, Math.PI * 2); ctx.fill();
    // sea line
    ctx.strokeStyle = 'rgba(90,130,140,0.25)';
    ctx.beginPath(); ctx.moveTo(x, y + h - 40); ctx.lineTo(x + w, y + h - 40); ctx.stroke();
    // frame cross
    ctx.strokeStyle = '#06090c'; ctx.lineWidth = 8;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  }

  function drawGullPoster(ctx, t) {
    const x = 480, y = 120, w = 170, h = 230;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-0.02); ctx.translate(-w / 2, -h / 2);
    ctx.fillStyle = '#d8cfb0'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#203a4a'; ctx.fillRect(8, 8, w - 16, h - 16);
    // gull mascot face
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath(); ctx.arc(w / 2, 92, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8a02c';
    ctx.beginPath(); ctx.moveTo(w / 2 - 12, 92); ctx.lineTo(w / 2 + 34, 100); ctx.lineTo(w / 2 - 12, 108); ctx.fill(); // beak (the honk spot)
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(w / 2 - 14, 80, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w / 2 + 14, 80, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a227';
    ctx.font = 'bold 19px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('THE GILDED', w / 2, 165);
    ctx.fillText('GULL', w / 2, 188);
    ctx.fillStyle = '#7a9a94'; ctx.font = '11px Courier New';
    ctx.fillText('fun by the sea!', w / 2, 208);
    ctx.restore();
    return { x: x + w / 2 + 10, y: y + 100, r: 26 }; // beak hitbox (office coords)
  }

  function drawBenPoster(ctx) {
    const x = 1300, y = 130, w = 150, h = 200;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2); ctx.rotate(0.025); ctx.translate(-w / 2, -h / 2);
    ctx.fillStyle = '#cfc4a4'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3a3018'; ctx.fillRect(6, 6, w - 12, h - 12);
    art.drawBen(ctx, w / 2, 150, 130, 'poster', 0);
    ctx.fillStyle = '#c9a227'; ctx.font = 'bold 13px Courier New'; ctx.textAlign = 'center';
    ctx.fillText("BEN'S FISHIN'", w / 2, 26);
    ctx.fillText('HOLE', w / 2, 42);
    ctx.restore();
  }

  function drawCorkboard(ctx) {
    const x = 1120, y = 100, w = 150, h = 120;
    ctx.fillStyle = '#4a3620'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#6a4e2e'; ctx.fillRect(x + 5, y + 5, w - 10, h - 10);
    const notes = [
      [x + 14, y + 16, -0.06, '#d8cfb0'],
      [x + 66, y + 24, 0.05, '#c8b898'],
      [x + 106, y + 14, -0.03, '#d0c8a8'],
      [x + 34, y + 62, 0.04, '#c8bc9c'],
      [x + 88, y + 66, -0.05, '#d8cfb0'],
    ];
    notes.forEach((n) => {
      ctx.save(); ctx.translate(n[0], n[1]); ctx.rotate(n[2]);
      ctx.fillStyle = n[3]; ctx.fillRect(0, 0, 34, 26);
      ctx.fillStyle = '#8a3030'; ctx.beginPath(); ctx.arc(17, 3, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(40,30,20,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(4, 10); ctx.lineTo(30, 10); ctx.moveTo(4, 16); ctx.lineTo(26, 16); ctx.moveTo(4, 21); ctx.lineTo(28, 21); ctx.stroke();
      ctx.restore();
    });
  }

  function drawStringLights(ctx, t) {
    ctx.strokeStyle = 'rgba(30,30,26,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= OFFICE_W; x += 40) {
      const y = 26 + Math.sin((x / OFFICE_W) * Math.PI * 6) * 14;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let x = 20; x < OFFICE_W; x += 80) {
      const y = 26 + Math.sin((x / OFFICE_W) * Math.PI * 6) * 14 + 8;
      const on = Math.sin(t * 2 + x) > -0.85; // one bulb flickers
      ctx.fillStyle = on ? 'rgba(255,220,130,0.9)' : 'rgba(80,70,50,0.5)';
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
      if (on) {
        ctx.fillStyle = rg(ctx, x, y, 0, 16, [[0, 'rgba(255,220,130,0.25)'], [1, 'rgba(255,220,130,0)']]);
        ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawDesk(ctx, t, fanOn) {
    const x = 660, y = 480, w = 600, h = 200;
    // desktop
    ctx.fillStyle = lg(ctx, 0, y, 0, y + h, [[0, '#3a2c1c'], [1, '#1c130a']]);
    ctx.beginPath();
    ctx.moveTo(x - 60, y); ctx.lineTo(x + w + 60, y);
    ctx.lineTo(x + w + 130, y + h); ctx.lineTo(x - 130, y + h);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.stroke();

    // CRT monitor showing snow
    const mx = x + 330, my = y - 118;
    ctx.fillStyle = '#22262a'; rr(ctx, mx, my, 150, 118, 10); ctx.fill();
    ctx.fillStyle = '#0a0d10'; rr(ctx, mx + 10, my + 10, 130, 88, 6); ctx.fill();
    ctx.save();
    ctx.beginPath(); rr(ctx, mx + 10, my + 10, 130, 88, 6); ctx.clip();
    for (let i = 0; i < 90; i++) {
      const v = Math.random() * 120 + 40;
      ctx.fillStyle = `rgba(${v},${v},${v},0.5)`;
      ctx.fillRect(mx + 10 + Math.random() * 130, my + 10 + Math.random() * 88, 3, 2);
    }
    ctx.restore();
    ctx.fillStyle = '#111'; ctx.fillRect(mx + 55, my + 118, 40, 14);

    // fan
    const fx = x + 140, fy = y - 60;
    ctx.fillStyle = '#2a2e33';
    ctx.beginPath(); ctx.ellipse(fx, fy + 58, 46, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(fx - 6, fy + 10, 12, 50);
    ctx.strokeStyle = '#3d434a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(fx, fy, 44, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,128,136,0.5)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(a) * 44, fy + Math.sin(a) * 44); ctx.stroke();
    }
    if (fanOn) {
      const rot = t * 14;
      ctx.fillStyle = 'rgba(150,158,166,0.55)';
      for (let i = 0; i < 3; i++) {
        const a = rot + (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.ellipse(fx + Math.cos(a) * 20, fy + Math.sin(a) * 20, 26, 10, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#1c2024'; ctx.beginPath(); ctx.arc(fx, fy, 8, 0, Math.PI * 2); ctx.fill();

    // papers
    ctx.save(); ctx.translate(x + 40, y + 26); ctx.rotate(-0.08);
    ctx.fillStyle = '#c8bc9c'; ctx.fillRect(0, 0, 90, 60);
    ctx.strokeStyle = 'rgba(50,40,25,0.7)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(8, 10 + i * 10); ctx.lineTo(80, 10 + i * 10); ctx.stroke(); }
    ctx.restore();
    ctx.save(); ctx.translate(x + 470, y + 40); ctx.rotate(0.12);
    ctx.fillStyle = '#bfb294'; ctx.fillRect(0, 0, 80, 52); ctx.restore();

    // mug
    ctx.fillStyle = '#7a2e2e'; rr(ctx, x + 250, y + 18, 34, 40, 5); ctx.fill();
    ctx.strokeStyle = '#7a2e2e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x + 292, y + 38, 10, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.fillStyle = '#c9a227'; ctx.font = '9px Courier New'; ctx.textAlign = 'center';
    ctx.fillText('GULL', x + 267, y + 42);
  }

  // doorway + door + light; side: 'left' | 'right'. Returns button hitboxes.
  function drawDoorway(ctx, S, side, t, doorAnim) {
    const isLeft = side === 'left';
    const dx = isLeft ? 90 : OFFICE_W - 90 - 240;
    const dy = 130, dw = 240, dh = 470;
    const lit = S.lights[side];
    const closed = doorAnim > 0.02;

    // doorway void
    ctx.fillStyle = '#02040a';
    ctx.fillRect(dx, dy, dw, dh);

    // what's beyond, when lit
    if (lit && !closed) {
      // bright lamp wash filling the doorway
      ctx.fillStyle = lg(ctx, dx, dy, dx, dy + dh, [
        [0, 'rgba(214,222,190,0.42)'], [0.6, 'rgba(190,200,170,0.22)'], [1, 'rgba(160,170,140,0.10)'],
      ]);
      ctx.fillRect(dx, dy, dw, dh);
      // spill onto the office floor
      ctx.fillStyle = rg(ctx, dx + dw / 2, dy + dh, 10, 260, [
        [0, 'rgba(214,222,190,0.28)'], [1, 'rgba(214,222,190,0)'],
      ]);
      ctx.beginPath();
      ctx.ellipse(dx + dw / 2, dy + dh, 220, 60, 0, 0, Math.PI * 2);
      ctx.fill();
      // hall details
      ctx.strokeStyle = 'rgba(90,100,80,0.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(dx + (isLeft ? dw - 30 : 30), dy); ctx.lineTo(dx + (isLeft ? dw - 70 : 70), dy + dh); ctx.stroke();

      const who = isLeft ? 'ben' : 'coral';
      const st = S[who];
      const path = isLeft ? GG.BEN_PATH : GG.CORAL_PATH;
      if (!st.inside && st.pos === path.length - 1) {
        ctx.save();
        ctx.beginPath(); ctx.rect(dx, dy, dw, dh); ctx.clip();
        if (isLeft) art.drawBen(ctx, dx + dw / 2, dy + dh - 24, 430, 'door', t);
        else art.drawCoral(ctx, dx + dw / 2, dy + dh - 20, 400, 'door', t);
        ctx.restore();
      }
    }

    // the shutter door
    if (doorAnim > 0.02) {
      const cover = dh * doorAnim;
      ctx.fillStyle = lg(ctx, dx, dy, dx + dw, dy, [[0, '#4a5058'], [0.5, '#33383f'], [1, '#23272c']]);
      ctx.fillRect(dx, dy, dw, cover);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2;
      for (let yy = dy + 14; yy < dy + cover; yy += 22) {
        ctx.beginPath(); ctx.moveTo(dx, yy); ctx.lineTo(dx + dw, yy); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(201,162,39,0.8)';
      ctx.fillRect(dx, dy + cover - 6, dw, 6);
    }

    // frame
    ctx.strokeStyle = '#0c1214'; ctx.lineWidth = 14;
    ctx.strokeRect(dx, dy, dw, dh);
    // caution stripes on frame
    ctx.save();
    ctx.beginPath(); ctx.rect(dx - 7, dy - 7, dw + 14, 14); ctx.clip();
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = i % 2 ? '#c9a227' : '#151515';
      ctx.fillRect(dx - 7 + i * 20, dy - 7, 12, 14);
    }
    ctx.restore();

    // wall buttons beside the door
    const bx = isLeft ? dx + dw + 26 : dx - 26 - 64;
    const by = dy + 120;
    const boxes = {};
    // light button (top)
    ctx.fillStyle = '#1a2024'; rr(ctx, bx, by, 64, 64, 8); ctx.fill();
    ctx.fillStyle = lit ? '#e8d98a' : '#3a4a42';
    rr(ctx, bx + 10, by + 10, 44, 44, 6); ctx.fill();
    if (lit) { ctx.fillStyle = rg(ctx, bx + 32, by + 32, 0, 40, [[0, 'rgba(232,217,138,0.5)'], [1, 'rgba(232,217,138,0)']]); ctx.beginPath(); ctx.arc(bx + 32, by + 32, 40, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#0a0d10'; ctx.font = 'bold 10px Courier New'; ctx.textAlign = 'center';
    ctx.fillText('LIGHT', bx + 32, by + 36);
    boxes.light = { x: bx, y: by, w: 64, h: 64 };
    // door button (bottom)
    const by2 = by + 84;
    ctx.fillStyle = '#1a2024'; rr(ctx, bx, by2, 64, 64, 8); ctx.fill();
    ctx.fillStyle = closed ? '#c94a3a' : '#3a4a42';
    rr(ctx, bx + 10, by2 + 10, 44, 44, 6); ctx.fill();
    if (closed) { ctx.fillStyle = rg(ctx, bx + 32, by2 + 32, 0, 40, [[0, 'rgba(201,74,58,0.5)'], [1, 'rgba(201,74,58,0)']]); ctx.beginPath(); ctx.arc(bx + 32, by2 + 32, 40, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#0a0d10';
    ctx.fillText('DOOR', bx + 32, by2 + 36);
    boxes.door = { x: bx, y: by2, w: 64, h: 64 };
    return boxes;
  }

  /* Draw the whole office. Returns hitboxes in *screen* coordinates. */
  art.drawOffice = function (ctx, S, t, doorAnim) {
    const panX = S.pan * (OFFICE_W - VIEW_W);
    ctx.save();
    ctx.translate(-panX, 0);

    drawWall(ctx, t);
    drawWindow(ctx, t);
    const beak = drawGullPoster(ctx, t);
    drawBenPoster(ctx);
    drawCorkboard(ctx);
    drawStringLights(ctx, t);
    drawDesk(ctx, t, !S.powerOut);

    const leftBoxes = drawDoorway(ctx, S, 'left', t, doorAnim.left);
    const rightBoxes = drawDoorway(ctx, S, 'right', t, doorAnim.right);

    // room lighting: dim pools
    ctx.fillStyle = rg(ctx, 960, 240, 60, 700, [[0, 'rgba(180,200,170,0.10)'], [1, 'rgba(0,0,0,0)']]);
    ctx.fillRect(0, 0, OFFICE_W, VIEW_H);

    ctx.restore();

    // convert hitboxes to screen space
    function conv(b) { return { x: b.x - panX, y: b.y, w: b.w, h: b.h }; }
    return {
      lightL: conv(leftBoxes.light), doorL: conv(leftBoxes.door),
      lightR: conv(rightBoxes.light), doorR: conv(rightBoxes.door),
      beak: { x: beak.x - panX, y: beak.y, r: beak.r },
    };
  };

  // power-out scene: black office, then two lantern eyes at the left door
  art.drawPowerOut = function (ctx, S, t) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (S.powerOutPhase >= 1 && S.powerOutPhase < 3) {
      const flicker = 0.75 + Math.sin(t * 7) * 0.25;
      ctx.save();
      ctx.globalAlpha = flicker;
      eyes(ctx, 190, 300, 16, 7, '#ffd94d', true);
      ctx.restore();
    }
    art.grain(ctx, 0.7);
    art.vignette(ctx, 0.9);
  };

  // ============================================================
  //  CAMERA ROOMS  (drawn in cam-feed style: cold, grainy, green-grey)
  // ============================================================

  function camBase(ctx, tint) {
    ctx.fillStyle = lg(ctx, 0, 0, 0, VIEW_H, [[0, tint], [1, '#04070a']]);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function floorGrid(ctx, y0, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      const y = y0 + i * i * 3.4;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); ctx.stroke();
    }
  }

  const rooms = {
    stage(ctx, S, t) {
      camBase(ctx, '#101820');
      // curtain
      ctx.fillStyle = '#2a1216';
      for (let x = 0; x < VIEW_W; x += 60) {
        ctx.beginPath(); ctx.ellipse(x + 30, 60, 34, 70, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#1c0c10'; ctx.fillRect(0, 0, VIEW_W, 40);
      // stage platform
      ctx.fillStyle = lg(ctx, 0, 380, 0, 560, [[0, '#2c2214'], [1, '#120d06']]);
      ctx.fillRect(120, 380, 1040, 180);
      ctx.strokeStyle = '#0a0804'; ctx.lineWidth = 4; ctx.strokeRect(120, 380, 1040, 180);
      floorGrid(ctx, 560, 'rgba(60,50,30,0.25)');
      // footlights
      for (let i = 0; i < 8; i++) {
        const fx = 200 + i * 125;
        ctx.fillStyle = rg(ctx, fx, 392, 0, 26, [[0, 'rgba(255,220,140,0.35)'], [1, 'rgba(255,220,140,0)']]);
        ctx.beginPath(); ctx.arc(fx, 392, 26, 0, Math.PI * 2); ctx.fill();
      }
      // spotlights from above
      [420, 700].forEach((sx) => {
        ctx.fillStyle = lg(ctx, sx, 60, sx, 420, [[0, 'rgba(220,230,200,0.10)'], [1, 'rgba(220,230,200,0.02)']]);
        ctx.beginPath(); ctx.moveTo(sx - 20, 60); ctx.lineTo(sx + 20, 60); ctx.lineTo(sx + 110, 420); ctx.lineTo(sx - 110, 420); ctx.fill();
      });
      // the performers
      if (GG.ai.roomOf(S, 'ben') === 'stage') art.drawBen(ctx, 420, 520, 300, 'stage', t);
      if (GG.ai.roomOf(S, 'coral') === 'stage') art.drawCoral(ctx, 860, 520, 280, 'stage', t);
      // empty-stage mic stand when both gone
      if (GG.ai.roomOf(S, 'ben') !== 'stage' && GG.ai.roomOf(S, 'coral') !== 'stage') {
        ctx.strokeStyle = '#3a3f45'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(640, 540); ctx.lineTo(640, 400); ctx.stroke();
        ctx.fillStyle = '#3a3f45'; ctx.beginPath(); ctx.ellipse(640, 395, 12, 16, 0, 0, Math.PI * 2); ctx.fill();
      }
      // banner
      ctx.fillStyle = '#c9a227'; ctx.font = 'bold 22px Courier New'; ctx.textAlign = 'center';
      ctx.fillText('~ SING ALONG WITH BEN & CORAL ~', 640, 120);
    },

    arcade(ctx, S, t) {
      camBase(ctx, '#0c141c');
      floorGrid(ctx, 430, 'rgba(50,70,80,0.3)');
      // rows of cabinets with glowing screens
      for (let i = 0; i < 5; i++) {
        const cx = 90 + i * 230, cy = 210 + (i % 2) * 30;
        const scale = 1 - i * 0.06;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
        ctx.fillStyle = '#141a20'; rr(ctx, 0, 0, 150, 300, 8); ctx.fill();
        const glow = ['#3a6a8a', '#6a3a7a', '#3a7a4a', '#7a6a2a', '#2a5a6a'][i];
        ctx.fillStyle = rg(ctx, 75, 90, 0, 90, [[0, glow], [1, '#06090c']]);
        rr(ctx, 18, 40, 114, 100, 4); ctx.fill();
        if (Math.sin(t * 3 + i * 2) > 0.6) { // screen flicker
          ctx.fillStyle = 'rgba(255,255,255,0.12)'; rr(ctx, 18, 40, 114, 100, 4); ctx.fill();
        }
        ctx.fillStyle = '#0a0d10'; rr(ctx, 18, 160, 114, 60, 4); ctx.fill();
        ctx.fillStyle = '#c94a3a'; ctx.beginPath(); ctx.arc(45, 190, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3a6a8a'; ctx.beginPath(); ctx.arc(75, 190, 7, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // prize wheel
      ctx.strokeStyle = '#4a3a20'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(1120, 240, 90, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        ctx.beginPath(); ctx.moveTo(1120, 240); ctx.lineTo(1120 + Math.cos(a) * 90, 240 + Math.sin(a) * 90); ctx.stroke();
      }
      if (GG.ai.roomOf(S, 'ben') === 'arcade') art.drawBen(ctx, 640, 560, 330, 'room', t);
    },

    prize(ctx, S, t) {
      camBase(ctx, '#12161a');
      // counter
      ctx.fillStyle = lg(ctx, 0, 470, 0, 640, [[0, '#33271a'], [1, '#14100a']]);
      ctx.fillRect(0, 470, VIEW_W, 170);
      // shelves of plush
      for (let s = 0; s < 3; s++) {
        const sy = 130 + s * 115;
        ctx.fillStyle = '#241c12'; ctx.fillRect(140, sy, 1000, 14);
        for (let i = 0; i < 9; i++) {
          const px = 170 + i * 108;
          const hue = ['#6a4a5a', '#4a5a6a', '#5a6a4a', '#6a5a3a'][(i + s) % 4];
          ctx.fillStyle = hue;
          ctx.beginPath(); ctx.arc(px, sy - 22, 20, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(px - 12, sy - 38, 7, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(px + 12, sy - 38, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0a0a0a';
          ctx.beginPath(); ctx.arc(px - 6, sy - 24, 2.4, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(px + 6, sy - 24, 2.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      // golden ben easter egg: a slumped gilt suit behind the counter
      if (S.goldenBen) {
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = rg(ctx, 640, 560, 20, 220, [[0, 'rgba(201,162,39,0.35)'], [1, 'rgba(201,162,39,0)']]);
        ctx.fillRect(420, 380, 440, 300);
        ctx.translate(640, 640); ctx.rotate(0.35);
        art.drawBen(ctx, 0, 0, 300, 'dark', t);
        ctx.restore();
      } else if (GG.ai.roomOf(S, 'ben') === 'prize') {
        art.drawBen(ctx, 640, 560, 320, 'room', t);
      }
      // sign
      ctx.fillStyle = '#c9a227'; ctx.font = 'bold 20px Courier New'; ctx.textAlign = 'center';
      ctx.fillText('PRIZE REEF — tickets never expire', 640, 80);
    },

    westhall(ctx, S, t) {
      camBase(ctx, '#0e1216');
      // perspective hallway
      ctx.fillStyle = '#080b0e';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(480, 180); ctx.lineTo(480, 540); ctx.lineTo(0, VIEW_H); ctx.fill();
      ctx.beginPath(); ctx.moveTo(VIEW_W, 0); ctx.lineTo(800, 180); ctx.lineTo(800, 540); ctx.lineTo(VIEW_W, VIEW_H); ctx.fill();
      floorGrid(ctx, 540, 'rgba(70,80,80,0.2)');
      // doors down the hall
      for (let i = 0; i < 3; i++) {
        const dd = 1 - i * 0.25;
        ctx.fillStyle = '#131a1e';
        ctx.fillRect(120 + i * 130 * dd + 60, 240 - i * 18, 90 * dd, 240 * dd);
      }
      // flickering sconce
      const on = Math.sin(t * 9) > -0.7;
      if (on) {
        ctx.fillStyle = rg(ctx, 640, 220, 0, 200, [[0, 'rgba(230,210,150,0.20)'], [1, 'rgba(230,210,150,0)']]);
        ctx.fillRect(440, 20, 400, 400);
      }
      ctx.fillStyle = on ? '#e0d090' : '#3a3828';
      ctx.beginPath(); ctx.arc(640, 210, 8, 0, Math.PI * 2); ctx.fill();
      // sign
      ctx.fillStyle = '#8a9a94'; ctx.font = '14px Courier New'; ctx.textAlign = 'center';
      ctx.fillText('EMPLOYEES ONLY BEYOND THIS POINT', 640, 120);
      // newspaper on floor (lore)
      ctx.save(); ctx.translate(300, 600); ctx.rotate(-0.2);
      ctx.fillStyle = '#9a9278'; ctx.fillRect(0, 0, 130, 80);
      ctx.fillStyle = '#2a2418'; ctx.font = 'bold 10px Courier New'; ctx.textAlign = 'left';
      ctx.fillText('THIRD WATCHMAN', 8, 20);
      ctx.fillText('MISSING —', 8, 34);
      ctx.fillText('POLICE BAFFLED', 8, 48);
      ctx.restore();
      if (GG.ai.roomOf(S, 'ben') === 'westhall') art.drawBen(ctx, 640, 600, 380, 'room', t);
    },

    easthall(ctx, S, t) {
      camBase(ctx, '#0e1418');
      ctx.fillStyle = '#080b0e';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(480, 180); ctx.lineTo(480, 540); ctx.lineTo(0, VIEW_H); ctx.fill();
      ctx.beginPath(); ctx.moveTo(VIEW_W, 0); ctx.lineTo(800, 180); ctx.lineTo(800, 540); ctx.lineTo(VIEW_W, VIEW_H); ctx.fill();
      floorGrid(ctx, 540, 'rgba(70,80,80,0.2)');
      // round porthole window with the sea
      ctx.fillStyle = '#0a141c';
      ctx.beginPath(); ctx.arc(980, 220, 80, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4a4438'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(980, 220, 80, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,160,170,0.3)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(910, 240); ctx.quadraticCurveTo(980, 225 + Math.sin(t) * 6, 1050, 240); ctx.stroke();
      // barnacle growth in corner
      ctx.fillStyle = '#3d4438';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath(); ctx.arc(60 + Math.random() * 0 + i * 14, 640 - (i % 3) * 16, 8, 0, Math.PI * 2); ctx.fill();
      }
      // "IT'S ME" scratched into the wall — appears some nights
      if (S.hour >= 3) {
        ctx.save();
        ctx.globalAlpha = 0.5 + Math.sin(t * 0.7) * 0.2;
        ctx.fillStyle = '#6a2a2a'; ctx.font = 'italic bold 26px Courier New';
        ctx.fillText('THE TIDE REMEMBERS', 180, 300);
        ctx.restore();
      }
      if (GG.ai.roomOf(S, 'coral') === 'easthall') art.drawCoral(ctx, 620, 600, 360, 'room', t);
    },

    kitchen(ctx, S, t) {
      // the galley camera never works: pure signal loss
      ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      art.staticBurst(ctx, 0.55);
      ctx.fillStyle = 'rgba(200,210,200,0.75)';
      ctx.font = 'bold 34px Courier New'; ctx.textAlign = 'center';
      ctx.fillText('— SIGNAL LOST —', 640, 330);
      ctx.font = '16px Courier New';
      ctx.fillStyle = 'rgba(160,170,160,0.5)';
      ctx.fillText('audio only · galley equipment audible', 640, 366);
      // faint audio waveform
      ctx.strokeStyle = 'rgba(120,200,140,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath();
      const loud = GG.ai.roomOf(S, 'coral') === 'kitchen' ? 42 : 10;
      for (let x = 300; x < 980; x += 6) {
        const y = 460 + (Math.random() - 0.5) * loud;
        x === 300 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    },

    crowsnest(ctx, S, t) {
      camBase(ctx, '#0d1512');
      // the nest: a ship's crow's nest photo-booth
      ctx.fillStyle = '#241a10';
      ctx.beginPath(); ctx.ellipse(640, 520, 320, 90, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#332617';
      ctx.beginPath(); ctx.ellipse(640, 500, 300, 80, 0, 0, Math.PI * 2); ctx.fill();
      // mast
      ctx.fillStyle = '#1c1409'; ctx.fillRect(610, 60, 60, 440);
      // ropes
      ctx.strokeStyle = '#3a3020'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(610, 100); ctx.quadraticCurveTo(400, 300, 360, 560); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(670, 100); ctx.quadraticCurveTo(880, 300, 920, 560); ctx.stroke();
      // perch
      ctx.strokeStyle = '#4a3a20'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(520, 420); ctx.lineTo(760, 420); ctx.stroke();
      art.drawSquawk(ctx, 640, 430, 200, 'room', t, S.squawk.agitation);
      // agitation meter as ruffled feathers on the floor
      ctx.fillStyle = '#5a161b';
      const n = Math.floor(S.squawk.agitation / 12);
      for (let i = 0; i < n; i++) {
        ctx.beginPath(); ctx.ellipse(480 + i * 44, 580 + (i % 2) * 14, 16, 5, 0.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#8a9a94'; ctx.font = '13px Courier New'; ctx.textAlign = 'center';
      ctx.fillText('SQUAWK’S PHOTO ROOST — 25¢', 640, 640);
    },

    fathoms(ctx, S, t) {
      camBase(ctx, '#061014');
      // the basement exhibit: a huge black tank
      ctx.fillStyle = '#020a0e';
      rr(ctx, 240, 100, 800, 480, 12); ctx.fill();
      ctx.strokeStyle = '#1c2a30'; ctx.lineWidth = 10;
      rr(ctx, 240, 100, 800, 480, 12); ctx.stroke();
      // murky water glow
      ctx.fillStyle = rg(ctx, 640, 340, 50, 420, [[0, 'rgba(20,60,70,0.35)'], [1, 'rgba(0,0,0,0)']]);
      ctx.fillRect(240, 100, 800, 480);
      // bubbles
      ctx.fillStyle = 'rgba(140,190,200,0.25)';
      for (let i = 0; i < 10; i++) {
        const bx = 300 + ((i * 173 + t * 30) % 680);
        const by = 560 - ((t * (20 + i * 7) + i * 90) % 440);
        ctx.beginPath(); ctx.arc(bx, by, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
      }
      // the tidecaller in the tank
      const box = S.musicBox;
      const awake = S.tidecallerOut || box <= 30;
      if (!S.tidecallerOut) {
        ctx.save();
        if (awake) ctx.globalAlpha = 0.95;
        else ctx.globalAlpha = 0.55;
        art.drawTidecaller(ctx, 640, 560, awake ? 420 : 340, awake ? 'awake' : 'tank', t);
        ctx.restore();
      } else {
        // tank empty, glass cracked
        ctx.strokeStyle = 'rgba(180,220,230,0.5)'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(640, 300); ctx.lineTo(560, 380); ctx.lineTo(590, 470);
        ctx.moveTo(640, 300); ctx.lineTo(730, 360); ctx.lineTo(710, 480);
        ctx.moveTo(640, 300); ctx.lineTo(640, 440);
        ctx.stroke();
        ctx.fillStyle = 'rgba(142,31,31,0.8)'; ctx.font = 'bold 26px Courier New'; ctx.textAlign = 'center';
        ctx.fillText('EXHIBIT EMPTY', 640, 92);
      }
      // the music box on its pedestal (bottom-center, clear of the monitor panels)
      ctx.fillStyle = '#241c12'; ctx.fillRect(600, 640, 90, 60);
      ctx.fillStyle = '#4a3a20'; rr(ctx, 590, 600, 110, 46, 6); ctx.fill();
      ctx.fillStyle = '#c9a227'; rr(ctx, 600, 608, 90, 30, 4); ctx.fill();
      ctx.fillStyle = '#2a1f08'; ctx.font = 'bold 10px Courier New'; ctx.textAlign = 'center';
      ctx.fillText('LULLABY', 645, 627);
      // crank turns while wound
      ctx.save();
      ctx.translate(716, 622);
      ctx.rotate(S.winding ? t * 8 : (100 - box) * 0.02);
      ctx.strokeStyle = '#8a7430'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22, 0); ctx.lineTo(22, 12); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#8a9a94'; ctx.font = '13px Courier New'; ctx.textAlign = 'center';
      ctx.fillText('“THE TIDECALLER” — recovered 1987, wreck of the MV Lullaby', 640, 60);
    },
  };

  art.drawRoom = function (ctx, camId, S, t) {
    const room = GG.CAMS[camId].room;
    (rooms[room] || rooms.stage)(ctx, S, t);
  };

  GG.art = art;
})();
