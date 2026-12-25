import React, { useEffect, useRef } from 'react';
import { DEATH_TIPS, formatClockHour } from '../game/constants';
import { GameState } from '../game/types';

interface GameOverScreenProps {
  finalState: GameState;
  onRetry: () => void;
  onTitle: () => void;
}

const ATTACKER_NAMES: Record<string, string> = {
  orion: 'ORION THE BRASS OWL',
  vesper: 'VESPER THE VELVET MOTH',
  pendulum: 'PENDULUM (CLOCKWORK MARIONETTE)',
  eclipse: 'UNIT-00 "THE ECLIPSE"',
};

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  finalState,
  onRetry,
  onTitle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#070406';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 360; i++) {
        const shade = Math.floor(Math.random() * 140);
        ctx.fillStyle = `rgba(${shade + 40}, ${shade}, ${shade}, ${Math.random() * 0.35})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 10 + Math.random() * 80, 2);
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const attacker = finalState.jumpscare?.attacker ?? 'orion';
  const wasBlackout = finalState.power <= 0;
  const tip = wasBlackout ? DEATH_TIPS.blackout : DEATH_TIPS[attacker] ?? DEATH_TIPS.orion;

  return (
    <div className="screen-root">
      <canvas ref={canvasRef} className="full-canvas" />
      <div className="crt-overlay" />

      <div className="end-overlay">
        <div className="gameover-card">
          <div style={{ fontSize: 11, letterSpacing: '0.24em', color: '#cf7474', marginBottom: 8 }}>
            ALDERBROOK SECURITY FEED // SIGNAL LOST
          </div>
          <h1>GAME OVER</h1>
          <div style={{ fontSize: 13, color: '#f0d8a8', letterSpacing: '0.1em', marginBottom: 14 }}>
            TERMINATED AT {formatClockHour(finalState.hour)} BY {ATTACKER_NAMES[attacker]}
          </div>
          <p style={{ fontSize: 13, color: '#d4dce8', lineHeight: 1.55, margin: '0 0 14px 0' }}>
            {finalState.jumpscare?.reason}
          </p>

          <div
            style={{
              background: 'rgba(26, 16, 18, 0.9)',
              border: '1px solid #592828',
              padding: '12px 14px',
              textAlign: 'left',
              fontSize: 12,
              lineHeight: 1.5,
              color: '#e8c7c7',
              marginBottom: 20,
            }}
          >
            <strong style={{ color: '#ffbe42', display: 'block', marginBottom: 4 }}>
              WATCHMAN SURVIVAL NOTE:
            </strong>
            {tip}
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn-primary" onClick={onRetry}>
              <span>↻ RETRY SHIFT</span>
            </button>
            <button type="button" className="btn-secondary" onClick={onTitle}>
              <span>MAIN MENU</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
