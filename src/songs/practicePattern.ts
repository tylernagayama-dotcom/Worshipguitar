import type { Song } from "./types";

/**
 * An original 14-bar exercise (not a song) that uses everything the practice
 * screen shows: six sections with a repeated name, all six strings, open
 * strings, a rest, two slides, and a move up to the 7th fret.
 *
 * alphaTex reminders:
 * - `4.5` is fret 4 on the A string: the text counts strings from high e = 1.
 * - `sl` slides to the next note without picking again.
 * - `lf` counts the thumb as 1, so index = 2, middle = 3, ring = 4, pinky = 5.
 */
const tex = String.raw`
\title "Practice pattern"
\tempo 90
\track "Lead"
\instrument overdrivenguitar
\ks D
\ts 4 4
\section "Intro"
3.6{lf 3}.4 5.6{lf 5}.4 2.5{lf 2}.4 4.5{lf 4}.4 |
5.5{lf 5}.4 2.4{lf 2}.4 4.4{lf 4}.2 |
\section "Verse"
2.3{lf 2}.8 4.3{lf 4}.8 2.2{lf 2}.8 3.2{lf 3}.8 5.2{lf 5}.8 2.1{lf 2}.8 3.1{lf 3}.8 5.1{lf 5}.8 |
3.2{lf 3}.2 r.4 0.4.4 |
4.4{lf 4}.4 2.3{lf 2}.4 4.4{lf 4}.4 2.4{lf 2}.4 |
5.5{lf 5}.2 r.2 |
\section "Prechorus"
0.4.4 2.4{lf 2}.4 4.4{lf 4}.4 0.3.4 |
2.3{sl lf 3}.4 4.3{lf 3}.4 2.3{lf 2}.2 |
\section "Chorus"
4.5{lf 5}.4 2.4{lf 3}.4 4.4{lf 5}.4 2.3{lf 3}.4 |
2.2{lf 3}.4 3.2{lf 4}.2 r.4 |
\section "Bridge"
7.3{sl lf 4}.4 9.3{lf 4}.4 7.2{lf 2}.4 8.2{lf 3}.4 |
10.2{lf 5}.4 8.2{lf 3}.4 7.2{lf 2}.2 |
\section "Chorus"
4.5{lf 5}.4 2.4{lf 3}.4 4.4{lf 5}.4 2.3{lf 3}.4 |
2.2{lf 3}.4 3.2{lf 4}.2 r.4 |
`;

export const practicePattern: Song = {
  tex,
  info: {
    title: "Practice pattern",
    credits: "Original exercise written for this site",
    rights: "own-work",
    rightsProof: "Written for this site",
    originalKey: "D",
    keys: ["D"],
    tracks: { lead: "Lead" },
    phrases: [
      {
        track: "lead",
        bars: [1, 2],
        title: "Climb out of the low strings",
        tip: "Give each finger its own fret, starting with your index on fret 2. Press just behind the fret wire.",
        techniques: [],
      },
      {
        track: "lead",
        bars: [3, 4],
        title: "Run up to the high A",
        tip: "Keep your hand still and let the fingers do the reaching. The open D at the end gives you time to reset.",
        techniques: [],
      },
      {
        track: "lead",
        bars: [5, 6],
        title: "Step back down to D",
        tip: "Let your index rest across to the next string instead of lifting it. Use the rest to relax your hand.",
        techniques: [],
      },
      {
        track: "lead",
        bars: [7, 8],
        title: "Let the open strings ring",
        tip: "Curl your fingers so they do not touch the open strings. For the slide, keep your middle finger pressed down all the way from fret 2 to fret 4.",
        techniques: ["Open strings", "Slide"],
      },
      {
        track: "lead",
        bars: [9, 10],
        title: "Lead with the pinky",
        tip: "Slide your hand one fret toward the nut before you start. Keep the pinky curved, not flat.",
        techniques: [],
      },
      {
        track: "lead",
        bars: [11, 12],
        title: "Slide up to the 9th fret",
        tip: "Pick once with your ring finger on fret 7 and keep pressing as you slide to fret 9. Your index then sits right over fret 7.",
        techniques: ["Position shift", "Slide"],
      },
      {
        track: "lead",
        bars: [13, 14],
        title: "Come home to the chorus",
        tip: "This is the same line as the first chorus. Aim for even notes all the way through.",
        techniques: ["Position shift"],
      },
    ],
  },
};
