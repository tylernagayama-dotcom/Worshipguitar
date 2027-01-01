/** What a song needs besides its tab. Sections, tempo, notes and fingers come from the tab itself. */
export type SongInfo = {
  title: string;
  /** Writers, arranger, copyright line. */
  credits: string;
  /** "private-use" is for bought music. It stays in songs/private and is never published. */
  rights: "public-domain" | "own-work" | "licensed" | "private-use";
  /** Source link, or licence reference. */
  rightsProof: string;
  /** The key the song was written in, e.g. "D". */
  originalKey: string;
  /** Keys a person has played and approved. */
  keys: string[];
  /** Track names in the tab file. */
  tracks: { lead?: string; rhythm?: string };
  /** May be empty; the phrase card then hides. */
  phrases: Phrase[];
};

export type Phrase = {
  track: "lead" | "rhythm";
  /** First and last bar, counted from 1. */
  bars: [number, number];
  title: string;
  /** Up to two sentences. */
  tip: string;
  techniques: string[];
};

export type Song = { info: SongInfo; tex: string };
