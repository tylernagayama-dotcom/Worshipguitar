import { FRETS_ON_NECK, FRETS_SHOWN } from "../fretboard/geometry";
import type { SoundingNote } from "./notes";

const HAND_FRETS = 4;

/**
 * The fret the index finger covers, with one finger per fret. Null when the
 * notes do not say (a rest, or open strings only).
 */
export function handFret(notes: readonly SoundingNote[]): number | null {
  for (const { fret, finger } of notes) if (fret > 0 && finger) return Math.max(1, fret - finger + 1);
  return null;
}

/** During rests and open strings the hand stays put. Before the first note it waits for it. */
export function settleHand(frets: readonly (number | null)[]): number[] {
  let last = frets.find((f) => f !== null) ?? 1;
  return frets.map((f) => (last = f ?? last));
}

export type HandStep = { group: number; hand: number; notes: readonly SoundingNote[] };

/**
 * First fret of the window for each step. The window only moves when the group
 * (phrase) changes. A phrase too wide for five frets has no such position; only
 * then does the window move inside it.
 */
export function fretWindows(steps: readonly HandStep[]): number[] {
  const windows: number[] = [];
  let first = 1;
  let i = 0;
  while (i < steps.length) {
    let low = Infinity;
    let high = -Infinity;
    let end = i;
    for (; end < steps.length && steps[end]!.group === steps[i]!.group; end++) {
      const step = steps[end]!;
      const frets = step.notes.filter((n) => n.fret > 0).map((n) => n.fret);
      const nextLow = Math.min(low, step.hand, ...frets);
      const nextHigh = Math.max(high, step.hand + HAND_FRETS - 1, ...frets);
      if (end > i && nextHigh - nextLow >= FRETS_SHOWN) break;
      low = nextLow;
      high = nextHigh;
    }
    const last = first + FRETS_SHOWN - 1;
    if (high <= FRETS_SHOWN) first = 1;
    else if (low < first || high > last) first = Math.min(low, FRETS_ON_NECK - FRETS_SHOWN + 1);
    for (; i < end; i++) windows.push(first);
  }
  return windows;
}
