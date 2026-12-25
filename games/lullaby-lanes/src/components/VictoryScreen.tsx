import { useEffect, useState } from "react";

interface Props {
  onAgain: () => void;
  onTitle: () => void;
  onOpenLore: () => void;
  unlocked: string[];
}

export function VictoryScreen({ onAgain, onTitle, onOpenLore, unlocked }: Props) {
  const [reveal, setReveal] = useState(0);

  useEffect(() => {
    const t = window.setTimeout(() => setReveal(1), 400);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className={`overlay victory ${reveal ? "in" : ""}`}>
      <div className="victory-dawn" aria-hidden />
      <div className="victory-inner">
        <div className="victory-time">6:00 AM</div>
        <h2 className="victory-title">THE DOORS UNLOCK</h2>
        <p className="victory-body">
          The fluorescent over the desk buzzes once and settles. Somewhere behind you the jukebox
          winds itself down and stops mid-note, the way it always does. Outside, the parking lot is
          grey and empty and the sun is doing its best.
        </p>
        <p className="victory-body small">
          You made it. One night. The alley will be here tomorrow, and so will they. But the doors
          are open now, and nothing in the building follows you past the mat.
        </p>

        <div className="victory-stats">
          <div>
            <span className="v">6/6</span>
            <span className="k">HOURS SURVIVED</span>
          </div>
          <div>
            <span className="v">{unlocked.length}/5</span>
            <span className="k">FILES RECOVERED</span>
          </div>
        </div>

        <div className="victory-actions">
          <button className="btn btn-primary" onClick={onAgain}>
            WORK ANOTHER NIGHT
          </button>
          <button className="btn btn-ghost" onClick={onOpenLore}>
            READ THE FILES
          </button>
          <button className="btn btn-ghost" onClick={onTitle}>
            LEAVE
          </button>
        </div>

        <div className="victory-credit">
          LULLABY LANES · a night shift in three acts · everything you heard was made in the browser
        </div>
      </div>
    </div>
  );
}
