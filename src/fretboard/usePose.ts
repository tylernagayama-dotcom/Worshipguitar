import { useEffect, useRef, useState } from "react";
import type { Step } from "../music/songModel";
import type { Clock } from "../player/usePractice";
import { useReducedMotion } from "../ui/hooks";
import { blend, poseAt, type Pose } from "./pose";

const SOFT_START = 180;

type Options = {
  step: Step;
  next: Step | null;
  clock: Clock;
  /** Sounding now, so the clock is moving. */
  playing: boolean;
  speed: number;
};

/**
 * The hand at this moment. alphaTab reports the time in small jumps, so between
 * two reports the time is carried forward, and every report corrects it.
 */
export function usePose({ step, next, clock, playing, speed }: Options): Pose {
  const still = useReducedMotion();
  const [drawn, setDrawn] = useState(() => ({ step, pose: poseAt(step, next, step.startTime) }));
  const shown = useRef(drawn.pose);
  const wasPlaying = useRef(false);

  useEffect(() => {
    const show = (now: Pose) => {
      shown.current = now;
      setDrawn({ step, pose: now });
    };
    // While playing, one step runs into the next. Any other change is a jump.
    const soft = !(playing && wasPlaying.current);
    wasPlaying.current = playing;
    const from = shown.current;
    const began = performance.now();
    let last = began;
    let time = playing ? Math.min(step.endTime, Math.max(step.startTime, clock.get())) : clock.get();
    let report = { time: clock.get(), at: began };
    const stop = clock.subscribe(() => (report = { time: clock.get(), at: performance.now() }));

    let frame = requestAnimationFrame(function draw(now) {
      if (playing && !still) {
        const real = report.time + Math.max(0, now - report.at) * speed;
        time += Math.max(0, now - last) * speed;
        // A big gap means the clock belongs to the step before or after. Leave it.
        if (Math.abs(real - time) < 150) time += (real - time) * 0.15;
      } else if (!playing) time = clock.get();
      last = now;
      const share = soft && !still ? Math.min(1, Math.max(0, now - began) / SOFT_START) : 1;
      // With less motion, everything simply changes on the beat.
      show(blend(from, poseAt(step, still ? null : next, still ? step.startTime : time), 1 - (1 - share) ** 3));
      if (share < 1 || (playing && !still)) frame = requestAnimationFrame(draw);
    });
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [step, next, clock, playing, speed, still]);

  if (drawn.step === step) return drawn.pose;
  // The step changed in this very draw. Show it at once, so the hand is never a frame behind the note.
  const start = poseAt(step, next, step.startTime);
  return playing || still ? start : blend(drawn.pose, start, 0);
}
