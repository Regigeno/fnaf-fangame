import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './game/audio';
import { Game } from './game/Game';
import { renderOffice, officeHitTest, createVisualState, updateVisuals, type VisualState } from './game/renderOffice';
import { renderCamera } from './game/renderCameras';
import { renderJumpscare } from './game/renderJumpscare';
import { loadSave, unlockLore, writeSave, type SaveData } from './game/storage';
import type { GameEvent, GameSnapshot } from './game/types';
import { HUD } from './components/HUD';
import { MainMenu } from './components/MainMenu';
import { IntroOverlay, GameOverOverlay, VictoryOverlay } from './components/Overlays';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  if (!audioRef.current) audioRef.current = new AudioEngine();

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const saveRef = useRef(save);
  saveRef.current = save;

  const commitSave = useCallback((updater: (current: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      writeSave(next);
      return next;
    });
  }, []);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const handleEvent = useCallback(
    (event: GameEvent) => {
      const audio = audioRef.current;
      if (event.type === 'sound') {
        audio?.play(event.name, event.pan, event.intensity);
      } else if (event.type === 'jumpscare') {
        audio?.play('jumpscare', 0, 1);
      } else if (event.type === 'secretFound') {
        commitSave((prev) => unlockLore({ ...prev, secretCam: true }, 'lamp-memo'));
        showToast('New case file recovered: “Do Not Cover the Lamp.”');
      }
    },
    [commitSave, showToast],
  );

  const gameRef = useRef<Game | null>(null);
  if (!gameRef.current) {
    gameRef.current = new Game({
      onEvent: handleEvent,
      secretCamUnlocked: saveRef.current.secretCam,
    });
  }
  const game = gameRef.current;
  if (import.meta.env.DEV) {
    (window as unknown as { __game?: Game }).__game = game;
  }

  const [snap, setSnap] = useState<GameSnapshot>(() => game.getSnapshot());
  const visualRef = useRef<VisualState>(createVisualState());
  const introTimer = useRef<number | null>(null);
  const prevScene = useRef(snap.scene);

  const startNight = useCallback(() => {
    const audio = audioRef.current;
    audio?.init();
    audio?.play('blip');
    game.startNight();
    setSnap(game.getSnapshot());
    if (introTimer.current) window.clearTimeout(introTimer.current);
    introTimer.current = window.setTimeout(() => {
      game.beginShift();
      setSnap(game.getSnapshot());
    }, 2800);
  }, [game]);

  const backToMenu = useCallback(() => {
    game.goToMenu();
    setSnap(game.getSnapshot());
  }, [game]);

  const toggleMute = useCallback(() => {
    const muted = !saveRef.current.muted;
    audioRef.current?.setMuted(muted);
    commitSave((prev) => ({ ...prev, muted }));
  }, [commitSave]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    audioRef.current?.setVolume(saveRef.current.volume);
    audioRef.current?.setMuted(saveRef.current.muted);
  }, []);

  useEffect(() => {
    return () => {
      if (introTimer.current) window.clearTimeout(introTimer.current);
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (prevScene.current === snap.scene) return;
    prevScene.current = snap.scene;
    if (snap.scene === 'gameover') {
      commitSave((prev) => ({
        ...prev,
        bestHour: Math.max(prev.bestHour, Math.min(snap.hour + (snap.hourProgress > 0 ? 1 : 0), 6)),
      }));
    } else if (snap.scene === 'victory') {
      commitSave((prev) => unlockLore({ ...prev, hasWon: true, bestHour: 6 }, 'low-tide'));
    }
  }, [snap.scene, snap.hour, snap.hourProgress, commitSave]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    let uiAccumulator = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(2, Math.floor(rect.width * dpr));
      const height = Math.max(2, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      resize();
      const current = game.getSnapshot();
      const active = current.scene === 'office' || current.scene === 'jumpscare';
      game.update(dt);
      const after = game.getSnapshot();
      updateVisuals(visualRef.current, after, dt);
      const audio = audioRef.current;
      audio?.update(dt, {
        active,
        cameraUp: after.controls.cameraUp,
        powerOut: after.power.out,
        inMenu: after.scene === 'menu',
        jumpscare: after.scene === 'jumpscare',
      });

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      if (after.scene === 'jumpscare' && after.killer) {
        renderJumpscare(ctx, after.killer, after.jumpscareTimer, w, h, saveRef.current.reducedFlashing);
      } else if (after.controls.cameraUp && after.scene === 'office' && !after.power.out) {
        renderCamera(ctx, after, after.controls.currentCam, w, h, now / 1000, saveRef.current.reducedFlashing);
      } else {
        renderOffice(ctx, after, visualRef.current, w, h, now / 1000, saveRef.current.reducedFlashing);
        if (after.scene === 'gameover') {
          ctx.fillStyle = 'rgba(0,0,0,0.68)';
          ctx.fillRect(0, 0, w, h);
        }
      }

      uiAccumulator += dt;
      if (uiAccumulator >= 1 / 30 || after.scene !== current.scene) {
        uiAccumulator = 0;
        setSnap(after);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onVisibility = () => {
      const audio = audioRef.current;
      if (document.hidden) audio?.suspend();
      else {
        last = performance.now();
        audio?.resume();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [game]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && e.code !== 'KeyQ' && e.code !== 'KeyE') return;
      if (snap.scene !== 'office') return;
      if (e.code === 'Space') {
        e.preventDefault();
        game.toggleCamera();
      } else if (e.code === 'KeyA') game.toggleLeftDoor();
      else if (e.code === 'KeyD') game.toggleRightDoor();
      else if (e.code === 'KeyF') game.toggleVent();
      else if (e.code === 'KeyQ') game.setLeftLight(true);
      else if (e.code === 'KeyE') game.setRightLight(true);
      else if (e.code === 'Escape' && snap.controls.cameraUp) game.toggleCamera();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyQ') game.setLeftLight(false);
      else if (e.code === 'KeyE') game.setRightLight(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [game, snap.scene, snap.controls.cameraUp]);

  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (snap.scene !== 'office' || snap.controls.cameraUp) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const hit = officeHitTest(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
    if (hit !== 'poster') return;
    audioRef.current?.play('blip');
    const nextVariant = (visualRef.current.posterVariant + 1) % 3;
    visualRef.current.posterVariant = nextVariant;
    commitSave((prev) => {
      const updated = { ...prev, posterVariant: nextVariant };
      return nextVariant === 2 ? unlockLore(updated, 'first-keeper') : updated;
    });
    if (nextVariant === 2) showToast('Something was taped behind the tide chart. Case file unlocked.');
    else if (nextVariant === 1) showToast('The poster advertises a band that stopped playing in 1994.');
  };

  useEffect(() => {
    visualRef.current.posterVariant = saveRef.current.posterVariant;
  }, []);

  const inGame = snap.scene === 'office' || snap.scene === 'intro' || snap.scene === 'jumpscare';

  return (
    <div className="game-shell">
      <canvas ref={canvasRef} className="game-canvas" onClick={onCanvasClick} />
      {snap.scene === 'menu' && (
        <MainMenu
          save={save}
          onStart={startNight}
          onCommitSave={commitSave}
          audio={audioRef.current}
        />
      )}
      {snap.scene === 'intro' && <IntroOverlay />}
      {inGame && snap.scene !== 'jumpscare' && (
        <HUD
          snap={snap}
          game={game}
          toast={toast}
          muted={save.muted}
          onToggleMute={toggleMute}
          onToggleFullscreen={toggleFullscreen}
          onSecret={() => {
            if (game.discoverSecret()) {
              commitSave((prev) => ({ ...prev, secretCam: true }));
              game.selectCamera('cam00');
            } else if (snap.hour < 3) {
              showToast('The dead frequency only answers after 3 AM.');
            }
          }}
        />
      )}
      {snap.scene === 'gameover' && (
        <GameOverOverlay snap={snap} save={save} onRestart={startNight} onMenu={backToMenu} />
      )}
      {snap.scene === 'victory' && (
        <VictoryOverlay snap={snap} save={save} onRestart={startNight} onMenu={backToMenu} />
      )}
      <div className="rotate-hint">Best experienced with headphones</div>
    </div>
  );
}