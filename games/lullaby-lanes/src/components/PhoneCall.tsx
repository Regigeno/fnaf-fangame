import { useEffect, useMemo, useRef, useState } from "react";

interface Props {
  onBegin: () => void;
}

const LINES: { who: "voss" | "you"; text: string; hold: number }[] = [
  {
    who: "voss",
    text: "…hey. Hey, you picked up. Okay. Good. That's — that's good.",
    hold: 4200,
  },
  {
    who: "voss",
    text: "So you're the new night man. I'm Nadia. I had your shift until, uh. Until tonight.",
    hold: 4600,
  },
  {
    who: "voss",
    text: "Look, I'm not gonna do the whole spiel. Management says there's no spiel. But there is a spiel.",
    hold: 4800,
  },
  {
    who: "voss",
    text: "You've got two doors, west and east. Two lights. And a hatch in the ceiling you should not ask about.",
    hold: 5200,
  },
  {
    who: "voss",
    text: "The jukebox on your desk winds up. When it's playing, she stays put. When it stops — she doesn't.",
    hold: 5400,
  },
  {
    who: "voss",
    text: "So keep it wound. That's the whole job. That's the whole night. Keep the music going.",
    hold: 4800,
  },
  {
    who: "voss",
    text: "Mister Spare comes down the west hall. He's slow. He's polite. He'll stand at your door until you shut it.",
    hold: 5400,
  },
  {
    who: "voss",
    text: "And there's the other one. The one in the pinsetters. I never named it. Naming it felt like — like an invitation.",
    hold: 5400,
  },
  {
    who: "voss",
    text: "Power's on a meter. Doors, lights, cameras, all of it. You run out, you sit in the dark, and you wait.",
    hold: 5200,
  },
  {
    who: "voss",
    text: "…I ran out last night. At 5 AM. I was one hour from the door.",
    hold: 4600,
  },
  {
    who: "voss",
    text: "Don't be me. Okay? Six AM. That's all you have to do. Six AM and the doors unlock and you go home.",
    hold: 5200,
  },
  {
    who: "voss",
    text: "…If the jukebox stops and you hear it winding down from somewhere else — that isn't me.",
    hold: 4600,
  },
  {
    who: "voss",
    text: "Clock's running. Good luck.",
    hold: 3600,
  },
];

export function PhoneCall({ onBegin }: Props) {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const startedAt = useRef(performance.now());

  const total = useMemo(() => LINES.reduce((a, l) => a + l.hold, 0), []);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = performance.now() - startedAt.current;
      let acc = 0;
      let idx = 0;
      for (let i = 0; i < LINES.length; i++) {
        if (el < acc + LINES[i].hold) {
          idx = i;
          break;
        }
        acc += LINES[i].hold;
        idx = i;
      }
      setIndex(idx);
      setProgress(Math.min(1, el / total));
      if (el >= total && !done) setDone(true);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [total, done]);

  const current = LINES[index];

  return (
    <div className="phone-screen">
      <div className="phone-panel">
        <div className="phone-head">
          <div className="phone-led" />
          <div>
            <div className="phone-label">INCOMING CALL</div>
            <div className="phone-name">N. VOSS — NIGHT DESK</div>
          </div>
          <button className="phone-skip" onClick={() => setSkipped((s) => !s)}>
            {skipped ? "SHOW TRANSCRIPT" : "HIDE TRANSCRIPT"}
          </button>
        </div>

        {!skipped && (
          <>
            <div className="phone-wave" aria-hidden>
              {Array.from({ length: 34 }).map((_, i) => (
                <span
                  key={i}
                  style={{
                    height: `${8 + Math.abs(Math.sin((i + progress * 60) * 0.6)) * 34}px`,
                    opacity: 0.3 + Math.abs(Math.sin((i + progress * 40) * 0.4)) * 0.7,
                  }}
                />
              ))}
            </div>
            <p className={`phone-line ${current.who === "you" ? "you" : ""}`} key={index}>
              {current.text}
            </p>
          </>
        )}

        {skipped && (
          <div className="phone-transcript">
            {LINES.map((l, i) => (
              <p key={i} className={i === index ? "active" : ""}>
                {l.text}
              </p>
            ))}
          </div>
        )}

        <div className="phone-bar">
          <div className="phone-bar-fill" style={{ width: `${progress * 100}%` }} />
        </div>

        <button className="btn btn-primary phone-go" onClick={onBegin}>
          {done ? "BEGIN SHIFT" : "SKIP TO SHIFT"}
        </button>
      </div>

      <div className="phone-tip">
        You can read the transcript any time from the pause menu. The call does not stop the night.
      </div>
    </div>
  );
}
