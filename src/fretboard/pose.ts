import type { SoundingNote } from "../music/notes";
import type { Step } from "../music/songModel";

/**
 * Where every finger is at one moment of the song. Dots and fingers are both
 * placed from this, so they cannot part. Pure numbers: frets and strings may
 * have fractions, and the drawing turns them into pixels.
 */
export type FingerPose = {
  finger: 1 | 2 | 3 | 4;
  pressing: boolean;
  fret: number;
  row: number;
  /** Off the string: 0 pressed down, 1 at the top of a hop. */
  lift: number;
  /** 1 at the moment of landing, fading at once. */
  squash: number;
  /** Degrees, turning around the fingertip so the tip stays put. */
  tilt: number;
};
export type Pose = {
  /** Lowest fret in view. */
  window: number;
  fingers: FingerPose[];
  /** How far the sounding notes have slid, in frets. */
  slide: number;
  /** The sounding dots fade while a finger has to leave early for the next note. */
  dot: number;
};

/** A slide starts halfway through its note and arrives with the next one. The sound uses this number too. */
export const SLIDE_SHARE = 0.5;

/** Song milliseconds before the beat. At half speed everything also moves at half speed. */
const TRAVEL = 260;
const HOP = 80;
const MOVE_UP = 200;

/**
 * How far below the played string each idle fingertip waits, in strings. Good
 * technique keeps idle fingers curved and close, never flat across the neck.
 * The middle finger is the longest, so it waits the highest.
 */
const WAITS = [0, 1, 0.4, 0.7, 1.4];
const LOWEST_WAIT = 4.6;
/** Fingers come from one palm, so they fan out a little. */
const FAN = [0, 5, 1.5, -2, -6];
const FINGERS = [1, 2, 3, 4] as const;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => n * n * (3 - 2 * n);
const mix = (a: number, b: number, share: number) => a + (b - a) * share;

const pressedBy = (step: Step, finger: number): SoundingNote[] => step.notes.filter((n) => n.fret > 0 && n.finger === finger);

type Place = { pressing: boolean; fret: number; row: number };

/** Where a finger belongs in a step, before any movement. */
function place(step: Step, finger: 1 | 2 | 3 | 4): Place {
  const own = pressedBy(step, finger);
  if (own.length > 0) return { pressing: true, fret: own[0]!.fret, row: Math.min(...own.map((n) => n.string.row)) };
  const fretted = step.notes.filter((n) => n.finger && n.fret > 0);
  // Over a rest or an open string the hand relaxes near the lower strings.
  const reach = fretted.length > 0 ? Math.min(...fretted.map((n) => n.string.row)) : 3;
  return { pressing: false, fret: step.hand + finger - 1, row: Math.min(LOWEST_WAIT, reach + WAITS[finger]!) };
}

/** `time` is song time in milliseconds; `next` is the step that follows, if any. */
export function poseAt(step: Step, next: Step | null, time: number): Pose {
  const length = step.endTime - step.startTime;
  const age = Math.min(length, Math.max(0, time - step.startTime));
  const left = length - age;
  /** 0 until the last `ms` of the step, then up to 1 on the beat. */
  const arriving = (ms: number) => ease(clamp(1 - left / Math.min(ms, length / 2)));

  const sliding = step.notes.find((n) => n.slideTo !== null);
  const slid = sliding ? clamp((age / length - SLIDE_SHARE) / (1 - SLIDE_SHARE)) : 0;
  const slide = sliding ? (sliding.slideTo! - sliding.fret) * slid : 0;

  const moves = next !== null && next.firstFret !== step.firstFret;
  const travel = next ? arriving(moves ? MOVE_UP : TRAVEL) : 0;
  const hop = next ? arriving(moves ? MOVE_UP : HOP) : 0;
  const landing = Math.exp(-age / 70);

  let leaving = moves;
  const fingers = FINGERS.map((finger): FingerPose => {
    const from = place(step, finger);
    const to = next ? place(next, finger) : from;
    // The whole hand rides along with a slide.
    const fret = from.fret + slide;
    const stays = sliding !== undefined || (from.pressing && to.pressing && from.fret === to.fret && from.row === to.row);
    // A pressing finger holds its note until the last moment. An idle one sets off early.
    const share = from.pressing ? hop : travel;
    if (from.pressing && !stays) leaving = true;
    const bump = 4 * share * (1 - share);
    const rest = (p: Place) => (p.pressing ? 0 : 0.45);
    const picked = pressedBy(step, finger).some((n) => !n.tied && !n.slidInto);
    return {
      finger,
      pressing: from.pressing,
      fret: sliding ? fret : mix(fret, to.fret, share),
      row: mix(from.row, to.row, share),
      lift: mix(rest(from), rest(to), share) + (stays ? 0 : 0.6 * bump),
      squash: picked ? landing : 0,
      // The palm leads a slide and the fingers trail behind it.
      tilt: FAN[finger]! + Math.sign(slide) * 7 * 4 * slid * (1 - slid),
    };
  });
  return {
    window: mix(step.firstFret, next?.firstFret ?? step.firstFret, moves ? travel : 0),
    fingers,
    slide,
    dot: leaving && !sliding ? 1 - hop : 1,
  };
}

/**
 * Adds what is left of an older pose, for a soft start after a jump in the song.
 * A pressing finger is on its note at once and only comes down onto it.
 */
export function blend(from: Pose, to: Pose, share: number): Pose {
  if (share >= 1) return to;
  return {
    ...to,
    window: mix(from.window, to.window, share),
    fingers: to.fingers.map((f, i) => {
      const old = from.fingers[i]!;
      const soft = { ...f, lift: mix(old.lift, f.lift, share), tilt: mix(old.tilt, f.tilt, share) };
      return f.pressing ? soft : { ...soft, fret: mix(old.fret, f.fret, share), row: mix(old.row, f.row, share) };
    }),
  };
}
