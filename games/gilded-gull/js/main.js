/* main.js — boot, render loop, input routing, menu wiring. */
(function () {
  const GG = window.GG;
  const $ = (id) => document.getElementById(id);

  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const VIEW_W = 1280, VIEW_H = 720;

  let mouseX = null, mouseY = null;
  let mouseDown = false;
  let muted = false;

  // ---------- canvas scaling ----------
  function resize() {
    const pad = 0;
    const aw = window.innerWidth - pad, ah = window.innerHeight - pad;
    const scale = Math.min(aw / VIEW_W, ah / VIEW_H);
    canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
    canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  function toGameCoords(e) {
    const r = canvas.getBoundingClientRect();
    const cx = (e.touches ? e.touches[0].clientX : e.clientX);
    const cy = (e.touches ? e.touches[0].clientY : e.clientY);
    return {
      x: ((cx - r.left) / r.width) * VIEW_W,
      y: ((cy - r.top) / r.height) * VIEW_H,
    };
  }

  // ---------- monitor tab ----------
  const TAB = { x: 520, y: 684, w: 240, h: 36 };
  function inTab(x, y) { return x >= TAB.x && x <= TAB.x + TAB.w && y >= TAB.y - 10 && y <= TAB.y + TAB.h; }

  function drawTab(S) {
    if (S.powerOut || S.screen !== 'play') return;
    ctx.save();
    const up = S.monitorUp;
    ctx.fillStyle = 'rgba(10,20,24,0.9)';
    ctx.strokeStyle = '#2c4a4a';
    ctx.beginPath();
    ctx.rect(TAB.x, TAB.y, TAB.w, TAB.h);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9dbdb6';
    ctx.font = 'bold 15px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(up ? '▼  CAMERAS  ▼' : '▲  CAMERAS  ▲', TAB.x + TAB.w / 2, TAB.y + 23);
    ctx.restore();
  }

  // ---------- hallucination overlay ----------
  function drawHalluc(S, t) {
    if (S.hallucT <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, S.hallucT * 2.5) * 0.85;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = Math.floor(t * 12) % 2 ? '#5a1010' : '#1a2a2a';
    ctx.font = 'bold 64px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('THE TIDE REMEMBERS', VIEW_W / 2 + (Math.random() - 0.5) * 10, VIEW_H / 2);
    ctx.font = 'italic 20px Courier New';
    ctx.fillStyle = '#3d5a55';
    ctx.fillText('and it remembers you', VIEW_W / 2, VIEW_H / 2 + 50);
    ctx.restore();
  }

  // ---------- render ----------
  function render(t) {
    const S = GG.game.S;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    if (!S || (!GG.game.running && S.screen !== 'jumpscare')) return;

    if (S.screen === 'jumpscare') {
      GG.art.drawJumpscare(ctx, S.lose === 'power' ? 'ben' : S.lose, GG.game.scareT);
      return;
    }

    if (S.powerOut) {
      GG.art.drawPowerOut(ctx, S, t);
    } else {
      GG.office.draw(ctx, S, t);
    }
    GG.cams.draw(ctx, S, t);
    drawTab(S);
    drawHalluc(S, t);
    GG.art.grain(ctx, 0.35);
  }

  // ---------- main loop ----------
  let last = performance.now();
  function loop(nowMs) {
    const dt = Math.min(0.1, (nowMs - last) / 1000);
    last = nowMs;
    const t = nowMs / 1000;
    const S = GG.game.S;

    if (S && GG.game.running) {
      GG.game.update(dt);
      if (S.screen === 'play' && !S.powerOut) GG.office.update(S, dt, S.monitorUp ? null : mouseX, VIEW_W);
      GG.cams.update(S, dt);
    }
    render(t);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ---------- input ----------
  canvas.addEventListener('mousemove', (e) => {
    const p = toGameCoords(e);
    mouseX = p.x; mouseY = p.y;
  });
  canvas.addEventListener('mouseleave', () => { mouseX = mouseY = null; });

  function press(x, y) {
    const S = GG.game.S;
    if (!S || S.screen !== 'play') return;
    GG.audio.init();

    if (S.monitorUp && GG.cams.isUp()) {
      const hit = GG.cams.click(x, y, S);
      if (hit) {
        if (hit.type === 'cam') GG.game.switchCam(hit.id);
        else if (hit.type === 'wind') GG.game.setWinding(true);
        return;
      }
      if (inTab(x, y)) { GG.game.flipMonitor(); return; }
      return;
    }

    if (inTab(x, y) && !S.powerOut) { GG.game.flipMonitor(); return; }

    if (!S.powerOut) {
      const act = GG.office.click(x, y, S);
      if (act) {
        const [kind, side] = act.split(':');
        if (kind === 'door') GG.game.toggleDoor(side);
        else if (kind === 'light') GG.game.toggleLight(side);
        else if (act === 'honk') GG.audio.honk();
      }
    }
  }

  canvas.addEventListener('mousedown', (e) => {
    mouseDown = true;
    const p = toGameCoords(e);
    press(p.x, p.y);
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
    GG.game.setWinding(false);
  });
  canvas.addEventListener('touchstart', (e) => {
    const p = toGameCoords(e);
    mouseX = p.x; mouseY = p.y;
    press(p.x, p.y);
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', () => {
    GG.game.setWinding(false);
    mouseX = mouseY = null;
  });

  window.addEventListener('keydown', (e) => {
    const S = GG.game.S;
    const k = e.key.toLowerCase();

    // menu easter egg: type 1987
    if (!S || !GG.game.running) {
      GG._codeBuf = (GG._codeBuf || '') + e.key;
      if (GG._codeBuf.length > 8) GG._codeBuf = GG._codeBuf.slice(-8);
      if (GG._codeBuf.endsWith('1987')) {
        try { localStorage.setItem('gg_custom', '1'); } catch (err) {}
        GG.ui.setCustomLocked(false);
        $('custom-note').textContent = '…the tide remembers 1987. custom tide unlocked.';
        GG.audio.init(); GG.audio.honk();
      }
      return;
    }
    if (S.screen !== 'play') return;

    if (k === 'm') return toggleMute();
    if (k === 's' || k === ' ') { e.preventDefault(); return GG.game.flipMonitor(); }
    if (k === 'a') return GG.game.toggleDoor('left');
    if (k === 'd') return GG.game.toggleDoor('right');
    if (k === 'q') return GG.game.toggleLight('left');
    if (k === 'e') return GG.game.toggleLight('right');
    if (k === 'arrowleft') return GG.office.nudge(S, -1);
    if (k === 'arrowright') return GG.office.nudge(S, 1);
    if (k >= '1' && k <= '8') return GG.game.switchCam(Number(k));
  });

  // phone log dismiss (panel is click-through; only the chip is clickable)
  $('phonelog-close').addEventListener('click', () => GG.ui.hideLog());

  // ---------- menus ----------
  function toggleMute() {
    muted = !muted;
    GG.audio.init();
    GG.audio.setMuted(muted);
    GG.ui.setMuteLabel(muted);
    try { localStorage.setItem('gg_muted', muted ? '1' : '0'); } catch (e) {}
  }

  $('btn-start').addEventListener('click', () => {
    GG.audio.init(); GG.audio.click();
    GG.game.startNight({});
  });
  $('btn-howto').addEventListener('click', () => { GG.audio.init(); GG.audio.click(); GG.ui.show('howto'); });
  $('btn-howto-back').addEventListener('click', () => { GG.audio.click(); GG.ui.show('menu'); });
  $('btn-mute').addEventListener('click', toggleMute);
  $('mute-corner').addEventListener('click', toggleMute);

  $('btn-custom').addEventListener('click', () => {
    GG.audio.init(); GG.audio.click();
    let unlocked = false;
    try { unlocked = !!localStorage.getItem('gg_custom'); } catch (e) {}
    if (!unlocked) {
      $('custom-lock').textContent = '🔒 beat the night first';
      setTimeout(() => GG.ui.setCustomLocked(true), 1200);
      return;
    }
    GG.ui.setCustomLocked(false);
    GG.ui.show('custom');
  });
  $('btn-custom-back').addEventListener('click', () => { GG.audio.click(); GG.ui.show('menu'); });

  ['ben', 'coral', 'squawk', 'tide'].forEach((k) => {
    $('cs-' + k).addEventListener('input', (e) => { $('csv-' + k).textContent = e.target.value; });
  });
  $('btn-custom-start').addEventListener('click', () => {
    GG.audio.init(); GG.audio.click();
    const custom = {
      ben: +$('cs-ben').value, coral: +$('cs-coral').value,
      squawk: +$('cs-squawk').value, tide: +$('cs-tide').value,
    };
    GG.game.startNight({ custom });
  });

  $('btn-go-menu').addEventListener('click', () => { GG.audio.click(); GG.ui.show('menu'); });
  $('btn-win-menu').addEventListener('click', () => { GG.audio.click(); GG.ui.show('menu'); });
  $('btn-win-again').addEventListener('click', () => { GG.audio.click(); GG.ui.show('custom'); });

  // ---------- boot state ----------
  try {
    muted = localStorage.getItem('gg_muted') === '1';
    GG.ui.setCustomLocked(!localStorage.getItem('gg_custom'));
  } catch (e) {}
  GG.ui.setMuteLabel(muted);
  GG.ui.show('menu');
  GG.ui.hideHud();
})();
