import { importer, midi, model, Settings } from "@coderline/alphatab";
import type { Phrase, Song, SongInfo } from "../songs/types";
import { fretWindows, handFret, settleHand } from "./hand";
import { keyName, readNotes, type SoundingNote } from "./notes";

/** A stretch of the song. Ticks are alphaTab's clock; times are milliseconds at the original tempo. */
export type Span = { start: number; end: number; startTime: number; endTime: number };

/** One moment of the part: the notes that sound until the next moment. */
export type Step = Span & {
  index: number;
  bar: number;
  beats: model.Beat[];
  notes: SoundingNote[];
  /** Fret under the index finger. */
  hand: number;
  /** Lowest fret in the fretboard window. */
  firstFret: number;
  section: number;
  /** Index into `phrases`, or -1. */
  phrase: number;
};

export type Section = Span & { name: string };
export type PhraseSpan = Span & Phrase;

/** Everything the page shows, read from the same score that alphaTab plays. */
export type SongModel = {
  info: SongInfo;
  score: model.Score;
  /** Index of the track being practised. */
  track: number;
  key: string;
  steps: Step[];
  sections: Section[];
  phrases: PhraseSpan[];
  endTime: number;
  timeAt: (tick: number) => number;
};

/** Repeated names get numbers: Verse, Chorus, Chorus becomes Verse, Chorus 1, Chorus 2. */
export function numberRepeats(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    if (names.filter((n) => n === name).length === 1) return name;
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    // "Verse 1" played twice would read badly as "Verse 1 1".
    return /\d$/.test(name) ? `${name} (${count})` : `${name} ${count}`;
  });
}

const span = (from: Span, to: Span): Span => ({
  start: from.start,
  end: to.end,
  startTime: from.startTime,
  endTime: to.endTime,
});

export function buildSong({ info, tex }: Song): SongModel {
  const score = importer.ScoreLoader.loadAlphaTex(tex);
  score.stylesheet.barNumberDisplay = model.BarNumberDisplay.Hide;
  const track = score.tracks.find((t) => t.name === info.tracks.lead) ?? score.tracks[0]!;

  const generator = new midi.MidiFileGenerator(
    score,
    new Settings(),
    new midi.AlphaSynthMidiFileHandler(new midi.MidiFile()),
  );
  generator.generate();
  // Bars in the order they are played, so a repeated bar appears twice.
  const bars = generator.tickLookup.masterBars;
  const timeAt = (tick: number) => Math.max(0, generator.tickLookup.tickToTime(tick));

  const starts = bars.filter((bar, i) => i === 0 || bar.masterBar.section);
  const names = numberRepeats(starts.map((bar) => bar.masterBar.section?.text || "Start"));
  // The tab strip shows the same numbered names. A repeated bar is drawn once, so it keeps its own.
  starts.forEach((bar, i) => {
    const { section } = bar.masterBar;
    if (section && starts.filter((s) => s.masterBar === bar.masterBar).length === 1) section.text = names[i]!;
  });
  const lastBar = bars.at(-1)!;
  const sections = starts.map((bar, i): Section => ({
    ...span(bar, starts[i + 1] ? starts[i + 1]!.previousMasterBar! : lastBar),
    name: names[i]!,
  }));

  const phrases = info.phrases
    .filter((phrase) => phrase.track === "lead")
    .map((phrase): PhraseSpan => {
      const first = bars.findIndex((bar) => bar.masterBar.index === phrase.bars[0] - 1);
      const last = bars.findIndex((bar, i) => i >= first && bar.masterBar.index === phrase.bars[1] - 1);
      if (first < 0 || last < 0) throw new RangeError(`Phrase "${phrase.title}" is outside the song`);
      return { ...phrase, ...span(bars[first]!, bars[last]!) };
    });

  const moments = bars.flatMap((bar) => {
    const found: Omit<Step, "index" | "hand" | "firstFret">[] = [];
    for (let slice = bar.firstBeat; slice; slice = slice.nextBeat) {
      const beats = slice.highlightedBeats.map((h) => h.beat).filter((b) => b.voice.bar.staff.track === track);
      if (beats.length === 0) continue;
      const start = bar.start + slice.start;
      const barNumber = bar.masterBar.index + 1;
      found.push({
        start,
        end: bar.start + slice.end,
        startTime: timeAt(start),
        endTime: timeAt(bar.start + slice.end),
        bar: barNumber,
        beats,
        notes: readNotes(beats),
        section: sections.findLastIndex((s) => s.start <= start),
        phrase: phrases.findIndex((p) => p.bars[0] <= barNumber && barNumber <= p.bars[1]),
      });
    }
    return found;
  });
  const hands = settleHand(moments.map((m) => handFret(m.notes)));
  // Songs without phrases move the window between sections instead.
  const windows = fretWindows(
    moments.map((m, i) => ({ notes: m.notes, hand: hands[i]!, group: m.phrase >= 0 ? m.phrase : -1 - m.section })),
  );
  const steps = moments.map((m, index): Step => ({ ...m, index, hand: hands[index]!, firstFret: windows[index]! }));

  return {
    info,
    score,
    track: track.index,
    key: keyName(track.staves[0]!.bars[0]!.keySignature),
    steps,
    sections,
    phrases,
    endTime: lastBar.endTime,
    timeAt,
  };
}

/** The moment that contains a tick. */
export function stepAt(steps: readonly Step[], tick: number): number {
  return Math.max(0, steps.findLastIndex((step) => step.start <= tick));
}

/** Finds which moment alphaTab means. A repeated bar has the same beats twice, so the tick decides. */
export function stepForBeats(steps: readonly Step[], beats: readonly model.Beat[], tick: number): number {
  let best = -1;
  for (const step of steps) {
    if (step.beats.length !== beats.length || !step.beats.every((b) => beats.some((o) => o.id === b.id))) continue;
    if (best < 0 || Math.abs(step.start - tick) < Math.abs(steps[best]!.start - tick)) best = step.index;
  }
  return best < 0 ? stepAt(steps, tick) : best;
}

/** The next moment with a newly picked note, wrapping around inside a loop. */
export function nextPicked(steps: readonly Step[], from: number, range: { start: number; end: number } | null, loop: boolean) {
  const inRange = range ? steps.filter((s) => s.start >= range.start && s.start < range.end) : steps;
  const picked = inRange.filter((s) => s.notes.some((n) => !n.tied));
  return picked.find((s) => s.index > from) ?? (loop ? picked[0] : undefined) ?? null;
}

/** The moment that plays after this one: the next in the chosen part, or its start again in a loop. */
export function following(steps: readonly Step[], from: number, range: { start: number; end: number } | null, loop: boolean): Step | null {
  const next = steps[from + 1];
  if (next && (!range || next.start < range.end || steps[from]!.start >= range.end)) return next;
  return loop ? steps[range ? stepAt(steps, range.start) : 0]! : null;
}

export function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000 + 1e-6);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
