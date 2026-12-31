import { importer } from "@coderline/alphatab";
import { describe, expect, it } from "vitest";
import { testPattern } from "../songs/testPattern";
import { fingerName, readNotes } from "./notes";
import { fromAlphaTab, STRINGS, toAlphaTab } from "./strings";

const firstNote = (tex: string) => {
  const score = importer.ScoreLoader.loadAlphaTex(tex);
  return score.tracks[0]!.staves[0]!.bars[0]!.voices[0]!.beats[0]!.notes[0]!;
};

describe("string numbering", () => {
  it("puts low E on the top row and high e on the bottom row", () => {
    expect(STRINGS.map((s) => s.label)).toEqual(["E", "A", "D", "G", "B", "e"]);
    expect(fromAlphaTab(1)).toMatchObject({ row: 0, name: "low E" });
    expect(fromAlphaTab(6)).toMatchObject({ row: 5, name: "high e" });
  });

  it("reads alphaTab string 2 as the A string", () => {
    expect(fromAlphaTab(2)).toMatchObject({ row: 1, name: "A" });
  });

  it("converts both ways and rejects impossible strings", () => {
    for (const s of STRINGS) expect(fromAlphaTab(toAlphaTab(s))).toBe(s);
    expect(() => fromAlphaTab(0)).toThrow();
    expect(() => fromAlphaTab(7)).toThrow();
  });

  it("matches what alphaTab itself does with real alphaTex", () => {
    // Text `4.5` = fret 4, A string, which sounds C#3 (MIDI 49).
    const note = firstNote("4.5.4");
    expect(note.string).toBe(2);
    expect(note.realValue).toBe(49);
    expect(fromAlphaTab(note.string).openMidi + note.fret).toBe(49);
  });
});

describe("reading notes from the score", () => {
  const score = importer.ScoreLoader.loadAlphaTex(testPattern);
  const bars = score.tracks[0]!.staves[0]!.bars;
  const beats = bars.flatMap((bar) => bar.voices[0]!.beats);

  it("has four bars and two sections", () => {
    expect(bars).toHaveLength(4);
    expect(score.masterBars.map((b) => b.section?.text)).toEqual(["Low strings", undefined, "High strings", undefined]);
  });

  it("agrees with the pitch alphaTab plays, for every note", () => {
    for (const beat of beats)
      for (const [i, note] of readNotes([beat]).entries()) expect(note.midi).toBe(beat.notes[i]!.realValue);
  });

  it("uses all six strings, and a finger on every fretted note", () => {
    const notes = readNotes(beats);
    expect(new Set(notes.map((n) => n.string.row)).size).toBe(6);
    for (const n of notes) expect(n.finger === null).toBe(n.fret === 0);
  });

  it("names fingers the way guitarists do", () => {
    // Position 2: one finger per fret.
    const byFret: Record<number, string> = { 2: "Index", 3: "Middle", 4: "Ring", 5: "Pinky" };
    for (const n of readNotes(beats)) if (n.finger !== null) expect(fingerName(n.finger)).toBe(byFret[n.fret]);
  });

  it("spells notes for the key", () => {
    expect(readNotes(beats).slice(0, 4).map((n) => n.name)).toEqual(["G", "A", "B", "C♯"]);
    const flat = importer.ScoreLoader.loadAlphaTex("\\ks Eb \\ts 4 4 1.5.4");
    expect(readNotes(flat.tracks[0]!.staves[0]!.bars[0]!.voices[0]!.beats)[0]!.name).toBe("B♭");
  });
});
