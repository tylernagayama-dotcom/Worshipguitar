import { importer } from "@coderline/alphatab";

const MAX_FRET = 22;
const MAX_STRETCH = 4;

/** Everything wrong with a song, each with its track and bar. Empty when it is fine. */
export function checkSong({ tex, info }, { published }) {
  let score;
  try {
    score = importer.ScoreLoader.loadAlphaTex(tex);
  } catch (error) {
    return [`the tab cannot be read: ${error.message}`];
  }
  const wrong = [];
  const bars = score.masterBars;
  if (!bars.some((bar) => bar.section)) wrong.push("no section markers");

  for (const [part, name] of Object.entries(info.tracks)) {
    const track = score.tracks.find((t) => t.name === name);
    if (!track) {
      wrong.push(`no track called "${name}" for the ${part} part`);
      continue;
    }
    for (const bar of track.staves[0].bars) {
      const where = `${name}, bar ${bar.index + 1}`;
      const meter = bars[bar.index].calculateDuration();
      for (const voice of bar.voices) {
        if (voice.isEmpty) continue;
        const length = voice.beats.reduce((sum, beat) => sum + beat.playbackDuration, 0);
        if (length !== meter) wrong.push(`${where}: the beats fill ${length / 960} of ${meter / 960}`);
        for (const { notes } of voice.beats) {
          const frets = notes.map((note) => note.fret).filter((fret) => fret > 0);
          if (notes.some((note) => !note.isStringed)) wrong.push(`${where}: a note has no string and fret`);
          if (frets.some((fret) => fret > MAX_FRET)) wrong.push(`${where}: a note is above fret ${MAX_FRET}`);
          if (notes.some((note) => note.fret > 0 && !(note.leftHandFinger >= 0))) wrong.push(`${where}: a note has no finger`);
          if (Math.max(...frets) - Math.min(...frets) >= MAX_STRETCH) wrong.push(`${where}: a chord spans more than ${MAX_STRETCH} frets`);
        }
      }
    }
  }

  for (const { title, bars: [first, last] } of info.phrases) {
    if (!(first >= 1 && first <= last && last <= bars.length)) wrong.push(`phrase "${title}" is outside the song`);
    else if (bars.slice(first, last).some((bar) => bar.section)) wrong.push(`phrase "${title}" crosses a section marker`);
  }
  if (published && !info.rightsProof) wrong.push("no rightsProof");
  if (published && !["public-domain", "own-work", "licensed"].includes(info.rights)) wrong.push(`rights "${info.rights}" may not be published`);
  return wrong;
}
