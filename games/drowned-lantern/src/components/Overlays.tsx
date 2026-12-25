import { ANIMATRONIC_NAMES, DEATH_LINES } from '../game/lore';
import { formatHour } from '../game/config';
import type { SaveData } from '../game/storage';
import type { GameSnapshot } from '../game/types';

export function IntroOverlay() {
  return (
    <div className="overlay intro">
      <div className="intro-time">12 AM</div>
      <div className="intro-night">Night One</div>
      <div className="intro-place">The Drowned Lantern</div>
      <div className="intro-sub">The tide is going out.</div>
    </div>
  );
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function GameOverOverlay({
  snap,
  onRestart,
  onMenu,
}: {
  snap: GameSnapshot;
  save: SaveData;
  onRestart: () => void;
  onMenu: () => void;
}) {
  const killer = snap.killer ?? 'keeper';
  return (
    <div className="overlay gameover">
      <div className="gameover-static" />
      <div className="gameover-content">
        <div className="gameover-kicker">BRINEHOOK SALVAGE CO. // INCIDENT CLOSED</div>
        <h1>SHIFT TERMINATED</h1>
        <p className="gameover-line">{DEATH_LINES[killer]}</p>
        <p className="gameover-found">Found by {ANIMATRONIC_NAMES[killer]}</p>
        <div className="end-stats">
          <div>
            <span>LAST CLOCK READING</span>
            <b>{formatHour(Math.min(snap.hour, 5))}</b>
          </div>
          <div>
            <span>TIME ON SHIFT</span>
            <b>{formatTime(snap.stats.survivedSeconds)}</b>
          </div>
          <div>
            <span>POWER CONSUMED</span>
            <b>{Math.round(snap.stats.powerUsed)}%</b>
          </div>
        </div>
        <div className="end-buttons">
          <button className="primary-button" onClick={onRestart}>
            WORK ANOTHER SHIFT
          </button>
          <button className="secondary-button" onClick={onMenu}>
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}

export function VictoryOverlay({
  snap,
  onRestart,
  onMenu,
}: {
  snap: GameSnapshot;
  save: SaveData;
  onRestart: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="overlay victory">
      <div className="victory-sun" />
      <div className="victory-content">
        <div className="victory-kicker">THE LANTERN IS STILL TURNING</div>
        <div className="victory-time">6 AM</div>
        <h1>SHIFT COMPLETE</h1>
        <p className="victory-line">
          Dawn comes up over Gannet Rock. The chowder house is quiet, the salvage manifest is intact, and
          somewhere below the office a pressure gauge ticks back to zero. You are clocked out.
        </p>
        <p className="victory-unlock">Case file available in the archive: “Incident Report — Low Tide.”</p>
        <div className="end-stats">
          <div>
            <span>POWER REMAINING</span>
            <b>{Math.ceil(snap.power.level)}%</b>
          </div>
          <div>
            <span>DOOR / VENT ACTIONS</span>
            <b>{snap.stats.doorToggles}</b>
          </div>
          <div>
            <span>CAMERA CHECKS</span>
            <b>{snap.stats.cameraToggles}</b>
          </div>
        </div>
        <div className="end-buttons">
          <button className="primary-button" onClick={onRestart}>
            REPLAY THE NIGHT
          </button>
          <button className="secondary-button" onClick={onMenu}>
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}