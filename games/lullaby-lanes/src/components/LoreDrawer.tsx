import { LORE_NOTES } from "../game/config";
import { clearSave } from "../lib/save";
import { useEffect, useState } from "react";

interface Props {
  unlocked: string[];
  focus: string | null;
  onClose: () => void;
  inGame: boolean;
}

export function LoreDrawer({ unlocked, focus, onClose, inGame }: Props) {
  const notes = LORE_NOTES;
  const firstUnlocked = notes.find((n) => unlocked.includes(n.id))?.id ?? null;
  const [sel, setSel] = useState<string | null>(focus ?? firstUnlocked ?? notes[0].id);

  useEffect(() => {
    if (focus) setSel(focus);
  }, [focus]);

  const selected = notes.find((n) => n.id === sel) ?? notes[0];
  const isUnlocked = unlocked.includes(selected.id);

  return (
    <div className="overlay lore" onClick={onClose}>
      <div className="lore-panel" onClick={(e) => e.stopPropagation()}>
        <div className="lore-head">
          <div>
            <div className="lore-kicker">RECOVERED MATERIAL</div>
            <h3>THE LULLABY LANES FILES</h3>
          </div>
          <button className="lore-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="lore-body">
          <div className="lore-list">
            {notes.map((n, i) => {
              const open = unlocked.includes(n.id);
              return (
                <button
                  key={n.id}
                  className={`lore-item ${sel === n.id ? "sel" : ""} ${open ? "" : "locked"}`}
                  onClick={() => setSel(n.id)}
                >
                  <span className="lore-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="lore-item-title">{open ? n.title : "████████████"}</span>
                </button>
              );
            })}
          </div>

          <div className="lore-read">
            {isUnlocked ? (
              <>
                <h4>{selected.title}</h4>
                <pre>{selected.body}</pre>
              </>
            ) : (
              <div className="lore-locked">
                <div className="lore-locked-icon">🔒</div>
                <p>This file has not been recovered.</p>
                <p className="lore-hint">{selected.unlock}</p>
              </div>
            )}
          </div>
        </div>

        <div className="lore-foot">
          <span>
            {unlocked.length}/{notes.length} recovered
          </span>
          {!inGame && (
            <button
              className="btn btn-ghost tiny"
              onClick={() => {
                if (confirm("Erase all progress, files, and shift records?")) {
                  clearSave();
                  location.reload();
                }
              }}
            >
              ERASE PROGRESS
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
