import { useEffect, useRef, useState } from "react";
import { Game } from "./game/state";
import { audio } from "./game/audio";
import { drawOffice, drawCameraTab, officePan } from "./game/render/office";
import { drawCameraView } from "./game/render/cameras";
import { drawJumpscareFace } from "./game/render/animatronics";
import { drawGlitch, drawNoise, initFx } from "./game/render/fx";
import { HOUR_LABELS, MAP_LAYOUT, MAP_ORIGIN, MAP_SCALE, OFFICE_CLICK, VIEW_H, VIEW_W } from "./game/config";
import type { GameSnapshot, Phase } from "./game/types";
import { loadSave, saveGame } from "./lib/save";
import { TitleScreen } from "./components/TitleScreen";
import { PhoneCall } from "./components/PhoneCall";
import { GameOverScreen } from "./components/GameOverScreen";
import { VictoryScreen } from "./components/VictoryScreen";
import { HudOverlay } from "./components/HudOverlay";
import { LoreDrawer } from "./components/LoreDrawer";
import { PauseMenu } from "./components/PauseMenu";
import { IntroCard } from "./components/IntroCard";
import { TouchControls } from "./components/TouchControls";

const MAP_ORIGIN_HIT = MAP_ORIGIN;

function inRect(x: number, y: number, r: { x: number; y: number; w: number; h: number }) {
  return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [phase, setPhase] = useState<Phase>("title");
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [unlocked, setUnlocked] = useState<string[]>(() => loadSave().notes);
  const [deaths, setDeaths] = useState<number>(() => loadSave().deaths);
  const [loreOpen, setLoreOpen] = useState(false);
  const [loreFocus, setLoreFocus] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [newNote, setNewNote] = useState<string | null>(null);
  const [showIntro, setShowIntro] = useState(true);
  const [bestHour, setBestHour] = useState<number>(() => loadSave().bestHour);
  const [hoverTab, setHoverTab] = useState(false);

  const openFiles = (noteId?: string) => {
    if (noteId) setLoreFocus(noteId);
    setLoreOpen(true);
  };

  const pausedRef = useRef(false);
  const loreRef = useRef(false);
  pausedRef.current = paused || loreOpen || showIntro;

  // ------------------------------------------------------------ game boot
  const buildGame = (opts: { resumeSave?: boolean } = {}) => {    const saved = loadSave();
    const g = new Game({
      onPhaseChange: (p) => {
        setPhase(p);
        if (p === "victory") {
          const s = loadSave();
          s.nightsCleared = (s.nightsCleared ?? 0) + 1;
          s.bestHour = 6;
          saveGame(s);
          setBestHour(6);
          g.unlockNote("note-4");
        }
      },
      onLoreUnlock: (id) => {
        setUnlocked((u) => {
          if (u.includes(id)) return u;
          const next = [...u, id];
          const s = loadSave();
          s.notes = next;
          saveGame(s);
          return next;
        });
        setNewNote(id);
        window.setTimeout(() => setNewNote(null), 6000);
      },
      unlocked: saved.notes,
      deaths: saved.deaths,
    });
    gameRef.current = g;
    if (import.meta.env.DEV) {
      (window as unknown as { __lullaby: unknown }).__lullaby = {
        game: g,
        skip: (seconds: number) => {
          for (let i = 0; i < seconds * 30; i++) {
            if (g.snap.jumpscare || g.snap.phase !== "playing") break;
            g.update(1 / 30);
          }
        },
        forceVictory: () => {
          g.snap.time = 359.5;
          g.update(1);
        },
      };
    }
    return g;
  };

  const startNight = () => {
    initFx();
    audio.init().then(() => {
      audio.startAmbience();
      audio.titleDrone();
    });
    const g = buildGame();
    setSnap({ ...g.snap });
    setShowIntro(true);
    setPhase("phone");
    if (import.meta.env.DEV) {
      (window as unknown as { __audio: unknown }).__audio = audio;
    }
  };

  // --------------------------------------------------------------- input
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const toLocal = (e: PointerEvent | MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * VIEW_W;
      const y = ((e.clientY - r.top) / r.height) * VIEW_H;
      return { x, y };
    };

    const onMove = (e: PointerEvent) => {
      const g = gameRef.current;
      if (!g || g.snap.phase !== "playing") return;
      const { x, y } = toLocal(e);
      g.setLook(x / VIEW_W);
      setHoverTab(!g.snap.camUp && inRect(x, y, OFFICE_CLICK.camTab));
    };

    const onClick = (e: PointerEvent) => {
      const g = gameRef.current;
      if (!g || g.snap.phase !== "playing") return;
      const { x, y } = toLocal(e);
      handleCanvasClick(g, x, y);
    };

    const onUp = () => {
      const g = gameRef.current;
      if (g) g.setCrank(false);
    };

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onClick);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onClick);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  const handleCanvasClick = (g: Game, x: number, y: number) => {
    const s = g.snap;
    if (s.powerOut) return;

    if (s.camUp) {
      // Minimap cells
      for (const cell of MAP_LAYOUT) {
        if (cell.cam === undefined) continue;
        if (cell.cam === 9 && !s.secretCamUnlocked) continue;
        const cx = MAP_ORIGIN.x + cell.rect.x * MAP_SCALE;
        const cy = MAP_ORIGIN.y + cell.rect.y * MAP_SCALE;
        if (
          inRect(x, y, {
            x: cx,
            y: cy,
            w: cell.rect.w * MAP_SCALE,
            h: cell.rect.h * MAP_SCALE,
          })
        ) {
          g.selectCam(cell.cam);
          return;
        }
      }
      // The far-lanes hotspot reveals CAM 9.
      if (
        s.camIndex === 2 &&
        !s.secretCamUnlocked &&
        x > VIEW_W * 0.3 &&
        x < VIEW_W * 0.62 &&
        y < VIEW_H * 0.56
      ) {
        g.unlockSecretCam();
        return;
      }
      // Anywhere on the bottom strip drops the feed.
      if (y > VIEW_H - 62) {
        g.setCamUp(false);
        return;
      }
      // Clicking the feed itself also drops it (like the FNAF tab).
      if (!inRect(x, y, { x: MAP_ORIGIN.x - 20, y: MAP_ORIGIN.y - 20, w: 250, h: 250 })) {
        g.setCamUp(false);
      }
      return;
    }

    // ---- Office controls, in office space.
    const ox = x + officePan(s.lookX);

    if (inRect(ox, y, OFFICE_CLICK.leftDoor)) return g.toggleDoor("left");
    if (inRect(ox, y, OFFICE_CLICK.leftLight)) return g.toggleLight("left");
    if (inRect(ox, y, OFFICE_CLICK.rightDoor)) return g.toggleDoor("right");
    if (inRect(ox, y, OFFICE_CLICK.rightLight)) return g.toggleLight("right");
    if (inRect(ox, y, OFFICE_CLICK.hatch)) return g.toggleHatch();
    if (inRect(ox, y, OFFICE_CLICK.crank)) {
      // Hold to wind the jukebox; released on pointerup.
      g.setCrank(true);
      return;
    }
    if (inRect(ox, y, OFFICE_CLICK.monitor) || inRect(x, y, OFFICE_CLICK.camTab)) {
      g.setCamUp(true);
      return;
    }
    if (inRect(ox, y, OFFICE_CLICK.welcomeCard)) {
      g.unlockNote("note-1");
      openFiles("note-1");
      return;
    }
  };

  // -------------------------------------------------------------- render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    let last = performance.now();
    let reveal = 1;
    let glitch = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const g = gameRef.current;
      const snapNow = g?.snap;

      const cw = canvas.width;
      const ch = canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, cw, ch);

      if (!snapNow) return;

      // Update sim only when not paused/menued. The scare always plays out.
      if (snapNow.jumpscare) {
        g!.update(dt);
      } else if (!pausedRef.current && snapNow.phase === "playing") {
        if (snapNow.powerOut) g!.updatePowerOut(dt);
        else g!.update(dt);
      } else if (snapNow.phase === "phone" && !pausedRef.current) {
        g!.update(dt);
      }

      // Scale to virtual resolution.
      const scale = Math.min(cw / VIEW_W, ch / VIEW_H);
      const offX = (cw - VIEW_W * scale) / 2;
      const offY = (ch - VIEW_H * scale) / 2;
      ctx.setTransform(scale, 0, 0, scale, offX, offY);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_W, VIEW_H);
      ctx.clip();

      if (snapNow.phase === "playing" || snapNow.phase === "phone") {
        if (snapNow.camUp) {
          reveal = Math.min(1, reveal + dt * 5);
          drawCameraView(ctx, snapNow, snapNow.camUp ? 1 : 0, reveal);
          if (glitch > 0) {
            drawGlitch(ctx, glitch);
            glitch = Math.max(0, glitch - dt * 3);
          }
        } else {
          reveal = 0;
          drawOffice(ctx, snapNow);
          drawCameraTab(ctx, snapNow, hoverTabRef.current);
          if (snapNow.lightsFlicker > 0 && Math.random() > 0.7) {
            ctx.fillStyle = "rgba(0,0,0,0.5)";
            ctx.fillRect(0, 0, VIEW_W, VIEW_H);
          }
        }
      }

      // Jumpscare overlays everything.
      if (snapNow.jumpscare) {
        const j = snapNow.jumpscare;
        drawJumpscareFace(ctx, j.who, j.t, VIEW_W, VIEW_H);
        drawNoise(ctx, 0.3);
      }

      ctx.restore();

      // Letterbox fill
      if (offX > 0) {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, offX, ch);
        ctx.fillRect(cw - offX, 0, offX, ch);
      }
      if (offY > 0) {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, cw, offY);
        ctx.fillRect(0, ch - offY, cw, offY);
      }

      // Push a shallow snapshot to React at ~12 Hz for HUD text. Only while
      // actually playing — other phases don't read per-frame state, and the
      // constant re-render would restart component timers.
      if (g) {
        const t = performance.now();
        const phaseChanged = lastPhase !== g.snap.phase;
        if (phaseChanged || (g.snap.phase === "playing" && t - lastPush > 80)) {
          lastPush = t;
          lastPhase = g.snap.phase;
          setSnap({
            ...g.snap,
            animatronics: g.snap.animatronics.map((a) => ({ ...a })),
            toasts: g.snap.toasts.map((x) => ({ ...x })),
          });
        }
      }
    };
    let lastPush = 0;
    let lastPhase: string = "";
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const hoverTabRef = useRef(false);
  hoverTabRef.current = hoverTab;

  // ------------------------------------------------------------- keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const g = gameRef.current;
      if (!g) return;
      if (e.key === "Escape") {
        if (loreOpen) return setLoreOpen(false);
        if (g.snap.phase === "playing") setPaused((p) => !p);
        return;
      }
      if (g.snap.phase !== "playing") return;
      if (paused || loreOpen) return;
      switch (e.key.toLowerCase()) {
        case " ":
          e.preventDefault();
          g.setCamUp(!g.snap.camUp);
          break;
        case "a":
          g.toggleDoor("left");
          break;
        case "d":
          g.toggleDoor("right");
          break;
        case "q":
          g.toggleLight("left");
          break;
        case "e":
          g.toggleLight("right");
          break;
        case "w":
          g.toggleHatch();
          break;
        case "s":
          g.setCrank(true);
          break;
        case "c":
          g.setCamUp(true);
          break;
        case "m":
          setMuted((m) => {
            audio.setMuted(!m);
            return !m;
          });
          break;
        case "arrowleft":
          g.setLook(g.snap.lookX - 0.08);
          break;
        case "arrowright":
          g.setLook(g.snap.lookX + 0.08);
          break;
        case "1":
        case "2":
        case "3":
        case "4":
        case "5":
        case "6":
        case "7":
        case "8":
        case "9":
          if (g.snap.camUp) g.selectCam(Number(e.key));
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "s") gameRef.current?.setCrank(false);
    };
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [paused, loreOpen]);

  // Save deaths / best hour on phase change out of a night.
  useEffect(() => {
    if (phase === "gameover" && snap) {
      const s = loadSave();
      s.deaths = (s.deaths ?? 0) + 1;
      s.bestHour = Math.max(s.bestHour ?? 0, snap.hour);
      saveGame(s);
      setDeaths(s.deaths);
      setBestHour(s.bestHour);
    }
  }, [phase]);

  const restart = () => {
    audio.hardReset();
    setShowIntro(false);
    const g = buildGame();
    g.beginNight();
    setSnap({ ...g.snap });
    setPhase("playing");
  };

  const toTitle = () => {
    audio.hardReset();
    gameRef.current = null;
    setSnap(null);
    setPhase("title");
    setPaused(false);
    setLoreOpen(false);
  };

  return (
    <div className="app">
      <div className="stage">
        <canvas
          ref={canvasRef}
          className="game-canvas"
          onContextMenu={(e) => e.preventDefault()}
        />

        {phase === "title" && (
          <TitleScreen
            onStart={startNight}
            deaths={deaths}
            bestHour={bestHour}
            noteCount={unlocked.length}
            onOpenLore={() => openFiles()}
            onToggleMute={() => {
              audio.init().then(() => {
                const m = !audio.isMuted();
                audio.setMuted(m);
                setMuted(m);
                if (!m) audio.titleDrone();
              });
            }}
            muted={muted}
          />
        )}

        {showIntro && phase === "phone" && <IntroCard onDone={() => setShowIntro(false)} />}

        {phase === "phone" && snap && !showIntro && (
          <PhoneCall onBegin={() => gameRef.current?.beginNight()} />
        )}

        {phase === "playing" && snap && !paused && !loreOpen && (
          <HudOverlay
            snap={snap}
            hourLabel={HOUR_LABELS[Math.min(snap.hour, 6)]}
            onCameras={() => gameRef.current?.setCamUp(!snap.camUp)}
            onPause={() => setPaused(true)}
            onLore={() => openFiles()}
            newNote={newNote}
            muted={muted}
            onToggleMute={() => {
              const m = !audio.isMuted();
              audio.setMuted(m);
              setMuted(m);
            }}
          />
        )}

        {phase === "playing" && snap && !paused && !loreOpen && !snap.camUp && (
          <TouchControls
            snap={snap}
            onDoor={(s) => gameRef.current?.toggleDoor(s)}
            onLight={(s) => gameRef.current?.toggleLight(s)}
            onHatch={() => gameRef.current?.toggleHatch()}
            onCrank={(on) => gameRef.current?.setCrank(on)}
            onCameras={() => gameRef.current?.setCamUp(!snap.camUp)}
          />
        )}

        {phase === "playing" && paused && (
          <PauseMenu
            onResume={() => setPaused(false)}
            onQuit={toTitle}
            muted={muted}
            onToggleMute={() => {
              const m = !audio.isMuted();
              audio.setMuted(m);
              setMuted(m);
            }}
          />
        )}

        {phase === "gameover" && snap && (
          <GameOverScreen
            snap={snap}
            onRetry={restart}
            onTitle={toTitle}
            deaths={deaths}
          />
        )}

        {phase === "victory" && snap && (
          <VictoryScreen
            onAgain={restart}
            onTitle={toTitle}
            onOpenLore={() => openFiles()}
            unlocked={unlocked}
          />
        )}

        {loreOpen && (
          <LoreDrawer
            unlocked={unlocked}
            focus={loreFocus}
            onClose={() => {
              setLoreOpen(false);
              setLoreFocus(null);
            }}
            inGame={phase === "playing"}
          />
        )}
      </div>
    </div>
  );
}
