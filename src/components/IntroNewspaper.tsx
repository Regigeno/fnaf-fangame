import React, { useEffect } from 'react';
import { DifficultyMode } from '../game/types';

interface IntroNewspaperProps {
  difficulty: DifficultyMode;
  onContinue: () => void;
  onBack: () => void;
}

export const IntroNewspaper: React.FC<IntroNewspaperProps> = ({
  difficulty,
  onContinue,
  onBack,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        onContinue();
      } else if (e.code === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onContinue, onBack]);

  return (
    <div className="screen-root">
      <div className="crt-overlay" />
      <div className="newspaper-screen">
        <div className="newspaper-page">
          <div className="newspaper-masthead">
            <h1>THE ALDERBROOK CHRONICLE</h1>
            <div className="newspaper-date">
              SUNDAY, NOVEMBER 14, 1993 — CLASSIFIEDS &amp; MUNICIPAL NOTICES — 25¢
            </div>
          </div>

          <div className="newspaper-ad">
            <h2>
              {difficulty === 'eclipse'
                ? 'URGENT — ECLIPSE WATCHMAN WANTED'
                : 'HELP WANTED — ONE NIGHT ONLY'}
            </h2>
            <p>
              <strong>ALDERBROOK PLANETARIUM &amp; CLOCKWORK MENAGERIE</strong> (condemned 1989)
              requires one able-bodied overnight security watchman from{' '}
              <strong>12:00 AM to 6:00 AM</strong> prior to scheduled dawn demolition.
            </p>
            <p>
              Duties include monitoring CCTV feeds across eight gallery sectors, maintaining the
              backup diesel-battery generator, and keeping the Clockwork Shaft Orrery Chime wound
              to prevent mechanical lockup of vintage exhibits.
            </p>
            <p>
              <strong>COMPENSATION:</strong> $118.50 paid upon 6:00 AM relief. Bring a thermos.
              Cassette briefing left on control desk by outgoing watchman H. Marlowe.
            </p>
            <div className="newspaper-fineprint">
              NOTICE: Alderbrook Underwriters &amp; Vance Estate assume no liability for power loss,
              auditory hallucinations, unscheduled locomotion of brass-frame exhibits, or encounters
              with Prototype Unit-00. Do not leave the control booth before 6:00 AM.
            </div>
          </div>
        </div>

        <div className="newspaper-actions">
          <button type="button" className="btn-secondary" onClick={onBack}>
            ← BACK
          </button>
          <button type="button" className="btn-primary" onClick={onContinue}>
            CLOCK IN — 12:00 AM [ENTER] →
          </button>
        </div>
      </div>
    </div>
  );
};
