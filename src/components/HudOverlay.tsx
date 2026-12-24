import type { GameSnapshot } from "../game/types";
import { HOUR_LABELS } from "../game/config";

interface Props {
  snap: GameSnapshot;
  hourLabel: string;
  onCameras: () => void;
  onPause: () => void;
  onLore: () => void;
  newNote: string | null;
  muted: boolean;
  onToggleMute: () => void;
}

export function HudOverlay({ snap, hourLabel, onCameras, onPause, onLore, newNote, muted, onToggleMute }: Props) {
  const hourIndex = Math.min(snap.hour, 6);
  const nightProgress = Math.min(1, snap.time / 360);

  return (
    <div className="hud">
      {/* Top left: hour + night progress */}
      <div className="hud-hour">
        <div className="hud-hour-num">{HOUR_LABELS[hourIndex].split(" ")[0]}</div>
        <div className="hud-hour-am">{hourIndex >= 6 ? "AM" : "AM"}</div>
        <div className="hud-night-bar">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className={i <= hourIndex ? "on" : ""} />
          ))}
        </div>
        <div className="hud-night-label">NIGHT 1</div>
      </div>

      {/* Top right: controls */}
      <div className="hud-actions">
        <button className="hud-btn" onClick={onLore} title="Files (L)">
          FILES
        </button>
        <button className="hud-btn" onClick={onToggleMute} title="Mute (M)">
          {muted ? "🔇" : "🔊"}
        </button>
        <button className="hud-btn" onClick={onPause} title="Pause (Esc)">
          ❚❚
        </button>
      </div>

      {/* Toasts / narrative beats */}
      <div className="hud-toasts">
        {snap.toasts.map((t, i) => (
          <div
            key={`${t.text}-${i}`}
            className="hud-toast"
            style={{ opacity: Math.min(1, (t.life - t.t) * 1.4) }}
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* Threat meter — subtle, diegetic-ish */}
      {snap.heartbeat > 0.1 && (
        <div className="hud-threat" style={{ opacity: Math.min(0.9, snap.heartbeat * 1.4) }}>
          <div className="hud-threat-fill" style={{ width: `${Math.min(100, snap.heartbeat * 100)}%` }} />
        </div>
      )}

      {/* Silence warning */}
      {snap.silenceTimer > 0 && (
        <div className="hud-silence">
          <div className="hud-silence-title">THE LULLABY HAS STOPPED</div>
          <div className="hud-silence-sub">wind the jukebox — S or click the crank</div>
        </div>
      )}

      {/* New file notification */}
      {newNote && (
        <button className="hud-note" onClick={onLore}>
          <span className="hud-note-dot" />
          NEW FILE RECOVERED — click to read
        </button>
      )}

      {/* Camera hint when off */}
      {!snap.camUp && !snap.powerOut && (
        <div className="hud-hint">
          <kbd>SPACE</kbd> cameras · <kbd>A</kbd>/<kbd>D</kbd> doors · <kbd>Q</kbd>/<kbd>E</kbd> lights ·{" "}
          <kbd>W</kbd> hatch · <kbd>S</kbd> wind
        </div>
      )}

      {snap.powerOut && (
        <div className="hud-powerout">
          <div className="hud-powerout-title">POWER OUT</div>
          <div className="hud-powerout-sub">sit very still</div>
        </div>
      )}

      <div className="hud-progress" style={{ width: `${nightProgress * 100}%` }} />
    </div>
  );
}
