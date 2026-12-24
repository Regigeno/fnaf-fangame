/* cameras.js — the monitor: camera feeds, cam map, lullaby winder. */
(function () {
  const GG = (window.GG = window.GG || {});

  const VIEW_W = 1280, VIEW_H = 720;

  // cam button positions on the little boardwalk map (right side of monitor)
  const MAP = {
    1: { x: 1000, y: 120 },  // stage
    2: { x: 920,  y: 220 },  // arcade
    3: { x: 1080, y: 220 },  // prize
    4: { x: 880,  y: 340 },  // west hall
    5: { x: 1120, y: 340 },  // east hall
    6: { x: 1000, y: 300 },  // galley
    7: { x: 830,  y: 140 },  // crow's nest
    8: { x: 1170, y: 140 },  // fathoms
  };
  const CAM_BTN = { w: 78, h: 34 };

  const cams = {
    monitorAnim: 0,       // 0 down, 1 up
    switchStatic: 0,      // static burst timer on cam change
    windBtn: { x: 60, y: 590, w: 220, h: 70 },
  };

  cams.isUp = function () { return cams.monitorAnim > 0.85; };

  cams.update = function (S, dt) {
    const target = S.monitorUp ? 1 : 0;
    const speed = 4.5;
    cams.monitorAnim += Math.sign(target - cams.monitorAnim) * Math.min(Math.abs(target - cams.monitorAnim), dt * speed);
    if (cams.switchStatic > 0) cams.switchStatic -= dt;
  };

  cams.onSwitch = function () { cams.switchStatic = 0.22; };

  function inBox(x, y, b) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

  /* click while monitor up. returns {type:'cam',id} | {type:'wind',on} | null */
  cams.click = function (x, y, S) {
    for (const id in MAP) {
      const p = MAP[id];
      if (inBox(x, y, { x: p.x - CAM_BTN.w / 2, y: p.y - CAM_BTN.h / 2, w: CAM_BTN.w, h: CAM_BTN.h })) {
        return { type: 'cam', id: Number(id) };
      }
    }
    if (inBox(x, y, cams.windBtn)) return { type: 'wind' };
    return null;
  };

  cams.overWind = function (x, y) { return inBox(x, y, cams.windBtn); };

  // ---------- drawing ----------
  cams.draw = function (ctx, S, t) {
    const a = cams.monitorAnim;
    if (a <= 0.01) return;

    // monitor slides up from the bottom
    const slide = (1 - a) * VIEW_H;
    ctx.save();
    ctx.translate(0, slide);

    // feed area
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    if (S.camStaticT > 0) {
      GG.art.staticBurst(ctx, 1);
      ctx.fillStyle = 'rgba(200,60,50,0.8)';
      ctx.font = 'bold 30px Courier New'; ctx.textAlign = 'center';
      ctx.fillText('CAMERAS OFFLINE', 640, 340);
      ctx.font = '15px Courier New';
      ctx.fillStyle = 'rgba(180,120,110,0.7)';
      ctx.fillText('something is in the wires', 640, 372);
    } else {
      GG.art.drawRoom(ctx, S.cam, S, t);
    }

    // cam-feed treatment
    GG.art.scanlines(ctx, 0.10);
    GG.art.grain(ctx, 0.45);
    GG.art.vignette(ctx, 0.6);
    if (cams.switchStatic > 0) GG.art.staticBurst(ctx, Math.min(1, cams.switchStatic * 5));

    // cam label + timestamp (kept below the DOM HUD)
    ctx.fillStyle = 'rgba(220,235,225,0.92)';
    ctx.font = 'bold 20px Courier New'; ctx.textAlign = 'left';
    ctx.fillText(GG.CAMS[S.cam].name, 24, 100);
    ctx.font = '14px Courier New';
    const totalSec = Math.floor(S.nightT);
    const hh = String(S.hour === 0 ? 12 : S.hour).padStart(2, '0');
    const mm = String(Math.floor((S.hourT / GG.HOUR_SECONDS) * 60)).padStart(2, '0');
    ctx.fillText(`${hh}:${mm} AM  ·  ${totalSec}s`, 24, 122);
    // REC dot
    ctx.fillStyle = Math.floor(t * 2) % 2 ? '#c92c2c' : '#5a1010';
    ctx.beginPath(); ctx.arc(1216, 106, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(220,235,225,0.8)'; ctx.font = '13px Courier New';
    ctx.textAlign = 'right'; ctx.fillText('REC', 1196, 111);

    drawMap(ctx, S, t);
    drawWindPanel(ctx, S, t);
    drawSquawkMeter(ctx, S);

    ctx.restore();

    // the monitor's lower bezel while animating
    if (a > 0.01 && a < 0.99) {
      ctx.fillStyle = '#05080a';
      ctx.fillRect(0, VIEW_H - 8, VIEW_W, 8);
    }
  };

  function drawMap(ctx, S, t) {
    // map backdrop
    ctx.fillStyle = 'rgba(4,10,12,0.82)';
    ctx.strokeStyle = '#24403f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(790, 80, 460, 420);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5f857f'; ctx.font = '12px Courier New'; ctx.textAlign = 'center';
    ctx.fillText('— BOARDWALK MAP —', 1020, 100);

    // office marker
    ctx.fillStyle = 'rgba(201,162,39,0.15)';
    ctx.fillRect(960, 420, 120, 60);
    ctx.strokeStyle = '#c9a227'; ctx.strokeRect(960, 420, 120, 60);
    ctx.fillStyle = '#c9a227'; ctx.font = '11px Courier New';
    ctx.fillText('OFFICE', 1020, 452);

    // connections
    ctx.strokeStyle = 'rgba(95,133,127,0.4)';
    const links = [[1, 2], [1, 3], [2, 4], [3, 5], [1, 6], [6, 5], [4, 'office'], [5, 'office'], [1, 7], [1, 8]];
    ctx.beginPath();
    links.forEach(([a, b]) => {
      const pa = MAP[a];
      const pb = b === 'office' ? { x: 1020, y: 420 } : MAP[b];
      ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y);
    });
    ctx.stroke();

    // cam buttons
    for (const id in MAP) {
      const p = MAP[id];
      const active = Number(id) === S.cam;
      ctx.fillStyle = active ? '#c9a227' : 'rgba(20,40,44,0.9)';
      ctx.strokeStyle = active ? '#ffe9a8' : '#2c4a4a';
      ctx.beginPath(); ctx.rect(p.x - CAM_BTN.w / 2, p.y - CAM_BTN.h / 2, CAM_BTN.w, CAM_BTN.h);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = active ? '#0a0d10' : '#9dbdb6';
      ctx.font = 'bold 13px Courier New';
      ctx.fillText('CAM ' + String(id).padStart(2, '0'), p.x, p.y + 4);
    }

    // occupancy blips: where are ben & coral (if their cam is being watched, they show on feed;
    // the map shows faint blips for them anywhere except the galley)
    function blip(who, color) {
      const room = GG.ai.roomOf(S, who);
      if (room === 'kitchen' || room === 'leftdoor' || room === 'rightdoor') return;
      for (const id in GG.CAMS) {
        if (GG.CAMS[id].room === room) {
          const p = MAP[id];
          ctx.fillStyle = color;
          ctx.beginPath(); ctx.arc(p.x + CAM_BTN.w / 2 - 6, p.y - CAM_BTN.h / 2 + 6, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    blip('ben', 'rgba(255,217,77,0.9)');
    blip('coral', 'rgba(125,232,224,0.9)');
  }

  function drawWindPanel(ctx, S, t) {
    const b = cams.windBtn;
    // lullaby meter
    ctx.fillStyle = 'rgba(4,10,12,0.82)';
    ctx.strokeStyle = '#24403f';
    ctx.beginPath(); ctx.rect(40, 480, 260, 190); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5f857f'; ctx.font = '12px Courier New'; ctx.textAlign = 'center';
    ctx.fillText('— TIDE LULLABY —', 170, 502);

    // meter bar
    const pct = S.musicBox / 100;
    ctx.fillStyle = '#0a1214'; ctx.fillRect(60, 516, 220, 18);
    const col = pct > 0.45 ? '#3a7a5a' : pct > 0.25 ? '#b08a2a' : '#b03a2a';
    ctx.fillStyle = col; ctx.fillRect(60, 516, 220 * pct, 18);
    ctx.strokeStyle = '#2c4a4a'; ctx.strokeRect(60, 516, 220, 18);
    if (pct <= 0.3 && Math.floor(t * 3) % 2) {
      ctx.fillStyle = '#c94a3a'; ctx.font = 'bold 12px Courier New';
      ctx.fillText('!! THE MUSIC IS DYING !!', 170, 556);
    }

    // wind button
    const held = S.winding;
    ctx.fillStyle = held ? '#c9a227' : 'rgba(20,40,44,0.95)';
    ctx.strokeStyle = held ? '#ffe9a8' : '#2c4a4a';
    ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = held ? '#0a0d10' : '#9dbdb6';
    ctx.font = 'bold 18px Courier New';
    ctx.fillText(held ? 'WINDING…' : 'HOLD TO WIND', b.x + b.w / 2, b.y + 34);
    ctx.font = '11px Courier New';
    ctx.fillText('(drains power)', b.x + b.w / 2, b.y + 54);
  }

  function drawSquawkMeter(ctx, S) {
    const ag = S.squawk.agitation / 100;
    ctx.fillStyle = 'rgba(4,10,12,0.82)';
    ctx.strokeStyle = '#24403f';
    ctx.beginPath(); ctx.rect(40, 150, 200, 66); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5f857f'; ctx.font = '11px Courier New'; ctx.textAlign = 'left';
    ctx.fillText('SQUAWK TEMPER', 52, 170);
    ctx.fillStyle = '#0a1214'; ctx.fillRect(52, 180, 176, 12);
    ctx.fillStyle = ag > 0.7 ? '#c94a3a' : ag > 0.4 ? '#b08a2a' : '#3a7a5a';
    ctx.fillRect(52, 180, 176 * ag, 12);
    ctx.fillStyle = '#5f857f'; ctx.font = '10px Courier New';
    ctx.fillText('watch CAM 07 to calm him', 52, 208);
  }

  GG.cams = cams;
})();
