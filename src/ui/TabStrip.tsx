import type { AlphaTabApi } from "@coderline/alphatab";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import type { SongModel } from "../music/songModel";
import { setScrollHandler } from "../player/commands";
import { useCompact, useReducedMotion } from "./hooks";

type Props = {
  song: SongModel;
  api: AlphaTabApi | null;
  host: RefObject<HTMLDivElement | null>;
  stepIndex: number;
  playing: boolean;
  onSeek: (step: number) => void;
  onLoop: (from: number, to: number) => void;
  onClear: () => void;
};

const DRAG_STARTS = 6;
const EDGE = 36;

/**
 * alphaTab's own drawing of the tab, sliding under a fixed line. Tap to jump,
 * drag to loop a stretch.
 *
 * alphaTab's licence notes ask that its logo, under the first bar, is never
 * covered or cropped. So the strip is as tall as the drawing and the line only
 * spans the strings.
 */
export function TabStrip({ song, api, host, stepIndex, playing, onSeek, onLoop, onClear }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [staff, setStaff] = useState({ top: 0, height: 0, firstX: 0, lastX: 0 });
  const [width, setWidth] = useState(0);
  const still = useReducedMotion();
  const lineX = useCompact() ? 88 : 160;
  const before = Math.max(0, lineX - staff.firstX);
  const after = Math.max(0, width - lineX);
  const glide = useRef(0);
  const drag = useRef<{ from: number; to: number; x: number; clientX: number; moved: boolean; frame: number } | null>(null);
  /** A stretch being chosen with Shift and the arrow keys. */
  const stretch = useRef<{ from: number; to: number } | null>(null);

  const bounds = useCallback(
    (step: number) => api?.boundsLookup?.findBeat(song.steps[step]!.beats[0]!) ?? null,
    [api, song],
  );

  const scrollTo = useCallback(
    (x: number) => {
      if (scroller.current) scroller.current.scrollLeft = before + x - lineX;
    },
    [before, lineX],
  );

  // Measure once alphaTab has drawn the tab, and again after a theme change.
  useEffect(() => {
    if (!api) return;
    const measure = () => {
      const first = bounds(0);
      const last = bounds(song.steps.length - 1);
      if (!first || !last) return;
      const { firstLineY, lineSpacing } = first.barBounds;
      setStaff({ top: firstLineY, height: lineSpacing * 5, firstX: first.onNotesX, lastX: last.onNotesX });
    };
    measure();
    return api.postRenderFinished.on(measure);
  }, [api, bounds, song]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // While playing, alphaTab says where each beat starts, ends and how long it lasts.
  useEffect(() => {
    if (!api) return;
    const follow = (from: number, to: number, ms: number) => {
      cancelAnimationFrame(glide.current);
      const began = performance.now();
      const move = (now: number) => {
        const share = ms > 0 ? Math.min(1, Math.max(0, (now - began) / ms)) : 1;
        if (!drag.current?.moved) scrollTo(from + (to - from) * share);
        if (share < 1) glide.current = requestAnimationFrame(move);
      };
      move(began);
    };
    setScrollHandler(api, {
      forceScrollTo: (beat) => follow(beat.onNotesX, beat.onNotesX, 0),
      onBeatCursorUpdating: (beat, _next, _mode, from, to, ms) =>
        still ? follow(beat.onNotesX, beat.onNotesX, 0) : follow(from, to, ms),
      [Symbol.dispose]: () => cancelAnimationFrame(glide.current),
    });
    return () => {
      cancelAnimationFrame(glide.current);
      setScrollHandler(api, undefined);
    };
  }, [api, scrollTo, still]);

  // While paused, the current note rests on the line.
  useEffect(() => {
    if (playing) return;
    cancelAnimationFrame(glide.current);
    const beat = bounds(stepIndex);
    if (beat) scrollTo(beat.onNotesX);
  }, [playing, stepIndex, bounds, scrollTo, staff, width]);

  const stepUnder = (clientX: number) => {
    const left = host.current?.getBoundingClientRect().left ?? 0;
    const x = clientX - left;
    let found = 0;
    let foundX = -Infinity;
    // A repeated bar is drawn once; this picks its first pass.
    for (const step of song.steps) {
      const start = bounds(step.index)?.realBounds.x ?? Infinity;
      if (start <= x && start > foundX) [found, foundX] = [step.index, start];
    }
    return found;
  };

  const preview = (from: number, to: number) => {
    const [first, last] = from <= to ? [from, to] : [to, from];
    api?.highlightPlaybackRange(song.steps[first]!.beats[0]!, song.steps[last]!.beats[0]!);
  };

  const press = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !api) return;
    // A press on the scroll bar is not a press on the tab.
    if (e.nativeEvent.offsetY > e.currentTarget.clientHeight && e.target === e.currentTarget) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = stepUnder(e.clientX);
    drag.current = { from: at, to: at, x: e.clientX, clientX: e.clientX, moved: false, frame: 0 };
    stretch.current = null;
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    if (!now) return;
    now.clientX = e.clientX;
    if (now.moved || Math.abs(e.clientX - now.x) < DRAG_STARTS) return;
    now.moved = true;
    // Runs until release, so holding at an edge keeps scrolling.
    const track = () => {
      const el = scroller.current;
      if (!el || drag.current !== now) return;
      const box = el.getBoundingClientRect();
      if (now.clientX < box.left + EDGE) el.scrollLeft -= 6;
      if (now.clientX > box.right - EDGE) el.scrollLeft += 6;
      const to = stepUnder(now.clientX);
      if (to !== now.to) {
        now.to = to;
        preview(now.from, to);
      }
      now.frame = requestAnimationFrame(track);
    };
    track();
  };

  const release = (cancelled: boolean) => {
    const done = drag.current;
    drag.current = null;
    if (!done) return;
    cancelAnimationFrame(done.frame);
    if (cancelled) api?.clearPlaybackRangeHighlight();
    else if (done.moved) onLoop(done.from, done.to);
    else onSeek(done.from);
  };

  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      stretch.current = null;
      onClear();
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const by = e.key === "ArrowLeft" ? -1 : 1;
    const clamp = (n: number) => Math.min(song.steps.length - 1, Math.max(0, n));
    if (!e.shiftKey) {
      stretch.current = null;
      onSeek(clamp(stepIndex + by));
      return;
    }
    const { from, to } = stretch.current ?? { from: stepIndex, to: stepIndex };
    stretch.current = { from, to: clamp(to + by) };
    onLoop(from, stretch.current.to);
  };

  return (
    <section className="tab" aria-labelledby="tab-title">
      <div className="tab-heading">
        <h2 id="tab-title">Tab</h2>
        <p id="tab-help">Drag across the tab to loop a stretch.</p>
      </div>
      <div className="tab-window">
        <div
          ref={scroller}
          className="tab-scroll"
          data-testid="tab"
          tabIndex={0}
          role="group"
          aria-label="Tab strip. Left and right arrows move by note. Hold Shift to loop a stretch. Escape clears it."
          onPointerDown={press}
          onPointerMove={move}
          onPointerUp={() => release(false)}
          onPointerCancel={() => release(true)}
          onKeyDown={keys}
        >
          <div className="tab-sheet" style={{ paddingLeft: before, paddingRight: after }}>
            <div ref={host} className="tab-host" />
          </div>
        </div>
        <div className="tab-line" aria-hidden="true" style={{ left: lineX, top: staff.top - 4, height: staff.height + 15 }} />
      </div>
    </section>
  );
}
