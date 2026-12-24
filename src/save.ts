const KEY = "mothglass-parlour-save";

export interface SaveData {
  unlockedNight: number;
  beaten: boolean;
  muted: boolean;
}

const DEFAULT: SaveData = {
  unlockedNight: 1,
  beaten: false,
  muted: false,
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlockedNight: Math.max(1, Math.min(5, parsed.unlockedNight ?? 1)),
      beaten: Boolean(parsed.beaten),
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT };
  }
}

export function writeSave(data: SaveData): void {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function unlockNext(night: number): SaveData {
  const save = loadSave();
  save.unlockedNight = Math.max(save.unlockedNight, Math.min(5, night + 1));
  if (night >= 5) save.beaten = true;
  writeSave(save);
  return save;
}
