import React, { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import { CAMERA_ORDER, CAMERAS, formatClockHour } from '../game/constants';
import {
  createInitialState,
  getActiveBriefingLine,
  selectCamera,
  setWindingChime,
  skipBriefing,
  stepGameState,
  toggleLeftDoor,
  toggleLeftLight,
  toggleMonitor,
  toggleRightDoor,
  toggleRightLight,
  toggleVentSeal,
  triggerBobblehead,
  triggerPosterInspect,
} from '../game/engine';
import { CameraId, DifficultyMode, GameEvent, GameState } from '../game/types';
import { renderCameraFeed } from '../render/cameraRenderer';
import { renderJumpscare } from '../render/jumpscareRenderer';
import { hitTestOffice, renderOffice } from '../render/officeRenderer';

interface GameViewProps {
  difficulty: DifficultyMode;
  onGameOver: (finalState: GameState) => void;
  onVictory: (finalState: GameState) => void;
  onQuitToTitle: () => void;
}

export const GameView: React.FC<GameViewProps> = ({
  difficulty,
  onGameOver,
  onVictory,
  onQuitToTitle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState>(createInitialState(difficulty, 'playing'));
  const endedRef = useRef(false);
  const lastBriefingIdRef = useRef<number>(-1);
  const [hud, setHud] = useState<GameState>(stateRef.current);
  const [muted, setMuted] = useState(soundEngine.isMuted());

  const dispatchEvents = useCallback((events: GameEvent[]) => {
    for (const ev of events) {
      soundEngine.handleEvent(ev);
    }
  }, []);

  const applyAction = useCallback(
    (fn: (s: GameState) => { state: GameState; events: GameEvent[] }) => {
      const res = fn(stateRef.current);
      stateRef.current = res.state;
      dispatchEvents(res.events);
      setHud(res.state);
    },
    [dispatchEvents]
  );

  // Start observatory ambient sound on mount
  useEffect(() => {
    soundEngine.startAmbient();
    return () => {
      soundEngine.stopAmbient();
    };
  }, []);

  // Main 60fps simulation & Canvas 2D rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastMs = performance.now();
    let hudSyncAccum = 0;

    const loop = (nowMs: number) => {
      const dt = Math.min(0.1, (nowMs - lastMs) / 1000);
      lastMs = nowMs;
      const nowSec = nowMs / 1000;

      const { state: next, events } = stepGameState(stateRef.current, dt);
      stateRef.current = next;
      if (events.length > 0) {
        dispatchEvents(events);
      }

      // Play subtle cassette cue when a new briefing line appears
      const activeLine = getActiveBriefingLine(next);
      if (activeLine && activeLine.id !== lastBriefingIdRef.current) {
        lastBriefingIdRef.current = activeLine.id;
        soundEngine.playTapeCue();
      }

      // Sync continuous ambient sound (fan, fluorescent buzz, CRT whine)
      soundEngine.updateContinuousState({
        playing: next.phase === 'playing',
        blackout: next.phase === 'blackout',
        anyLightOn: next.leftLightOn || next.rightLightOn,
        monitorOpen: next.monitorOpen,
        paused: next.paused,
      });

      // Trigger end screen callbacks once
      if (!endedRef.current) {
        if (next.phase === 'gameover') {
          endedRef.current = true;
          onGameOver(next);
          return;
        }
        if (next.phase === 'victory') {
          endedRef.current = true;
          onVictory(next);
          return;
        }
      }

      // Render active scene to canvas
      const viewW = window.innerWidth;
      const viewH = window.innerHeight;
      if (next.phase === 'jumpscare' && next.jumpscare) {
        renderJumpscare(ctx, viewW, viewH, next.jumpscare, nowSec);
      } else if (next.monitorAnim > 0.55) {
        renderCameraFeed(ctx, viewW, viewH, next, nowSec);
      } else {
        renderOffice(ctx, viewW, viewH, next, nowSec);
        // Mechanical monitor flip transition overlay
        if (next.monitorAnim > 0.02) {
          const flipH = viewH * next.monitorAnim * 1.4;
          ctx.fillStyle = '#09100b';
          ctx.fillRect(0, viewH - flipH, viewW, flipH);
          ctx.strokeStyle = '#6be88c';
          ctx.lineWidth = 3;
          ctx.strokeRect(12, viewH - flipH + 8, viewW - 24, flipH - 16);
        }
      }

      // Sync React HUD ~15 times/sec (and immediately on actions)
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.065) {
        hudSyncAccum = 0;
        setHud({ ...next });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [dispatchEvents, onGameOver, onVictory]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && e.code !== 'KeyF') return;
      const s = stateRef.current;

      if (e.code === 'Escape') {
        if (s.phase === 'playing' || s.phase === 'blackout') {
          stateRef.current = { ...s, paused: !s.paused, windingChime: false };
          setHud(stateRef.current);
        }
        return;
      }

      if (s.paused || s.phase !== 'playing') return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          applyAction((st) => toggleMonitor(st));
          break;
        case 'KeyQ':
          applyAction(toggleLeftDoor);
          break;
        case 'KeyW':
          applyAction(toggleLeftLight);
          break;
        case 'KeyP':
          applyAction(toggleRightDoor);
          break;
        case 'KeyO':
          applyAction(toggleRightLight);
          break;
        case 'KeyE':
          applyAction(toggleVentSeal);
          break;
        case 'KeyA':
        case 'ArrowLeft':
          stateRef.current = { ...s, targetPan: Math.max(-1, s.targetPan - 0.55) };
          break;
        case 'KeyD':
        case 'ArrowRight':
          stateRef.current = { ...s, targetPan: Math.min(1, s.targetPan + 0.55) };
          break;
        case 'KeyF':
          if (s.monitorOpen && s.activeCamera === 'CAM_08') {
            stateRef.current = setWindingChime(s, true);
            setHud(stateRef.current);
          }
          break;
        default: {
          if (s.monitorOpen && e.code.startsWith('Digit')) {
            const num = parseInt(e.code.replace('Digit', ''), 10);
            if (num >= 1 && num <= 8) {
              const cam = `CAM_0${num}` as CameraId;
              applyAction((st) => selectCamera(st, cam));
            }
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyF' && stateRef.current.windingChime) {
        stateRef.current = setWindingChime(stateRef.current, false);
        setHud(stateRef.current);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [applyAction]);

  // Smooth panoramic office mouse panning
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.paused || s.monitorOpen || (s.phase !== 'playing' && s.phase !== 'blackout')) return;
    const norm = (e.clientX / window.innerWidth) * 2 - 1; // -1..1
    const deadZone = 0.16;
    let pan = 0;
    if (Math.abs(norm) > deadZone) {
      pan = Math.sign(norm) * Math.min(1, (Math.abs(norm) - deadZone) / (1 - deadZone));
    }
    stateRef.current = { ...s, targetPan: pan };
  };

  // Direct clickable office hotspots (doors, lights, vent, Orion bobblehead, poster)
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    soundEngine.unlock();
    const s = stateRef.current;
    if (s.paused || s.monitorOpen || s.phase !== 'playing') return;

    const hit = hitTestOffice(
      e.clientX,
      e.clientY,
      window.innerWidth,
      window.innerHeight,
      s.officePan
    );
    switch (hit) {
      case 'left_door':
        applyAction(toggleLeftDoor);
        break;
      case 'left_light':
        applyAction(toggleLeftLight);
        break;
      case 'right_door':
        applyAction(toggleRightDoor);
        break;
      case 'right_light':
        applyAction(toggleRightLight);
        break;
      case 'vent_seal':
        applyAction(toggleVentSeal);
        break;
      case 'bobblehead':
        applyAction(triggerBobblehead);
        break;
      case 'poster':
        applyAction(triggerPosterInspect);
        break;
    }
  };

  const handleWindStart = () => {
    soundEngine.unlock();
    stateRef.current = setWindingChime(stateRef.current, true);
    setHud(stateRef.current);
  };

  const handleWindStop = () => {
    if (!stateRef.current.windingChime) return;
    stateRef.current = setWindingChime(stateRef.current, false);
    setHud(stateRef.current);
  };

  const activeBriefing = getActiveBriefingLine(hud);
  const isPlaying = hud.phase === 'playing';
  const showOfficeHud = isPlaying && !hud.monitorOpen;
  const chimeDanger = hud.pendulum.chimeTension < 35 || hud.pendulum.stage === 3;

  return (
    <div className="screen-root">
      <canvas
        ref={canvasRef}
        className="full-canvas"
        onMouseMove={handleMouseMove}
        onClick={handleCanvasClick}
      />

      {/* Top-Right Clock & Shift Info */}
      {hud.phase !== 'jumpscare' && (
        <div className="hud-top-right">
          <div className="hud-clock">{formatClockHour(hud.hour)}</div>
          <div className="hud-night-label">
            {hud.difficulty === 'eclipse' ? 'ECLIPSE SHIFT // HARD' : 'NIGHT 1 // ALDERBROOK'}
          </div>
          <div className="hud-top-actions">
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                const next = !muted;
                setMuted(next);
                soundEngine.setMuted(next);
              }}
            >
              {muted ? 'MUTED' : 'SFX ON'}
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                stateRef.current = {
                  ...stateRef.current,
                  paused: !stateRef.current.paused,
                  windingChime: false,
                };
                setHud(stateRef.current);
              }}
            >
              PAUSE [ESC]
            </button>
          </div>
        </div>
      )}

      {/* Cassette Answering Machine Briefing Bar */}
      {isPlaying && activeBriefing && (
        <div className="briefing-banner">
          <div className="briefing-header">
            <span>● {activeBriefing.speaker}</span>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                stateRef.current = skipBriefing(stateRef.current);
                setHud(stateRef.current);
              }}
            >
              SKIP TAPE
            </button>
          </div>
          <div className="briefing-text">{activeBriefing.text}</div>
        </div>
      )}

      {/* Urgent Overhead Vent Breach Alert */}
      {isPlaying && hud.pendulum.stage === 3 && !hud.ventSealed && (
        <button
          type="button"
          className="breach-alert"
          onClick={() => {
            if (hud.monitorOpen) {
              applyAction((st) => toggleMonitor(st));
            }
            applyAction(toggleVentSeal);
          }}
        >
          ⚠ CEILING VENT BREACH — SEAL VENT [E] NOW!
        </button>
      )}

      {/* Lore Easter Egg Discovery Toast */}
      {isPlaying && hud.recentNotice && <div className="lore-toast">{hud.recentNotice}</div>}

      {/* Quick-Access Edge Controls (Office View) */}
      {showOfficeHud && (
        <>
          <div className="office-quick-left">
            <button
              type="button"
              className={`quick-btn ${hud.leftDoorClosed ? 'door-on' : ''}`}
              onClick={() => applyAction(toggleLeftDoor)}
            >
              W. DOOR
              <br />
              [Q]
            </button>
            <button
              type="button"
              className={`quick-btn ${hud.leftLightOn ? 'light-on' : ''}`}
              onClick={() => applyAction(toggleLeftLight)}
            >
              W. LIGHT
              <br />
              [W]
            </button>
          </div>

          <div className="office-quick-right">
            <button
              type="button"
              className={`quick-btn ${hud.rightDoorClosed ? 'door-on' : ''}`}
              onClick={() => applyAction(toggleRightDoor)}
            >
              E. DOOR
              <br />
              [P]
            </button>
            <button
              type="button"
              className={`quick-btn ${hud.rightLightOn ? 'light-on' : ''}`}
              onClick={() => applyAction(toggleRightLight)}
            >
              E. LIGHT
              <br />
              [O]
            </button>
            <button
              type="button"
              className={`quick-btn ${hud.ventSealed ? 'vent-on' : ''}`}
              onClick={() => applyAction(toggleVentSeal)}
            >
              VENT
              <br />
              [E]
            </button>
          </div>
        </>
      )}

      {/* Bottom-Left Generator Power & Analog Usage Meter */}
      {isPlaying && (
        <div className="hud-bottom-left">
          <div className="power-row">
            <span className="power-label">GENERATOR</span>
            <span className={`power-value ${hud.power < 20 ? 'low' : ''}`}>
              {Math.ceil(hud.power)}%
            </span>
          </div>
          <div className="usage-row">
            <span className="power-label">USAGE</span>
            <div className="usage-bars">
              {[1, 2, 3, 4, 5, 6].map((lvl) => {
                const active = lvl <= hud.usageLevel;
                const cls = !active
                  ? ''
                  : lvl <= 2
                    ? 'active-green'
                    : lvl <= 4
                      ? 'active-amber'
                      : 'active-red';
                return <div key={lvl} className={`usage-bar ${cls}`} />;
              })}
            </div>
          </div>
        </div>
      )}

      {/* CCTV Interactive Floorplan Map (When Monitor Open) */}
      {isPlaying && hud.monitorOpen && (
        <div className="cam-map-panel">
          <div className="cam-map-title">
            <span>OBSERVATORY FLOORPLAN</span>
            <span>{CAMERAS[hud.activeCamera].shortLabel}</span>
          </div>
          <div className="cam-floorplan">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              {/* Architectural corridor links */}
              <line x1="50" y1="12" x2="24" y2="32" stroke="#366c45" strokeWidth="1.2" />
              <line x1="50" y1="12" x2="76" y2="32" stroke="#366c45" strokeWidth="1.2" />
              <line x1="24" y1="32" x2="16" y2="56" stroke="#366c45" strokeWidth="1.2" />
              <line x1="76" y1="32" x2="84" y2="56" stroke="#366c45" strokeWidth="1.2" />
              <line x1="16" y1="56" x2="26" y2="79" stroke="#366c45" strokeWidth="1.2" />
              <line x1="84" y1="56" x2="74" y2="79" stroke="#366c45" strokeWidth="1.2" />
              <line x1="26" y1="79" x2="42" y2="90" stroke="#7b5f27" strokeWidth="1.2" strokeDasharray="2 2" />
              <line x1="74" y1="79" x2="58" y2="90" stroke="#7b5f27" strokeWidth="1.2" strokeDasharray="2 2" />
              <line x1="50" y1="48" x2="50" y2="88" stroke="#996b2f" strokeWidth="1.2" strokeDasharray="2 2" />
            </svg>

            {CAMERA_ORDER.map((camId) => {
              const def = CAMERAS[camId];
              const isActive = hud.activeCamera === camId;
              const isAlert = camId === 'CAM_08' && chimeDanger;
              return (
                <button
                  key={camId}
                  type="button"
                  style={{ left: `${def.mapX}%`, top: `${def.mapY}%` }}
                  className={`cam-node-btn ${isActive ? 'active' : ''} ${isAlert ? 'alert' : ''}`}
                  onClick={() => applyAction((st) => selectCamera(st, camId))}
                  title={`${def.shortLabel} — ${def.name}`}
                >
                  {def.shortLabel.replace('CAM ', 'C')}
                  {isAlert ? '!' : ''}
                </button>
              );
            })}

            <div className="cam-you-badge">YOU (BOOTH)</div>
          </div>
        </div>
      )}

      {/* CAM 08 Orrery Chime Wind-Up Control */}
      {isPlaying && hud.monitorOpen && hud.activeCamera === 'CAM_08' && (
        <div className="chime-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
            <span style={{ color: '#a5f0b8', letterSpacing: '0.12em' }}>
              ORRERY CHIME TENSION
            </span>
            <strong style={{ color: chimeDanger ? '#ff6464' : '#d6ffe0' }}>
              {hud.pendulum.stage === 3 ? 'UNWOUND!' : `${Math.ceil(hud.pendulum.chimeTension)}%`}
            </strong>
          </div>
          <div className="chime-meter-track">
            <div
              className="chime-meter-fill"
              style={{
                width: `${hud.pendulum.chimeTension}%`,
                background:
                  hud.pendulum.chimeTension > 45
                    ? '#4ad97b'
                    : hud.pendulum.chimeTension > 20
                      ? '#e8ad38'
                      : '#eb4040',
              }}
            />
          </div>
          <button
            type="button"
            disabled={hud.pendulum.stage === 3}
            className={`chime-wind-btn ${hud.windingChime ? 'winding' : ''}`}
            onMouseDown={handleWindStart}
            onMouseUp={handleWindStop}
            onMouseLeave={handleWindStop}
            onTouchStart={handleWindStart}
            onTouchEnd={handleWindStop}
          >
            {hud.pendulum.stage === 3
              ? 'BREACHED — DROP MONITOR & SEAL VENT [E]'
              : hud.windingChime
                ? '♫ WINDING ORRERY CHIME... ♫'
                : 'HOLD TO WIND CHIME [F]'}
          </button>
        </div>
      )}

      {/* Bottom-Center Monitor Flip Bar */}
      {isPlaying && (
        <button
          type="button"
          className="monitor-toggle-bar"
          onClick={() => applyAction((st) => toggleMonitor(st))}
        >
          {hud.monitorOpen ? '▼ LOWER SECURITY MONITOR [SPACE] ▼' : '▲ OPEN SECURITY MONITOR [SPACE] ▲'}
        </button>
      )}

      {/* Pause Modal */}
      {hud.paused && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 440, textAlign: 'center' }}>
            <div className="modal-header">
              <h2>SHIFT PAUSED</h2>
              <span style={{ fontSize: 12, color: '#d4a64a' }}>{formatClockHour(hud.hour)}</span>
            </div>
            <p style={{ fontSize: 13, color: '#b4bfd6', marginBottom: 20 }}>
              Generator Power: <strong>{Math.ceil(hud.power)}%</strong> — Remain vigilant until 6:00 AM.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  stateRef.current = { ...stateRef.current, paused: false };
                  setHud(stateRef.current);
                }}
              >
                <span>▶ RESUME WATCH</span>
                <span className="btn-tag">[ESC]</span>
              </button>
              <button type="button" className="btn-secondary" onClick={onQuitToTitle}>
                <span>ABORT TO TITLE SCREEN</span>
                <span className="btn-tag">END SHIFT</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
