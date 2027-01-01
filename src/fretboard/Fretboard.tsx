import { useId, useLayoutEffect, useRef, useState } from "react";
import { fingerName, type SoundingNote } from "../music/notes";
import type { Step } from "../music/songModel";
import { STRINGS } from "../music/strings";
import type { Clock } from "../player/usePractice";
import { useCompact } from "../ui/hooks";
import { dotPosition, FRETS_ON_NECK, FRETS_SHOWN, fretCenterX, rowY, SINGLE_INLAYS, wireX, type Board } from "./geometry";
import { NeckStrip } from "./NeckStrip";
import type { Pose } from "./pose";
import { usePose } from "./usePose";

export type LabelMode = "note" | "fret" | "nashville";

const noteLabel = (note: SoundingNote, mode: LabelMode) =>
  mode === "note" ? note.name : mode === "fret" ? String(note.fret) : note.nashville;

/** Sizes from the Figma frames. */
const DESKTOP = {
  left: 36, rightGap: 12, neckEdge: 1, rowGap: 25.4, dot: 15.5, finger: 58, inlay: 4.5,
  hand: { height: 294, offset: 8, bottom: 257.6, name: 269.6 },
  bare: { height: 176, offset: 0 },
  numbers: 14, neckTop: 27, neckHeight: 145, firstString: 36, nut: 7,
};
const COMPACT = {
  left: 28.1, rightGap: 8.5, neckEdge: 1, rowGap: 18.6, dot: 12.5, finger: 29, inlay: 3.5,
  hand: { height: 198, offset: 0, bottom: 166.4, name: 174.4 },
  bare: { height: 142, offset: 0 },
  numbers: 14, neckTop: 27, neckHeight: 111, firstString: 36, nut: 5,
};
type Props = {
  step: Step;
  /** The next picked note, shown as a hint. */
  next: Step | null;
  /** The step that plays after this one. */
  following: Step | null;
  labels: LabelMode;
  showHand: boolean;
  clock: Clock;
  speed: number;
  /** Rises with each picked note while the song sounds; null when silent. */
  strike: number | null;
};

export function Fretboard({ step, next, following, labels, showHand, clock, speed, strike }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(992);
  const clip = useId();
  const size = useCompact() ? COMPACT : DESKTOP;
  const pose = usePose({ step, next: following, clock, speed, playing: strike !== null });
  const firstFret = pose.window;

  // Draw at the real width, so text and dots keep their size on a phone.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => el.clientWidth > 0 && setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const place = showHand ? size.hand : size.bare;
  const top = place.offset + size.firstString;
  const neckRight = width - size.neckEdge;
  const board: Board = {
    firstFret,
    left: size.left,
    right: width - size.rightGap,
    top,
    rowGap: size.rowGap,
    openGap: size.rightGap - size.neckEdge,
  };
  const neckTop = place.offset + size.neckTop;
  const neckBottom = neckTop + size.neckHeight;
  const middle = rowY(board, 2.5);
  // One extra fret on each side while the window slides.
  const frets = Array.from({ length: FRETS_SHOWN + 2 }, (_, i) => Math.floor(firstFret) - 1 + i).filter(
    (fret) => fret >= 1 && fret <= FRETS_ON_NECK && fretCenterX(board, fret) > board.left && fretCenterX(board, fret) < board.right,
  );
  const wires = Array.from({ length: FRETS_SHOWN + 2 }, (_, i) => Math.floor(firstFret) - 1 + i).filter((fret) => fret >= 1);
  const visible = (note: SoundingNote) =>
    note.fret === 0 || (note.fret >= step.firstFret && note.fret < step.firstFret + FRETS_SHOWN);

  const upcoming = (next?.notes ?? []).filter(
    (n) => !n.tied && visible(n) && !step.notes.some((s) => s.string === n.string && s.fret === n.fret),
  );

  const dots = (notes: SoundingNote[], kind: "dot" | "next-dot") =>
    notes.map((note) => {
      const sliding = kind === "dot" && note.slideTo !== null ? pose.slide : 0;
      const { x, y } = dotPosition(board, note.string.row, note.fret + sliding);
      // While the neck is still moving, a note can be past its edge.
      if (note.fret > 0 && (x < board.left || x > board.right)) return null;
      return (
        <g key={note.id} className={kind} opacity={kind === "dot" ? pose.dot : undefined} data-testid={kind} data-note={note.id} data-row={note.string.row} data-fret={note.fret}>
          <circle cx={x} cy={y} r={size.dot} />
          <text x={x} y={y + 5} textAnchor="middle">
            {noteLabel(note, labels)}
          </text>
        </g>
      );
    });

  return (
    <div className="fretboard" ref={box}>
      <div className="board" style={{ height: place.height }} role="img" aria-label="Guitar neck, seen facing the player">
        <svg width={width} height={place.height}>
          <clipPath id={clip}>
            <rect x={board.left} y={neckTop} width={neckRight - board.left} height={neckBottom - neckTop} />
          </clipPath>
          <text className="fret-number" x={0} y={place.offset + size.numbers}>
            Fret
          </text>
          {frets.map((fret) => (
            <text key={fret} className="fret-number" data-testid="fret-number" x={fretCenterX(board, fret)} y={place.offset + size.numbers} textAnchor="middle">
              {fret}
            </text>
          ))}
          <g clipPath={`url(#${clip})`}>
            <rect className="neck" x={board.left} y={neckTop} width={neckRight - board.left} height={size.neckHeight} />
            <rect className="neck-edge" x={board.left} y={neckBottom - 4} width={neckRight - board.left} height={4} />
            <line className="neck-light" x1={board.left} x2={neckRight} y1={neckTop + 0.75} y2={neckTop + 0.75} />
            {wires.map((fret) => {
              const x = wireX(board, fret);
              if (x < board.left + 2) return null;
              return (
                <g key={fret}>
                  <line className="wire-shadow" x1={x} x2={x} y1={neckTop} y2={neckBottom - 3} />
                  <line className="wire" x1={x + 0.7} x2={x + 0.7} y1={neckTop} y2={neckBottom - 3} />
                </g>
              );
            })}
            {wires.map((fret) => {
              const x = fretCenterX(board, fret);
              if (SINGLE_INLAYS.includes(fret)) return <circle key={fret} className="inlay" cx={x} cy={middle} r={size.inlay} />;
              if (fret !== 12) return null;
              return [1.5, 3.5].map((row) => <circle key={row} className="inlay" cx={x} cy={rowY(board, row)} r={size.inlay} />);
            })}
            <rect className="nut" data-testid={step.firstFret === 1 ? "nut" : undefined} x={wireX(board, 0) - size.nut / 2} y={neckTop} width={size.nut} height={size.neckHeight - 2} />
            {STRINGS.map((string) => {
              const y = rowY(board, string.row);
              const weight = 2.3 - string.row * 0.3;
              return (
                <g key={string.row}>
                  <line className="string-shadow" x1={board.left} x2={neckRight} y1={y + 1} y2={y + 1} strokeWidth={weight + 1.4} />
                  <line className="string" x1={board.left} x2={neckRight} y1={y} y2={y} strokeWidth={weight} />
                </g>
              );
            })}
            {strike !== null &&
              step.notes.map((note) => (
                <StruckString
                  key={note.string.row}
                  finger={note.fret === 0 ? neckRight : fretCenterX(board, note.fret + (note.slideTo === null ? 0 : pose.slide))}
                  left={board.left}
                  right={neckRight}
                  y={rowY(board, note.string.row)}
                  weight={2.3 - note.string.row * 0.3}
                  row={note.string.row}
                  strike={strike}
                />
              ))}
          </g>
          {STRINGS.map((string) => (
            <text key={string.row} className="string-name" data-testid="string-name" x={9.5} y={rowY(board, string.row) + 4} textAnchor="middle">
              {string.label}
            </text>
          ))}
        </svg>

        {showHand && <Hand step={step} pose={pose} board={board} size={size} />}

        <svg className="dots" width={width} height={place.height}>
          {dots(upcoming, "next-dot")}
          {dots(step.notes.filter(visible), "dot")}
        </svg>
      </div>
      <NeckStrip step={step} next={next} left={size.left} slide={pose.slide} />
    </div>
  );
}

