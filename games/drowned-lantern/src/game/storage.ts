export interface SaveData {
  volume: number;
  muted: boolean;
  reducedFlashing: boolean;
  hasWon: boolean;
  bestHour: number;
  secretCam: boolean;
  unlockedLore: string[];
  posterVariant: number;
}

const KEY = 'drowned-lantern-save-v1';

export const DEFAULT_SAVE: SaveData = {
  volume: 0.8,
  muted: false,
  reducedFlashing: false,
  hasWon: false,
  bestHour: 0,
  secretCam: false,
  unlockedLore: ['shift-notes'],
  posterVariant: 0,
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SAVE, unlockedLore: [...DEFAULT_SAVE.unlockedLore] };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      unlockedLore: Array.isArray(parsed.unlockedLore)
        ? [...new Set(['shift-notes', ...parsed.unlockedLore])]
        : [...DEFAULT_SAVE.unlockedLore],
    };
  } catch {
    return { ...DEFAULT_SAVE, unlockedLore: [...DEFAULT_SAVE.unlockedLore] };
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage can be unavailable in private browsing; the night still works.
  }
}

export function unlockLore(data: SaveData, id: string): SaveData {
  if (data.unlockedLore.includes(id)) return data;
  return { ...data, unlockedLore: [...data.unlockedLore, id] };
}