import { useState } from 'react';
import type { AudioEngine } from '../game/audio';
import { LORE } from '../game/lore';
import { DEFAULT_SAVE, type SaveData } from '../game/storage';

type Modal = 'files' | 'help' | 'settings' | null;

export function MainMenu({
  save,
  onStart,
  onCommitSave,
  audio,
}: {
  save: SaveData;
  onStart: () => void;
  onCommitSave: (updater: (current: SaveData) => SaveData) => void;
  audio: AudioEngine | null;
}) {
  const [modal, setModal] = useState<Modal>(null);
  const [selectedLore, setSelectedLore] = useState('shift-notes');
  const entry = LORE.find((l) => l.id === selectedLore) ?? LORE[0];

  return (
    <div className="menu">
      <div className="menu-shade" />
      <div className="menu-content">
        <div className="brand">
          <svg className="brand-mark" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M32 66 L38 36 L62 36 L68 66 Z" fill="none" stroke="currentColor" strokeWidth="3" />
            <path d="M30 36 H70 M34 28 H66 M42 28 V20 H58 V28" fill="none" stroke="currentColor" strokeWidth="3" />
            <circle cx="50" cy="50" r="8" fill="currentColor" />
            <path d="M50 20 V8 M50 92 V80 M14 50 H4 M96 50 H86" stroke="currentColor" strokeWidth="2" />
          </svg>
          <div className="brand-kicker">GANNET ROCK, 2004</div>
          <h1>THE DROWNED LANTERN</h1>
          <div className="brand-sub">A NIGHT WATCH STORY</div>
        </div>

        <div className="menu-buttons">
          <button className="primary-button" onClick={onStart}>
            {save.bestHour > 0 ? 'RETURN TO THE NIGHT' : 'BEGIN THE NIGHT'}
          </button>
          <button className="secondary-button" onClick={() => setModal('help')}>
            HOW TO SURVIVE
          </button>
          <button className="secondary-button" onClick={() => setModal('files')}>
            CASE FILES {save.hasWon && <span className="won-badge">SHIFT SURVIVED</span>}
          </button>
          <button className="secondary-button" onClick={() => setModal('settings')}>
            SETTINGS
          </button>
        </div>

        <p className="menu-warning">
          Headphones recommended. Contains sudden loud sounds, flashing images, and sustained dread.
        </p>
        <p className="menu-footer">
          An original fan-made horror game. Not affiliated with Five Nights at Freddy’s.
        </p>
      </div>

      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(null)} aria-label="Close">
              ×
            </button>
            {modal === 'help' && (
              <>
                <h2>How to Survive</h2>
                <p className="modal-lead">One night. Six hours. Three machines that do not sleep.</p>
                <div className="help-grid">
                  <div>
                    <h3>Old Wick — West</h3>
                    <p>
                      Walks from the Chowder Stage toward the left door. His movement is marked by metal
                      footsteps and a distant bell. Check the west light. If he is in the doorway, seal the
                      left door until he retreats.
                    </p>
                  </div>
                  <div>
                    <h3>Mur — Vents</h3>
                    <p>
                      Crawls only while the camera rig is raised. The longer you watch, the closer it gets.
                      Clicking and a whisper mean it is at the right vent: seal the vent until the sound
                      stops.
                    </p>
                  </div>
                  <div>
                    <h3>Bellow — The Hold</h3>
                    <p>
                      His pressure gauge unwinds while you are not watching CAM 08. At zero he leaves The
                      Hold. Heavy boots and a sonar ping mean you must seal the right door.
                    </p>
                  </div>
                  <div>
                    <h3>Power</h3>
                    <p>
                      Every defense draws from one reserve. Doors and the vent seal cost power while
                      engaged; lights cost power while held; cameras cost power while raised. At 0% the
                      building goes dark.
                    </p>
                  </div>
                </div>
                <div className="controls-list">
                  <span>
                    <b>A / D</b> doors
                  </span>
                  <span>
                    <b>F</b> vent seal
                  </span>
                  <span>
                    <b>Q / E</b> hold lights
                  </span>
                  <span>
                    <b>SPACE</b> camera
                  </span>
                  <span>
                    <b>ESC</b> lower camera
                  </span>
                </div>
                <p className="modal-tip">
                  The camera is a tool, not a hiding place. Mur moves while it is up. Bellow moves while
                  you are not looking. Listen before you spend power.
                </p>
              </>
            )}

            {modal === 'files' && (
              <>
                <h2>Case Files</h2>
                <p className="modal-lead">Recovered documents from the Gannet Rock property.</p>
                <div className="files-layout">
                  <div className="files-list">
                    {LORE.map((item) => {
                      const unlocked = save.unlockedLore.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          className={selectedLore === item.id ? 'active' : ''}
                          disabled={!unlocked}
                          onClick={() => setSelectedLore(item.id)}
                        >
                          {unlocked ? item.title : 'ENCRYPTED — KEEP SEARCHING'}
                        </button>
                      );
                    })}
                  </div>
                  <article className="file-body">
                    <div className="file-kicker">{entry.kicker}</div>
                    <h3>{entry.title}</h3>
                    {entry.body.map((paragraph, i) => (
                      <p key={i}>{paragraph}</p>
                    ))}
                  </article>
                </div>
              </>
            )}

            {modal === 'settings' && (
              <>
                <h2>Settings</h2>
                <label className="setting-row">
                  <span>Master volume</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={save.volume}
                    onChange={(e) => {
                      const volume = Number(e.target.value);
                      audio?.setVolume(volume);
                      onCommitSave((prev) => ({ ...prev, volume }));
                    }}
                  />
                  <b>{Math.round(save.volume * 100)}%</b>
                </label>
                <label className="setting-row">
                  <span>Mute all audio</span>
                  <input
                    type="checkbox"
                    checked={save.muted}
                    onChange={(e) => {
                      audio?.setMuted(e.target.checked);
                      onCommitSave((prev) => ({ ...prev, muted: e.target.checked }));
                    }}
                  />
                </label>
                <label className="setting-row">
                  <span>Reduce flashing and static</span>
                  <input
                    type="checkbox"
                    checked={save.reducedFlashing}
                    onChange={(e) =>
                      onCommitSave((prev) => ({ ...prev, reducedFlashing: e.target.checked }))
                    }
                  />
                </label>
                <p className="modal-tip">
                  Reduced flashing removes film grain, screen shake, and most static bursts. Jumpscares
                  remain loud and sudden.
                </p>
                <button
                  className="danger-button"
                  onClick={() => {
                    onCommitSave(() => ({
                      ...DEFAULT_SAVE,
                      unlockedLore: [...DEFAULT_SAVE.unlockedLore],
                    }));
                    setSelectedLore('shift-notes');
                  }}
                >
                  RESET SAVE DATA
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}