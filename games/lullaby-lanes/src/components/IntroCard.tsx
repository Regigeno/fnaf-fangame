import { useEffect, useRef, useState } from "react";

interface Props {
  onDone: () => void;
}

const LINES = [
  "1140 GUTTER ROAD.",
  "THE SIGN OUT FRONT STILL SAYS OPEN.",
  "IT HAS SAID OPEN SINCE 1979.",
];

export function IntroCard({ onDone }: Props) {
  // Start at 1 so the first line is already fading in on the first frame.
  const [step, setStep] = useState(1);
  // Held in a ref so a re-render with a new callback identity can't restart the timer.
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (step > LINES.length) {
      const t = window.setTimeout(() => doneRef.current(), 1100);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setStep((s) => s + 1), 1700);
    return () => window.clearTimeout(t);
  }, [step]);

  return (
    <div className="intro-card" onClick={() => doneRef.current()}>
      <div className="intro-lines">
        {LINES.map((l, i) => (
          <p key={i} className={i < step ? "in" : ""}>
            {l}
          </p>
        ))}
      </div>
      <div className="intro-skip">click to skip</div>
    </div>
  );
}
