export interface SaveData {
  notes: string[];
  deaths: number;
  bestHour: number;
  nightsCleared: number;
  version: number;
}

const KEY = "lullaby-lanes-save-v1";

const DEFAULT: SaveData = {
  notes: [],
  deaths: 0,
  bestHour: 0,
  nightsCleared: 0,
  version: 1,
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, notes: [] };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      deaths: typeof parsed.deaths === "number" ? parsed.deaths : 0,
      bestHour: typeof parsed.bestHour === "number" ? parsed.bestHour : 0,
      nightsCleared: typeof parsed.nightsCleared === "number" ? parsed.nightsCleared : 0,
      version: 1,
    };
  } catch {
    return { ...DEFAULT, notes: [] };
  }
}

export function saveGame(data: SaveData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage disabled — the game still plays, just without persistence */
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
}
