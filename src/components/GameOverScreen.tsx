import type { GameSnapshot } from "../game/types";
import { HOUR_LABELS } from "../game/config";

interface Props {
  snap: GameSnapshot;
  onRetry: () => void;
  onTitle: () => void;
  deaths: number;
}

const FLAVOR: Record<string, { title: string; body: string; tag: string }> = {
  spare: {
    tag: "MISTER SPARE",
    title: "HE WAS POLITE ABOUT IT",
    body: "You opened the west door. He had been standing there for a while, waiting to be let in. He does not knock.",
  },
  dolly: {
    tag: "DOLLY DROP",
    title: "THE LULLABY STOPPED",
    body: "You let the music wind down. She came down the east hall singing the part you missed.",
  },
  gutter: {
    tag: "THE GUTTER",
    title: "THE HATCH WAS OPEN",
    body: "Something came down through the ceiling. It brought a pin with it. It only needed the one.",
  },
  powerout: {
    tag: "POWER",
    title: "YOU RAN OUT THE CLOCK",
    body: "The meter hit zero. The doors failed open. You sat in the dark for fifteen seconds and then you were not alone.",
  },
};

export function GameOverScreen({ snap, onRetry, onTitle, deaths }: Props) {
  const who = snap.jumpscare?.who ?? "spare";
  const f = FLAVOR[who] ?? FLAVOR.spare;
  const hour = Math.min(snap.hour, 6);
  const hourLabel = HOUR_LABELS[hour];

  return (
    <div className="overlay gameover">
      <div className="go-static" aria-hidden />
      <div className="go-inner">
        <div className="go-tag">{f.tag}</div>
        <h2 className="go-title">{f.title}</h2>
        <p className="go-body">{f.body}</p>

        <div className="go-stats">
          <div>
            <span className="k">REACHED</span>
            <span className="v">{hourLabel}</span>
          </div>
          <div>
            <span className="k">POWER LEFT</span>
            <span className="v">{Math.ceil(snap.power)}%</span>
          </div>
          <div>
            <span className="k">SHIFTS LOST</span>
            <span className="v">{deaths}</span>
          </div>
        </div>

        <div className="go-actions">
          <button className="btn btn-primary" onClick={onRetry}>
            CLOCK BACK IN
          </button>
          <button className="btn btn-ghost" onClick={onTitle}>
            LEAVE THE ALLEY
          </button>
        </div>

        <div className="go-hint">
          Every death teaches you the rhythm. Spare is slow. Dolly is loud. The Gutter is patient.
        </div>
      </div>
    </div>
  );
}
