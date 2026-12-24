import { CAMERAS } from '../game/config';
import type { Game } from '../game/Game';
import type { GameSnapshot } from '../game/types';

const LINKS: [string, string][] = [
  ['cam02', 'cam03'],
  ['cam03', 'cam04'],
  ['cam03', 'cam07'],
  ['cam04', 'cam05'],
  ['cam04', 'cam06'],
  ['cam04', 'cam09'],
  ['cam05', 'cam08'],
  ['cam07', 'cam09'],
  ['cam07', 'cam01'],
];

function nodePosition(id: string): { left: string; top: string } {
  const cam = CAMERAS.find((c) => c.id === id);
  if (!cam) return { left: '50%', top: '50%' };
  return {
    left: `${6 + cam.mapX * 88}%`,
    top: `${8 + cam.mapY * 80}%`,
  };
}

export function CameraMap({ snap, game, onSecret }: { snap: GameSnapshot; game: Game; onSecret: () => void }) {
  const visible = CAMERAS.filter((cam) => !cam.secret || snap.unlockedSecretCam);
  const secretPos = nodePosition('cam00');

  return (
    <div className="camera-map">
      <div className="map-title">GANNET ROCK // SERVICE MAP</div>
      <div className="map-body">
        <svg className="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none">
          {LINKS.map(([a, b]) => {
            const ca = CAMERAS.find((c) => c.id === a)!;
            const cb = CAMERAS.find((c) => c.id === b)!;
            return (
              <line
                key={`${a}-${b}`}
                x1={6 + ca.mapX * 88}
                y1={8 + ca.mapY * 80}
                x2={6 + cb.mapX * 88}
                y2={8 + cb.mapY * 80}
              />
            );
          })}
        </svg>
        {visible.map((cam) => {
          const pos = nodePosition(cam.id);
          const active = snap.controls.currentCam === cam.id;
          return (
            <button
              key={cam.id}
              className={`map-node ${active ? 'active' : ''} ${cam.audioOnly ? 'audio' : ''}`}
              style={{ left: pos.left, top: pos.top }}
              onClick={() => game.selectCamera(cam.id)}
            >
              <span>{cam.label}</span>
              <small>{cam.name}</small>
            </button>
          );
        })}
        {!snap.unlockedSecretCam && snap.hour >= 3 && (
          <button className="map-node secret" style={{ left: secretPos.left, top: secretPos.top }} onClick={onSecret}>
            <span>?</span>
            <small>NO CARRIER</small>
          </button>
        )}
        <div className="map-office">YOU / OFFICE</div>
      </div>
    </div>
  );
}