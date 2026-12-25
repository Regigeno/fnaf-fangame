import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import { LORE_DOCUMENTS } from '../game/constants';
import { DifficultyMode } from '../game/types';
import { drawEclipse, drawOrion } from '../render/animatronics';

interface TitleScreenProps {
  onStartShift: (difficulty: DifficultyMode) => void;
  completedStandard: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartShift,
  completedStandard,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [modal, setModal] = useState<'none' | 'lore' | 'controls'>('none');
  const [muted, setMuted] = useState(soundEngine.isMuted());
  const [volume, setVolume] = useState(soundEngine.getVolume());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && modal !== 'none') {
        setModal('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let glitchTimer = 0;
    let glitchKind: 'none' | 'eclipse' | 'jaw' = 'none';

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const frame = (ms: number) => {
      const nowSec = ms / 1000;
      const w = canvas.width;
      const h = canvas.height;

      // Dark starry void background
      const bg = ctx.createRadialGradient(w * 0.72, h * 0.5, 40, w * 0.72, h * 0.5, w * 0.65);
      bg.addColorStop(0, '#141a2b');
      bg.addColorStop(0.55, '#090b14');
      bg.addColorStop(1, '#030408');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle background constellation lines
      ctx.strokeStyle = 'rgba(212, 166, 74, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(w * 0.72, h * 0.5, 110 + i * 70, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Rare creepy FNAF title-screen flicker!
      if (glitchTimer > 0) {
        glitchTimer -= 1 / 60;
      } else if (Math.random() < 0.006) {
        glitchTimer = 0.14 + Math.random() * 0.18;
        glitchKind = Math.random() < 0.35 ? 'eclipse' : 'jaw';
      } else {
        glitchKind = 'none';
      }

      const scale = Math.min(w, h) / 360;
      const ox = w * 0.72 + (glitchKind !== 'none' ? (Math.random() - 0.5) * 14 : 0);
      const oy = h * 0.56;

      if (glitchKind === 'eclipse') {
        drawEclipse(ctx, {
          x: ox,
          y: oy,
          scale: scale * 1.15,
          time: nowSec,
          jawOpen: 0.75,
          eyeGlow: 1.5,
          pose: 'close',
        });
      } else {
        drawOrion(ctx, {
          x: ox,
          y: oy,
          scale: scale * 1.15,
          time: nowSec,
          jawOpen: glitchKind === 'jaw' ? 0.65 : 0.04,
          eyeGlow: glitchKind === 'jaw' ? 1.45 : 0.95 + Math.sin(nowSec * 1.8) * 0.15,
          headTilt: glitchKind === 'jaw' ? -0.18 : 0.08,
          pose: 'stage',
        });
      }

      // Static snow grain
      const count = glitchKind !== 'none' ? 160 : 55;
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = `rgba(220, 232, 255, ${Math.random() * (glitchKind !== 'none' ? 0.25 : 0.08)})`;
        ctx.fillRect(
          Math.random() * w,
          Math.random() * h,
          12 + Math.random() * 90,
          1 + Math.random() * 2
        );
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleToggleMute = () => {
    soundEngine.unlock();
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    soundEngine.unlock();
    const v = parseFloat(e.target.value);
    setVolume(v);
    soundEngine.setVolume(v);
    if (v > 0 && muted) {
      setMuted(false);
      soundEngine.setMuted(false);
    }
  };

  return (
    <div className="screen-root">
      <canvas ref={canvasRef} className="full-canvas" />
      <div className="crt-overlay" />

      <div className="title-content">
        <div>
          <div className="title-eyebrow">ALDERBROOK PLANETARIUM & CLOCKWORK MENAGERIE // EST. 1984</div>
          <h1 className="title-heading">NIGHT SHIFT AT ALDERBROOK OBSERVATORY</h1>
          <p className="title-subtitle">
            Condemned November 14, 1989. One final overnight watch before demolition.
            Keep the backup generator alive from 12:00 AM to 6:00 AM—and do not let the
            Stargazer exhibits into the booth.
          </p>

          <div className="title-menu">
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                soundEngine.unlock();
                onStartShift('standard');
              }}
            >
              <span>▶ START NIGHT SHIFT</span>
              <span className="btn-tag">12AM – 6AM</span>
            </button>

            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                soundEngine.unlock();
                onStartShift('eclipse');
              }}
            >
              <span>✦ ECLIPSE SHIFT</span>
              <span className="btn-tag">{completedStandard ? 'UNLOCKED ★' : 'HARD MODE'}</span>
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={() => setModal('controls')}
            >
              <span>SURVIVAL MANUAL & CONTROLS</span>
              <span className="btn-tag">HOW TO PLAY</span>
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={() => setModal('lore')}
            >
              <span>ALDERBROOK CASE ARCHIVES</span>
              <span className="btn-tag">3 FILES</span>
            </button>
          </div>
        </div>

        <div className="title-footer">
          <div>
            HEADPHONES RECOMMENDED — STEREO DIRECTIONAL AUDIO CUES ENABLED
            {completedStandard && '  ★ NIGHT SHIFT SURVIVED'}
          </div>
          <div className="audio-controls">
            <button type="button" className="mini-btn" onClick={handleToggleMute}>
              {muted ? 'AUDIO: MUTED' : 'AUDIO: ON'}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={handleVolumeChange}
              aria-label="Master Volume"
            />
          </div>
        </div>
      </div>

      {modal === 'controls' && (
        <div className="modal-backdrop" onClick={() => setModal('none')}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>NIGHT WATCH SURVIVAL MANUAL</h2>
              <button type="button" className="mini-btn" onClick={() => setModal('none')}>
                CLOSE [ESC]
              </button>
            </div>

            <div className="controls-grid">
              <div className="control-item">
                <span>Pan Security Office</span>
                <span className="kbd">MOUSE / A / D</span>
              </div>
              <div className="control-item">
                <span>Security Monitor (CCTV)</span>
                <span className="kbd">SPACE</span>
              </div>
              <div className="control-item">
                <span>West Blast Door / Light</span>
                <span className="kbd">Q / W</span>
              </div>
              <div className="control-item">
                <span>East Blast Door / Light</span>
                <span className="kbd">P / O</span>
              </div>
              <div className="control-item">
                <span>Seal Overhead Ceiling Vent</span>
                <span className="kbd">E</span>
              </div>
              <div className="control-item">
                <span>Wind Orrery Chime (CAM 08)</span>
                <span className="kbd">HOLD F / CLICK</span>
              </div>
              <div className="control-item">
                <span>Switch Cameras</span>
                <span className="kbd">1 – 8 / MAP</span>
              </div>
              <div className="control-item">
                <span>Pause Shift</span>
                <span className="kbd">ESC</span>
              </div>
            </div>

            <div className="lore-doc">
              <div className="lore-doc-meta">KNOWN EXHIBIT BEHAVIORS</div>
              <p>
                <strong>ORION (Brass Owl):</strong> Stalks the West Wing (CAM 01 → 02 → 04 → 06).
                Listen for heavy brass footsteps on your left. Flash the West Hall Light to spot him
                outside the doorway, then seal the West Blast Door until he retreats.
              </p>
              <p>
                <strong>VESPER (Velvet Moth):</strong> Patrols the East Wing (CAM 01 → 03 → 05 → 07)
                and grows faster when your generator usage is high (3+ bars). Flash the East Light
                and seal the East Blast Door when her porcelain mask appears at the window.
              </p>
              <p>
                <strong>PENDULUM (Clockwork Marionette):</strong> Hangs inside CAM 08 (Clockwork Shaft).
                Hold <strong>WIND CHIME</strong> periodically so the Orrery Chime never hits 0%.
                If you hear metallic scraping overhead, hit <strong>VENT SEAL [E]</strong> immediately!
              </p>
              <p>
                <strong>UNIT-00 (The Eclipse):</strong> Rarely manifests slumped inside your booth
                after lowering the monitor late at night. Never stare at it—flip the{' '}
                <strong>Security Monitor [SPACE]</strong> back up at once to banish it.
              </p>
            </div>
          </div>
        </div>
      )}

      {modal === 'lore' && (
        <div className="modal-backdrop" onClick={() => setModal('none')}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>ALDERBROOK UNDERWRITER ARCHIVES</h2>
              <button type="button" className="mini-btn" onClick={() => setModal('none')}>
                CLOSE
              </button>
            </div>
            {LORE_DOCUMENTS.map((doc) => (
              <div key={doc.id} className="lore-doc">
                <div className="lore-doc-meta">
                  {doc.date} // {doc.classification}
                </div>
                <h3>{doc.title}</h3>
                {doc.body.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
