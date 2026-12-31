import type { model } from "@coderline/alphatab";
import { fromAlphaTab, type GuitarString } from "./strings";

export type Finger = 0 | 1 | 2 | 3 | 4;

export type SoundingNote = {
  id: number;
  string: GuitarString;
  fret: number;
  midi: number;
  name: string;
  /** Degree of the major scale in this key, e.g. "7" or "♭3". */
  nashville: string;
  finger: Finger | null;
  /** Held over from the note before, so it is not picked again. */
  tied: boolean;
};

const SHARP = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const FLAT = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const DEGREES = ["1", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7"];
/** Major keys by key signature, from seven flats to seven sharps. */
const MAJOR = ["C♭", "G♭", "D♭", "A♭", "E♭", "B♭", "F", "C", "G", "D", "A", "E", "B", "F♯", "C♯"];
const FINGERS = ["Thumb", "Index", "Middle", "Ring", "Pinky"] as const;

/** Key signature as alphaTab stores it: negative counts flats, positive counts sharps. */
function spell(midi: number, keySignature: number): string {
  return (keySignature < 0 ? FLAT : SHARP)[midi % 12]!;
}

/** Name of the major key with this key signature. */
export function keyName(keySignature: number): string {
  return MAJOR[keySignature + 7]!;
}

/** Each sharp in the key signature moves the home note up a fifth (7 semitones). */
function nashville(midi: number, keySignature: number): string {
  const home = (((keySignature * 7) % 12) + 12) % 12;
  return DEGREES[(midi - home + 12) % 12]!;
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
        nashville: nashville(midi, beat.voice.bar.keySignature),
        finger: finger >= 0 && finger <= 4 ? (finger as Finger) : null,
        tied: note.isTieDestination,
      };
    }),
  );
}
