/** The visitor's volume, from 0 to 1. The middle is the guitar's normal loudness, so there is room to go up. */
export const NORMAL_VOLUME = 0.5;

/** How much louder or quieter than normal. Full is four times the level (12 decibels up). */
export const loudness = (volume: number) => (volume / NORMAL_VOLUME) ** 2;

export type Volume = { level: number; muted: boolean };

const KEY = "worship-guitar:volume";

/** Storage may be missing or blocked. Then the volume just starts at normal. */
export function savedVolume(): Volume {
  try {
    const { level, muted } = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Volume>;
    if (typeof level === "number" && level >= 0 && level <= 1) return { level, muted: muted === true };
  } catch {
    // Use the normal volume.
  }
  return { level: NORMAL_VOLUME, muted: false };
}

export function saveVolume(volume: Volume) {
  try {
    localStorage.setItem(KEY, JSON.stringify(volume));
  } catch {
    // It still works for this visit.
  }
}
