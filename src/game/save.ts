const KEY = 'lights-out-at-tallows';

export interface Save {
  wins: number;
  bestHour: number;
  bestCandles: number;
  settings: { volume: number; sensitivity: number; calm: boolean; captions: boolean };
}

const fresh = (): Save => ({
  wins: 0,
  bestHour: 0,
  bestCandles: 0,
  settings: {
    volume: 0.85,
    sensitivity: 1,
    calm: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    captions: true,
  },
});

const num = (v: unknown, min: number, max: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : or);
const bool = (v: unknown, or: boolean) => (typeof v === 'boolean' ? v : or);

/** Reads progress, tolerating missing, blocked or mangled storage. */
export function loadSave(): Save {
  const d = fresh();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save> | null;
    const s = (raw?.settings ?? {}) as Partial<Save['settings']>;
    return {
      wins: num(raw?.wins, 0, 1e6, 0),
      bestHour: num(raw?.bestHour, 0, 6, 0),
      bestCandles: num(raw?.bestCandles, 0, 5, 0),
      settings: {
        volume: num(s.volume, 0, 1, d.settings.volume),
        sensitivity: num(s.sensitivity, 0.4, 1.8, d.settings.sensitivity),
        calm: bool(s.calm, d.settings.calm),
        captions: bool(s.captions, d.settings.captions),
      },
    };
  } catch {
    return d;
  }
}

export function store(s: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Private browsing: progress lasts for this visit only.
  }
}
