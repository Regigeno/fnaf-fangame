import { useEffect, useState } from "react";

interface Props {
  onStart: () => void;
  deaths: number;
  bestHour: number;
  noteCount: number;
  onOpenLore: () => void;
  onToggleMute: () => void;
  muted: boolean;
}

export function TitleScreen({ onStart, deaths, bestHour, noteCount, onOpenLore, onToggleMute, muted }: Props) {
  const [flick, setFlick] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setFlick(true);
      window.setTimeout(() => setFlick(false), 90 + Math.random() * 130);
    }, 3400 + Math.random() * 2600);
    const t = window.setTimeout(() => setReady(true), 700);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(t);
    };
  }, []);

  const hourLabel = bestHour > 0 ? `${Math.min(bestHour, 6)} AM` : "—";

  return (
    <div className="title-screen">
      <div className={`title-neon ${flick ? "flicker" : ""}`}>
        <div className="title-kicker">EST. 1974 · 1140 GUTTER ROAD</div>
        <h1 className="title-main">
          LULLABY
          <span>LANES</span>
        </h1>
        <div className="title-sub">NIGHT SHIFT · 12 AM — 6 AM</div>
      </div>

      <div className="title-pins" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} style={{ animationDelay: `${i * 0.35}s` }} />
        ))}
      </div>

      <div className="title-actions">
        <button className={`btn btn-primary ${ready ? "ready" : ""}`} onClick={onStart} disabled={!ready}>
          {ready ? "CLOCK IN" : "…"}
        </button>
        <div className="title-row">
          <button className="btn btn-ghost" onClick={onOpenLore}>
            FILES {noteCount > 0 && <span className="badge">{noteCount}</span>}
          </button>
          <button className="btn btn-ghost" onClick={onToggleMute} aria-pressed={muted}>
            {muted ? "SOUND OFF" : "SOUND ON"}
          </button>
        </div>
      </div>

      <div className="title-footer">
        <div className="title-stat">
          <span className="k">SHIFTS LOST</span>
          <span className="v">{deaths}</span>
        </div>
        <div className="title-stat">
          <span className="k">FURTHEST HOUR</span>
          <span className="v">{hourLabel}</span>
        </div>
        <div className="title-stat">
          <span className="k">FILES RECOVERED</span>
          <span className="v">{noteCount}/5</span>
        </div>
      </div>

      <div className="title-hint">
        Headphones recommended. The alley is louder than it looks.
      </div>

      <div className="title-grain" aria-hidden />
      <div className="title-scanlines" aria-hidden />
    </div>
  );
}