/** Two names for the same animation: switching between them starts it again. */
const again = (name: string, strike: number) => `${name}-${strike % 2 === 0 ? "a" : "b"}`;

type StruckProps = { finger: number; left: number; right: number; y: number; weight: number; row: number; strike: number };

/**
 * A struck string: lit up, and swinging until it settles. It is still under the
 * finger and swings widest to the left, toward the bridge, where it really rings.
 */
function StruckString({ finger, left, right, y, weight, row, strike }: StruckProps) {
  const bridge = (side: 1 | -1) => `M ${finger} 0 Q ${(finger + left) / 2} ${7 * side} ${left} ${6 * side}`;
  return (
    <g transform={`translate(0 ${y})`} data-testid="struck" data-row={row} data-strike={strike}>
      <path className={`string-blur ${again("ring", strike)}`} d={`${bridge(-1)} L ${left} 6 Q ${(finger + left) / 2} 7 ${finger} 0 Z`} />
      <g className={again("swing", strike)}>
        <path className="string-lit" d={bridge(-1)} strokeWidth={weight + 0.8} />
        <path className="string-lit" d={`M ${finger} 0 Q ${(finger + right) / 2} 4 ${right} 0`} strokeWidth={weight + 0.4} />
      </g>
    </g>
  );
}

type HandProps = { step: Step; pose: Pose; board: Board; size: typeof DESKTOP };

/** Four fingers from below the neck: index nearest the nut, pinky nearest the body. */
function Hand({ step, pose, board, size }: HandProps) {
  return (
    <div className="hand" data-testid="hand">
      {pose.fingers.map(({ finger, pressing, fret, row, lift, squash, tilt }) => {
        const x = fretCenterX(board, fret);
        // Fingers fade as they leave the frets in view.
        const inside = Math.min(x - board.left, board.right - x) / (size.finger / 2);
        if (fret < 0.5 || inside <= 0) return null;
        const half = size.finger / 2;
        // On the low E string the fingertip stops short of the fret number.
        const top = Math.max(board.top - size.dot - 3, rowY(board, row) - half + Math.min(3, half - size.dot) * (1 - lift));
        const height = size.hand.bottom - top;
        const lean = -Math.sin((tilt * Math.PI) / 180) * height;
        return (
          <div key={finger} style={{ opacity: Math.min(1, inside) }}>
            <div
              className="finger"
              data-testid="finger"
              data-finger={finger}
              data-fret={step.notes.some((n) => n.finger === finger && n.fret > 0) ? step.notes.find((n) => n.finger === finger)!.fret : step.hand + finger - 1}
              data-pressed={pressing}
              style={{
                left: x - half,
                width: size.finger,
                top,
                height,
                transformOrigin: `50% ${half}px`,
                transform: `rotate(${tilt}deg) scale(${1 + 0.06 * lift + 0.05 * squash}, ${1 + 0.03 * lift - 0.03 * squash})`,
                // The higher a finger, the further its shadow.
                filter: `drop-shadow(0 ${1 + 7 * lift}px ${1 + 6 * lift}px rgb(0 0 0 / 0.3))`,
              }}
            />
            {pressing && (
              <span className="finger-name" style={{ left: x + lean, top: size.hand.name }}>
                {fingerName(finger)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
