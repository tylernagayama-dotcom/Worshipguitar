import type { model } from "@coderline/alphatab";
import { fromAlphaTab, type GuitarString } from "./strings";

export type Finger = 0 | 1 | 2 | 3 | 4;

export type SoundingNote = {
  id: number;
  string: GuitarString;
  fret: number;
  midi: number;
  name: string;
  finger: Finger | null;
};

const SHARP = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const FLAT = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const FINGERS = ["Thumb", "Index", "Middle", "Ring", "Pinky"] as const;

/** Key signature as alphaTab stores it: negative counts flats, positive counts sharps. */
function spell(midi: number, keySignature: number): string {
  return (keySignature < 0 ? FLAT : SHARP)[midi % 12]!;
}

export function fingerName(finger: Finger): string {
  return FINGERS[finger];
}

/** Turns the beats alphaTab says are sounding into what the page draws. */
export function readNotes(beats: readonly model.Beat[]): SoundingNote[] {
  return beats.flatMap((beat) =>
    beat.notes.map((note) => {
      const string = fromAlphaTab(note.string);
      const midi = string.openMidi + note.fret;
      const finger = note.leftHandFinger as number;
      return {
        id: note.id,
        string,
        fret: note.fret,
        midi,
        name: spell(midi, beat.voice.bar.keySignature),
        finger: finger >= 0 && finger <= 4 ? (finger as Finger) : null,
      };
    }),
  );
}
