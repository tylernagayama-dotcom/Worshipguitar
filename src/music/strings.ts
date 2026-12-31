/**
 * The only place that converts between string numbering schemes.
 *
 * - Row: 0 is the top row of the teacher view (low E), 5 the bottom (high e).
 * - alphaTab's note model: 1 is low E, 6 is high e.
 */
export type GuitarString = {
  row: number;
  /** Short label beside the fretboard. */
  label: string;
  /** Name for sentences, where the two E strings must differ. */
  name: string;
  openMidi: number;
};

export const STRINGS: readonly GuitarString[] = [
  { row: 0, label: "E", name: "low E", openMidi: 40 },
  { row: 1, label: "A", name: "A", openMidi: 45 },
  { row: 2, label: "D", name: "D", openMidi: 50 },
  { row: 3, label: "G", name: "G", openMidi: 55 },
  { row: 4, label: "B", name: "B", openMidi: 59 },
  { row: 5, label: "e", name: "high e", openMidi: 64 },
];

export function fromAlphaTab(alphaTabString: number): GuitarString {
  const string = STRINGS[alphaTabString - 1];
  if (!string) throw new RangeError(`No guitar string ${alphaTabString}`);
  return string;
}

export function toAlphaTab(string: GuitarString): number {
  return string.row + 1;
}
