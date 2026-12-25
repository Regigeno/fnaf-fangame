import { formatHour } from '../game/config';
import type { Game } from '../game/Game';
import type { GameSnapshot } from '../game/types';
import { CameraMap } from './CameraMap';

interface HUDProps {
  snap: GameSnapshot;
  game: Game;
  toast: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onSecret: () => void;
}

export function HUD({ snap, game, toast, muted, onToggleMute, onToggleFullscreen, onSecret }: HUDProps) {
  const usage =
    1 +
    (snap.controls.leftDoor ? 1 : 0) +
    (snap.controls.rightDoor ? 1 : 0) +
    (snap.controls.ventSealed ? 1 : 0) +
    (snap.controls.leftLight ? 1 : 0) +
    (snap.controls.rightLight ? 1 : 0) +
    (snap.controls.cameraUp ? 1 : 0);
  const message = toast ?? snap.message;

  return (
    <div className="hud">
      <div className="hud-top">
        <div className="clock">
          <span className="clock-time">{formatHour(snap.hour)}</span>
          <span className="clock-night">Night 1</span>
        </div>
        <div className="hud-status">
          {snap.power.out && <span className="status-danger">NO RESERVE POWER</span>}
          {snap.bellow.hunting && !snap.power.out && <span className="status-warn">PRESSURE LOSS</span>}
        </div>
        <div className="hud-tools">
          <button className="icon-button" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
            {muted ? 'SOUND OFF' : 'SOUND ON'}
          </button>
          <button className="icon-button" onClick={onToggleFullscreen} aria-label="Toggle fullscreen">
            FULLSCREEN
          </button>
        </div>
      </div>

      {message && <div className="hud-message">{message}</div>}

      {snap.controls.cameraUp ? (
        <>
          <CameraMap snap={snap} game={game} onSecret={onSecret} />
          <div className="camera-bottom">
            <button className="camera-toggle active" onClick={() => game.toggleCamera()}>
              ▼ LOWER CAMERA [SPACE]
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="power-panel">
            <div className="power-line">
              <span>RESERVE</span>
              <span className={snap.power.level < 20 ? 'danger-text' : ''}>
                {Math.ceil(snap.power.level)}%
              </span>
            </div>
            <div className="power-track">
              <div
                className={`power-fill ${snap.power.level < 20 ? 'low' : ''}`}
                style={{ width: `${snap.power.level}%` }}
              />
            </div>
            <div className="usage-line">
              <span>DRAW</span>
              <span className="usage-bars">
                {Array.from({ length: 7 }, (_, i) => (
                  <i key={i} className={i < usage ? 'on' : ''} />
                ))}
              </span>
            </div>
          </div>

          <div className="office-controls">
            <div className="control-cluster left">
              <button
                className={`control-button door ${snap.controls.leftDoor ? 'engaged' : ''}`}
                onClick={() => game.toggleLeftDoor()}
                disabled={snap.power.out}
              >
                <span className="control-key">A</span>
                <span>LEFT DOOR</span>
                <b>{snap.controls.leftDoor ? 'SEALED' : 'OPEN'}</b>
              </button>
              <button
                className={`control-button light ${snap.controls.leftLight ? 'engaged' : ''}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  game.setLeftLight(true);
                }}
                onPointerUp={() => game.setLeftLight(false)}
                onPointerLeave={() => game.setLeftLight(false)}
                onPointerCancel={() => game.setLeftLight(false)}
                disabled={snap.power.out}
              >
                <span className="control-key">HOLD Q</span>
                <span>WEST LIGHT</span>
                <b>{snap.controls.leftLight ? 'LIT' : 'DARK'}</b>
              </button>
            </div>

            <button className="camera-toggle" onClick={() => game.toggleCamera()} disabled={snap.power.out}>
              ▲ RAISE CAMERA [SPACE]
            </button>

            <div className="control-cluster right">
              <button
                className={`control-button door ${snap.controls.rightDoor ? 'engaged' : ''}`}
                onClick={() => game.toggleRightDoor()}
                disabled={snap.power.out}
              >
                <span className="control-key">D</span>
                <span>RIGHT DOOR</span>
                <b>{snap.controls.rightDoor ? 'SEALED' : 'OPEN'}</b>
              </button>
              <button
                className={`control-button light ${snap.controls.rightLight ? 'engaged' : ''}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  game.setRightLight(true);
                }}
                onPointerUp={() => game.setRightLight(false)}
                onPointerLeave={() => game.setRightLight(false)}
                onPointerCancel={() => game.setRightLight(false)}
                disabled={snap.power.out}
              >
                <span className="control-key">HOLD E</span>
                <span>EAST LIGHT</span>
                <b>{snap.controls.rightLight ? 'LIT' : 'DARK'}</b>
              </button>
              <button
                className={`control-button vent ${snap.controls.ventSealed ? 'engaged' : ''}`}
                onClick={() => game.toggleVent()}
                disabled={snap.power.out}
              >
                <span className="control-key">F</span>
                <span>VENT SEAL</span>
                <b>{snap.controls.ventSealed ? 'SEALED' : 'OPEN'}</b>
              </button>
            </div>
          </div>
        </>
      )}
      <div className="hud-hint">
        {snap.controls.cameraUp
          ? 'Mur moves while the camera rig is powered. Bellow calms when CAM 08 is watched.'
          : 'Listen. The building tells you where they are.'}
      </div>
    </div>
  );
}
