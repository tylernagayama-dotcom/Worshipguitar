import type { SongModel, Span } from "../music/songModel";

/** What the player has chosen to practise. */
export type Selection =
  | { kind: "song" }
  | { kind: "section"; index: number }
  | { kind: "phrase"; index: number }
  | { kind: "stretch"; from: number; to: number };

/** Null means the whole song. */
export function rangeOf(song: SongModel, selection: Selection): Span | null {
  switch (selection.kind) {
    case "song":
      return null;
    case "section":
      return song.sections[selection.index]!;
    case "phrase":
      return song.phrases[selection.index]!;
    case "stretch": {
      const from = song.steps[Math.min(selection.from, selection.to)]!;
      const to = song.steps[Math.max(selection.from, selection.to)]!;
      return { start: from.start, end: to.end, startTime: from.startTime, endTime: to.endTime };
    }
  }
}

export function selectionName(song: SongModel, selection: Selection): string {
  switch (selection.kind) {
    case "song":
      return "Full song";
    case "section":
      return song.sections[selection.index]!.name;
    case "phrase":
      return `Phrase ${selection.index + 1}`;
    case "stretch":
      return "Your loop";
  }
}
