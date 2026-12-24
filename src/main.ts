/**
 * MIDNIGHT MENAGERIE — entry point, game loop and state machine.
 */

import { Sound } from './audio';
import { Grain, H, W, drawOffice, drawScare } from './art';
import { CAM_ORDER, NightState } from './game';
import {
  MemoTyper,
  addHit,
  beginHits,
  drawCameraView,
  drawGameOver,
  drawHowTo,
  drawIntro,
  drawLore,
  drawMonitorToggle,
  drawNightHUD,
  drawOfficeButtons,
  drawPause,
  drawSixAM,
  drawTitle,
  drawToast,
  drawWin,
  hitAt,
} from './ui';

type Screen = 'title' | 'howto' | 'intro' | 'night' | 'gameover' | 'win' | 'lore';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('Canvas 2D unavailable');

const grain = new Grain();

let screen: Screen = 'title';
let night: NightState | null = null;
let paused = false;
let tGlobal = 0;
let last = performance.now();
let officeFlicker = 1;
let memo: MemoTyper | null = null;
let introCard = 0;
let lorePage = 0;
let typedBuf = '';
let fanClicks = 0;
let fanBoost = false;
let sixAMT = 0;
let firstClear = false;
let toast: { msg: string; t: number } | null = null;

let overtimeUnlocked = false;
try {
  overtimeUnlocked = localStorage.getItem('mm_overtime') === '1';
} catch {
  /* storage unavailable — in-memory only */
}

function showToast(msg: string): void {
  toast = { msg, t: 0 };
}

// ------------------------------------------------------------- flow control

function stopNightAudio(): void {
  Sound.stopFan();
  Sound.stopAmbience();
  Sound.stopMusicBox();
  Sound.setStatic(false);
  Sound.setLightHum('left', false);
  Sound.setLightHum('right', false);
}

function startNight(overtime: boolean): void {
  night = new NightState(overtime);
  screen = 'night';
  paused = false;
  officeFlicker = 1;
  fanClicks = 0;
  fanBoost = false;
  sixAMT = 0;
  firstClear = false;
  memo = overtime
    ? null
    : new MemoTyper([
        'FROM THE DESK OF R. DALGLEISH',
        '(the last night watchman)',
        '',
        'Wind nothing. Open nothing.',
        'Doors and lights eat the generator.',
        'The monitor eats it too.',
        '',
        'EAST: she comes to the right door.',
        'Shut it on her.',
        '',
        'WEST: the soldier freezes while you',
        'watch his room. So watch it.',
        '',
        'The conductor sets the tempo.',
        'Watching him slows the beat.',
        '',
        'The little one hates to be ignored.',
        'Glance at the atrium now and then.',
        '',
        'Survive until 6 AM.',
        'Do not let them finish the show.',
      ]);
  Sound.unlock();
  Sound.startAmbience();
  Sound.startFan();
}

function toTitle(): void {
  stopNightAudio();
  Sound.resumeAll();
  screen = 'title';
  night = null;
  memo = null;
  paused = false;
}

function onFirstGesture(): void {
  Sound.unlock();
  Sound.startAmbience();
}

// ------------------------------------------------------------------ update

function update(dt: number): void {
  if (toast) {
    toast.t += dt;
    if (toast.t > 5.5) toast = null;
  }
  memo?.update(dt);

  if (screen !== 'night' || !night || paused) return;

  night.update(dt);

  if (night.phase === 'jumpscare' && night.scareT > 1.5) {
    stopNightAudio();
    screen = 'gameover';
    return;
  }
  if (night.phase === 'win') {
    sixAMT += dt;
    if (sixAMT > 3.4) {
      stopNightAudio();
      screen = 'win';
      if (!night.overtime && !overtimeUnlocked) {
        overtimeUnlocked = true;
        firstClear = true;
        try {
          localStorage.setItem('mm_overtime', '1');
        } catch {
          /* ignore */
        }
      }
    }
  }
}

// ------------------------------------------------------------------ render

