interface Props {
  onResume: () => void;
  onQuit: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export function PauseMenu({ onResume, onQuit, muted, onToggleMute }: Props) {
  return (
    <div className="overlay pause">
      <div className="pause-panel">
        <div className="pause-kicker">SHIFT PAUSED</div>
        <h3>The alley waits.</h3>
        <div className="pause-controls">
          <div><kbd>SPACE</kbd><span>Toggle cameras</span></div>
          <div><kbd>A</kbd><kbd>D</kbd><span>West / East door</span></div>
          <div><kbd>Q</kbd><kbd>E</kbd><span>West / East light</span></div>
          <div><kbd>W</kbd><span>Ceiling hatch</span></div>
          <div><kbd>S</kbd><span>Wind the jukebox</span></div>
          <div><kbd>1</kbd>–<kbd>9</kbd><span>Select camera</span></div>
          <div><kbd>←</kbd><kbd>→</kbd><span>Look around</span></div>
          <div><kbd>ESC</kbd><span>Pause</span></div>
        </div>
        <div className="pause-actions">
          <button className="btn btn-primary" onClick={onResume}>RESUME</button>
          <button className="btn btn-ghost" onClick={onToggleMute}>{muted ? "UNMUTE" : "MUTE"}</button>
          <button className="btn btn-ghost" onClick={onQuit}>ABANDON SHIFT</button>
        </div>
        <p className="pause-note">
          Everything on screen can also be clicked. The office pans if you move the mouse toward an edge.
        </p>
      </div>
    </div>
  );
}
