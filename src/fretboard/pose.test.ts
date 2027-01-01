import { describe, expect, it } from "vitest";
import { buildSong, type Step } from "../music/songModel";
import { practicePattern } from "../songs/practicePattern";
import { blend, poseAt, SLIDE_SHARE } from "./pose";

const { steps } = buildSong(practicePattern);
const moments = (visit: (step: Step, next: Step | null, time: number) => void) =>
  steps.forEach((step, i) => {
    for (let time = step.startTime; time < step.endTime; time += 5) visit(step, steps[i + 1] ?? null, time);
  });

describe("hand", () => {
  it("keeps the finger on the sounding note, and fades the note before leaving it", () => {
    moments((step, next, time) => {
      const pose = poseAt(step, next, time);
      for (const note of step.notes.filter((n) => n.fret > 0)) {
        const finger = pose.fingers.find((f) => f.finger === note.finger)!;
        const away = Math.abs(finger.fret - note.fret - pose.slide) + Math.abs(finger.row - note.string.row);
        expect(finger.pressing).toBe(true);
        if (pose.dot === 1) expect(away).toBeLessThan(1e-9);
        // Only the last moment of a note may be spent leaving it.
        if (step.endTime - time > 200) expect(pose.dot).toBe(1);
      }
    });
  });

  it("lands each finger on its note exactly on the beat", () => {
    steps.slice(0, -1).forEach((step, i) => {
      const next = steps[i + 1]!;
      const pose = poseAt(step, next, step.endTime);
      expect(pose.window).toBeCloseTo(next.firstFret);
      for (const note of next.notes.filter((n) => n.fret > 0)) {
        const finger = pose.fingers.find((f) => f.finger === note.finger)!;
        expect(finger.fret).toBeCloseTo(note.fret);
        expect(finger.row).toBeCloseTo(note.string.row);
        expect(finger.lift).toBeCloseTo(0);
      }
    });
  });

  it("puts the pressing finger on its note at once after a jump", () => {
    const last = steps.findLast((s) => s.notes.length > 0)!;
    const jumped = blend(poseAt(last, null, last.startTime), poseAt(steps[0]!, null, 0), 0);
    expect(jumped.fingers[1]).toMatchObject({ pressing: true, fret: 3, row: 0 });
  });

  it("slides the whole hand, pressed down, in the second part of the note", () => {
    const i = steps.findIndex((s) => s.notes[0]?.slideTo === 9);
    const step = steps[i]!;
    const at = (share: number) => poseAt(step, steps[i + 1]!, step.startTime + share * (step.endTime - step.startTime));
    const ring = (share: number) => at(share).fingers[2]!;
    expect(ring(SLIDE_SHARE).fret).toBeCloseTo(7);
    expect(ring(0.75).fret).toBeCloseTo(8);
    expect(ring(1).fret).toBeCloseTo(9);
    expect(ring(0.75).lift).toBe(0);
    expect(at(0.75).fingers[0]!.fret - at(0).fingers[0]!.fret).toBeCloseTo(1);
  });
});
