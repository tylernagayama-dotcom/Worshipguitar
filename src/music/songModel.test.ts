import { describe, expect, it } from "vitest";
import { practicePattern } from "../songs/practicePattern";
import type { Song } from "../songs/types";
import { fretWindows } from "./hand";
import { buildSong, following, formatTime, nextPicked, numberRepeats, stepAt, stepForBeats } from "./songModel";

const song = buildSong(practicePattern);
const withTex = (tex: string): Song => ({ tex, info: { ...practicePattern.info, phrases: [] } });

describe("sections", () => {
  it("numbers repeated names and leaves the others alone", () => {
    expect(numberRepeats(["Verse", "Chorus", "Bridge", "Chorus"])).toEqual(["Verse", "Chorus 1", "Bridge", "Chorus 2"]);
    expect(numberRepeats(["Verse 1", "Verse 1"])).toEqual(["Verse 1 (1)", "Verse 1 (2)"]);
  });

  it("runs from one marker to the next, at the original tempo", () => {
    expect(song.sections.map((s) => [s.name, formatTime(s.startTime)])).toEqual([
      ["Intro", "0:00"],
      ["Verse", "0:05"],
      ["Prechorus", "0:16"],
      ["Chorus 1", "0:21"],
      ["Bridge", "0:26"],
      ["Chorus 2", "0:32"],
    ]);
    song.sections.forEach((s, i) => expect(s.end).toBe(song.sections[i + 1]?.start ?? song.steps.at(-1)!.end));
  });

  it("follows repeat signs, and tells the two passes apart", () => {
    const twice = buildSong(withTex(String.raw`\ks D \ts 4 4 \section "Verse" \ro \rc 2 4.5{lf 5}.1 | \section "End" 2.4{lf 3}.1 |`));
    expect(twice.sections.map((s) => s.name)).toEqual(["Verse 1", "Verse 2", "End"]);
    expect(stepForBeats(twice.steps, twice.steps[0]!.beats, 100)).toBe(0);
    expect(stepForBeats(twice.steps, twice.steps[0]!.beats, 3900)).toBe(1);
  });

  it("names bars before the first marker", () => {
    const late = buildSong(withTex(String.raw`\ks D \ts 4 4 4.5{lf 5}.1 | \section "Verse" 2.4{lf 3}.1 |`));
    expect(late.sections.map((s) => s.name)).toEqual(["Start", "Verse"]);
  });
});

describe("notes", () => {
  it("reads C♯ on the A string as 7 in the key of D", () => {
    const chorus = song.steps.find((s) => s.bar === 9)!;
    expect(song.key).toBe("D");
    expect(chorus.notes[0]).toMatchObject({ name: "C♯", nashville: "7", fret: 4, finger: 4 });
    expect(chorus.hand).toBe(1);
  });

  it("counts Nashville numbers in flat keys and marks notes outside the key", () => {
    const flat = buildSong(withTex(String.raw`\ks Eb \ts 4 4 6.5{lf 2}.2 9.5{lf 5}.2 |`));
    expect(flat.key).toBe("E♭");
    expect(flat.steps.map((s) => s.notes[0]!.nashville)).toEqual(["1", "♭3"]);
  });

  it("finds the next picked note past a rest, and wraps inside a loop", () => {
    const rest = song.steps.find((s) => s.notes.length === 0)!;
    expect(nextPicked(song.steps, rest.index - 1, null, false)!.index).toBe(rest.index + 1);
    const chorus = song.sections[3]!;
    const last = stepAt(song.steps, chorus.end - 1);
    expect(nextPicked(song.steps, last, chorus, true)!.start).toBe(chorus.start);
    expect(nextPicked(song.steps, last, chorus, false)).toBeNull();
  });
});

describe("slides", () => {
  it("keeps the finger that started the slide, whatever the tab says", () => {
    const slide = buildSong(withTex(String.raw`\ks D \ts 4 4 7.3{sl lf 4}.4 9.3{lf 2}.4 9.3{lf 2}.2 |`));
    expect(slide.steps.map((s) => [s.notes[0]!.finger, s.notes[0]!.slideTo, s.notes[0]!.slidInto])).toEqual([
      [3, 9, false],
      [3, null, true],
      [1, null, false],
    ]);
  });
});

describe("what plays next", () => {
  it("stays inside a chosen part, and wraps only in a loop", () => {
    const chorus = song.sections[3]!;
    const last = stepAt(song.steps, chorus.end - 1);
    expect(following(song.steps, last, chorus, true)!.start).toBe(chorus.start);
    expect(following(song.steps, last, chorus, false)).toBeNull();
    expect(following(song.steps, last, null, false)!.index).toBe(last + 1);
    expect(following(song.steps, song.steps.length - 1, null, true)!.index).toBe(0);
  });
});

describe("fret window", () => {
  it("shows every note, and moves only between phrases", () => {
    song.steps.forEach((step, i) => {
      for (const { fret } of step.notes) {
        if (fret === 0) continue;
        expect(fret).toBeGreaterThanOrEqual(step.firstFret);
        expect(fret).toBeLessThanOrEqual(step.firstFret + 4);
      }
      const before = song.steps[i - 1];
      if (before?.phrase === step.phrase) expect(step.firstFret).toBe(before.firstFret);
    });
    expect(song.steps.find((s) => s.bar === 11)!.firstFret).toBe(6);
    expect(song.steps.at(-1)!.firstFret).toBe(1);
  });

  it("still shows every note when one phrase is wider than the window", () => {
    const wide = buildSong(withTex(String.raw`\ks D \ts 4 4 2.4{lf 2}.2 9.4{lf 2}.2 |`));
    const group = wide.steps.map(({ hand, notes }) => ({ group: 0, hand, notes }));
    expect(fretWindows(group)).toEqual([1, 9]);
  });

  it("keeps the whole slide in view when it leaves the position", () => {
    const climb = buildSong(withTex(String.raw`\ks D \ts 4 4 2.1{lf 2}.4 4.1{lf 4}.4 5.1{sl lf 2}.4 7.1{lf 2}.4 |`));
    const group = climb.steps.map(({ hand, notes }) => ({ group: 0, hand, notes }));
    const windows = fretWindows(group);
    expect(windows[0]).toBe(1);
    expect(windows[2]).toBeLessThanOrEqual(5);
    expect(windows[2]! + 4).toBeGreaterThanOrEqual(7);
  });

  it("never shows frets past the 22nd at the top of the neck", () => {
    expect(fretWindows([{ group: 0, hand: 20, notes: [] }])).toEqual([18]);
  });
});