function render(): void {
  ctx!.clearRect(0, 0, W, H);

  if (screen === 'title') {
    drawTitle(
      ctx!,
      grain,
      tGlobal,
      overtimeUnlocked,
      () => {
        onFirstGesture();
        Sound.uiSelect();
        introCard = 0;
        screen = 'intro';
      },
      () => {
        Sound.uiClick();
        screen = 'howto';
      },
      () => {
        Sound.uiSelect();
        startNight(true);
      },
    );
    return;
  }

  if (screen === 'howto') {
    drawHowTo(ctx!, () => {
      Sound.uiClick();
      screen = 'title';
    });
    return;
  }

  if (screen === 'intro') {
    drawIntro(ctx!, grain, introCard, () => {
      Sound.uiClick();
      introCard++;
      if (introCard >= 2) startNight(false);
    });
    return;
  }

  if (screen === 'lore') {
    drawLore(
      ctx!,
      grain,
      lorePage,
      () => {
        Sound.uiClick();
        lorePage = Math.max(0, lorePage - 1);
      },
      () => {
        Sound.uiClick();
        lorePage = Math.min(4, lorePage + 1);
      },
      () => {
        Sound.uiClick();
        screen = 'title';
      },
    );
    return;
  }

  if (screen === 'gameover' && night) {
    drawGameOver(
      ctx!,
      grain,
      tGlobal,
      night.killer ?? 'vesper',
      night.hourLabel(),
      () => {
        Sound.uiSelect();
        startNight(night!.overtime);
      },
      () => {
        Sound.uiClick();
        toTitle();
      },
    );
    return;
  }

  if (screen === 'win' && night) {
    drawWin(
      ctx!,
      grain,
      tGlobal,
      night,
      firstClear,
      () => {
        Sound.uiSelect();
        startNight(true);
      },
      () => {
        Sound.uiClick();
        toTitle();
      },
    );
    return;
  }

  if (screen === 'night' && night) {
    if (night.phase === 'jumpscare') {
      drawScare(ctx!, night.killer ?? 'vesper', tGlobal, Math.min(1, night.scareT / 1.1));
      return;
    }
    if (night.phase === 'win') {
      drawSixAM(ctx!, sixAMT);
      return;
    }

    const blackout = night.blackout !== null;
    const view = night.officeView(officeFlicker, fanBoost ? 2.6 : 1);
    drawOffice(ctx!, view, tGlobal);
    officeFlicker = view.flicker;

    if (!blackout) {
      drawMonitorToggle(ctx!, night, tGlobal);
      if (!night.camUp) {
        drawOfficeButtons(ctx!, night);
        // the fan easter egg
        addHit(460, 510, 120, 130, () => {
          fanClicks++;
          Sound.uiClick();
          if (fanClicks === 5 && !fanBoost) {
            fanBoost = true;
            Sound.whisper();
            showToast('somewhere, something winds a mainspring for you');
          }
        });
      }
    }

    if (night.camUp) {
      drawCameraView(ctx!, night, grain, tGlobal);
    }

    drawNightHUD(ctx!, night, tGlobal, () => {
      Sound.setMuted(!Sound.isMuted());
    });

    if (memo && !night.camUp) {
      memo.draw(ctx!);
      addHit(446, 90, 410, 350, () => {
        memo = null;
        Sound.uiClick();
      });
    }

    if (toast) drawToast(ctx!, toast.msg, toast.t);

    if (paused) {
      drawPause(
        ctx!,
        () => {
          paused = false;
          Sound.resumeAll();
        },
        () => {
          Sound.resumeAll();
          startNight(night!.overtime);
        },
        () => {
          Sound.setMuted(!Sound.isMuted());
        },
        () => {
          Sound.uiClick();
          toTitle();
        },
      );
    }
    return;
  }

  // fallback — should not happen
  ctx!.fillStyle = '#050508';
  ctx!.fillRect(0, 0, W, H);
}

// --------------------------------------------------------------- main loop

function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tGlobal += dt;
  beginHits();
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------- input

function toLogical(e: MouseEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}

canvas.addEventListener('mousemove', (e) => {
  const p = toLogical(e);
  const hover = hitAt(p.x, p.y);
  canvas.classList.toggle('clickable', hover !== null);
});

canvas.addEventListener('mousedown', (e) => {
  e.preventDefault();
  onFirstGesture();
  const p = toLogical(e);
  const hit = hitAt(p.x, p.y);
  if (hit) hit.cb();
});

window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  onFirstGesture();

  if (screen === 'title') {
    if (/^[a-z]$/i.test(e.key)) {
      typedBuf = (typedBuf + e.key.toLowerCase()).slice(-8);
      if (typedBuf.endsWith('finch')) {
        typedBuf = '';
        Sound.uiSelect();
        screen = 'lore';
        lorePage = 0;
        return;
      }
    }
    if (e.key === 'Enter') {
      introCard = 0;
      screen = 'intro';
    }
    if (e.key.toLowerCase() === 'm') Sound.setMuted(!Sound.isMuted());
    return;
  }

  if (e.key.toLowerCase() === 'm') {
    Sound.setMuted(!Sound.isMuted());
    return;
  }

  if (screen === 'intro' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    introCard++;
    if (introCard >= 2) startNight(false);
    return;
  }

  if (screen === 'howto' || screen === 'lore') {
    if (e.key === 'Escape') screen = 'title';
    return;
  }

  if (screen === 'night' && night) {
    if (e.key === 'Escape') {
      paused = !paused;
      if (paused) Sound.suspendAll();
      else Sound.resumeAll();
      return;
    }
    if (paused) return;
    if (e.key === ' ') {
      e.preventDefault();
      night.setCamUp(!night.camUp);
      return;
    }
    const d = parseInt(e.key, 10);
    if (d >= 1 && d <= 8 && night.camUp) {
      night.selectCam(CAM_ORDER[d - 1]);
    }
  }
});

window.addEventListener('blur', () => {
  if (screen === 'night' && night && night.phase === 'playing' && !paused) {
    paused = true;
    Sound.suspendAll();
  }
});

// ------------------------------------------------------------------ resize

function resize(): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
