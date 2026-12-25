import React, { useEffect, useState } from 'react';
import { DifficultyMode, GameState } from '../game/types';

interface VictoryScreenProps {
  finalState: GameState;
  onPlayHardMode: (mode: DifficultyMode) => void;
  onTitle: () => void;
}

export const VictoryScreen: React.FC<VictoryScreenProps> = ({
  finalState,
  onPlayHardMode,
  onTitle,
}) => {
  const [clockLabel, setClockLabel] = useState('5:59 AM');
  const [showStub, setShowStub] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setClockLabel('6:00 AM'), 950);
    const t2 = window.setTimeout(() => setShowStub(true), 1700);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  const totalRepels =
    finalState.stats.orionRepels +
    finalState.stats.vesperRepels +
    finalState.stats.pendulumRepels +
    finalState.stats.eclipseBanishes;

  return (
    <div className="screen-root victory-bg">
      <div className="crt-overlay" />
      <div className="end-overlay">
        <div style={{ fontSize: 12, letterSpacing: '0.28em', color: '#e5bc66', marginBottom: 10 }}>
          DAWN OVER ALDERBROOK OBSERVATORY
        </div>
        <h1 className="victory-clock">{clockLabel}</h1>
        <div style={{ marginTop: 10, fontSize: 14, color: '#dbe4f7', letterSpacing: '0.14em' }}>
          {clockLabel === '6:00 AM'
            ? 'SHIFT COMPLETE — YOU SURVIVED THE FINAL NIGHT'
            : 'HOLDING GENERATOR PRESSURE...'}
        </div>

        {showStub && (
          <>
            <div className="paystub-card">
              <div className="paystub-top">
                <div>
                  <div style={{ fontSize: 11, letterSpacing: '0.16em', color: '#5c503c' }}>
                    ALDERBROOK UNDERWRITERS &amp; VANCE ESTATE
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>
                    PAY TO THE ORDER OF: NIGHT WATCHMAN
                  </div>
                  <div style={{ fontSize: 11, color: '#4d4334', marginTop: 3 }}>
                    DATE: NOV 15, 1993 // SHIFT:{' '}
                    {finalState.difficulty === 'eclipse' ? 'ECLIPSE PROTOCOL (HARD)' : 'STANDARD WATCH'}
                  </div>
                </div>
                <div className="paystub-amount">
                  {finalState.difficulty === 'eclipse' ? '$237.00' : '$118.50'}
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-box">
                  POWER REMAINING
                  <strong>{Math.ceil(finalState.power)}%</strong>
                </div>
                <div className="stat-box">
                  EXHIBITS REPELLED
                  <strong>{totalRepels}</strong>
                </div>
                <div className="stat-box">
                  CHIME WOUND
                  <strong>{Math.round(finalState.stats.chimeWindsSeconds)}s</strong>
                </div>
                <div className="stat-box">
                  LORE SECRETS
                  <strong>{finalState.stats.secretsFound.length} / 4</strong>
                </div>
              </div>

              <div style={{ fontSize: 11, color: '#4d4334', marginTop: 12 }}>
                REMARKS: Demolition crews arrived at 06:15. Oddly, Stage 01 pedestals were empty,
                and the Clockwork Service Shaft hatch was locked from the inside.
              </div>
            </div>

            <div style={{ marginTop: 20, display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              {finalState.difficulty === 'standard' && (
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => onPlayHardMode('eclipse')}
                >
                  <span>✦ TRY ECLIPSE SHIFT (HARD MODE)</span>
                </button>
              )}
              <button type="button" className="btn-primary" onClick={onTitle}>
                <span>RETURN TO TITLE</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
