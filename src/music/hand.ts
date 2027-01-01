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
 * (phrase) changes. It shows the whole hand if that fits; when a slide carries
 * the hand further, it shows every note and lets idle fingers leave the edge. A
 * phrase whose notes span more than five frets has no such position; only then
 * does the window move inside it.
 */
export function fretWindows(steps: readonly HandStep[]): number[] {
  const windows: number[] = [];
  let first = 1;
  let i = 0;
  while (i < steps.length) {
    let notes = { low: Infinity, high: -Infinity };
    const hand = { low: Infinity, high: -Infinity };
    let end = i;
    for (; end < steps.length && steps[end]!.group === steps[i]!.group; end++) {
      const step = steps[end]!;
      // Where a slide ends has to be in view too.
      const frets = step.notes.flatMap((n) => [n.fret, n.slideTo ?? 0]).filter((fret) => fret > 0);
      const wider = { low: Math.min(notes.low, ...frets), high: Math.max(notes.high, ...frets) };
      if (end > i && wider.high - wider.low >= FRETS_SHOWN) break;
      notes = wider;
      hand.low = Math.min(hand.low, step.hand, ...frets);
      hand.high = Math.max(hand.high, step.hand + HAND_FRETS - 1, ...frets);
    }
    const fits = notes.high < 0 || hand.high - hand.low < FRETS_SHOWN;
    const { low, high } = fits ? hand : notes;
    if (high <= FRETS_SHOWN) first = 1;
    else if (low < first || high >= first + FRETS_SHOWN)
      first = Math.min(fits ? low : Math.max(hand.low, high - FRETS_SHOWN + 1), FRETS_ON_NECK - FRETS_SHOWN + 1);
    for (; i < end; i++) windows.push(first);
  }
  return windows;
}
