import type { GameSnapshot } from "../game/types";

interface Props {
  snap: GameSnapshot;
  onDoor: (side: "left" | "right") => void;
  onLight: (side: "left" | "right") => void;
  onHatch: () => void;
  onCrank: (on: boolean) => void;
  onCameras: () => void;
}

/**
 * On-screen controls for touch devices. The office already supports tapping the
 * physical buttons, but on a phone they're small — these give large targets.
 */
export function TouchControls({ snap, onDoor, onLight, onHatch, onCrank, onCameras }: Props) {
  if (snap.powerOut) return null;

  return (
    <div className="touch-controls">
      <div className="touch-cluster left">
        <button
          className={`touch-btn ${snap.leftDoor ? "on danger" : ""}`}
          onPointerDown={() => onDoor("left")}
        >
          DOOR
        </button>
        <button
          className={`touch-btn ${snap.leftLight ? "on warn" : ""}`}
          onPointerDown={() => onLight("left")}
        >
          LIGHT
        </button>
      </div>

      <div className="touch-cluster center">
        <button
          className={`touch-btn ${snap.hatch ? "on danger" : ""}`}
          onPointerDown={onHatch}
        >
          HATCH
        </button>
        <button
          className={`touch-btn ${snap.cranking ? "on ok" : ""}`}
          onPointerDown={() => onCrank(true)}
          onPointerUp={() => onCrank(false)}
          onPointerLeave={() => onCrank(false)}
        >
          WIND
        </button>
        <button className="touch-btn cam" onPointerDown={onCameras}>
          CAMS
        </button>
      </div>

      <div className="touch-cluster right">
        <button
          className={`touch-btn ${snap.rightDoor ? "on danger" : ""}`}
          onPointerDown={() => onDoor("right")}
        >
          DOOR
        </button>
        <button
          className={`touch-btn ${snap.rightLight ? "on warn" : ""}`}
          onPointerDown={() => onLight("right")}
        >
          LIGHT
        </button>
      </div>
    </div>
  );
}
