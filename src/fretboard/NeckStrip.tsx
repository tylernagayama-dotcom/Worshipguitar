import type { Step } from "../music/songModel";
import { FRETS_ON_NECK, FRETS_SHOWN, fromNut, SINGLE_INLAYS } from "./geometry";

const length = fromNut(FRETS_ON_NECK);
/** Percent from the left edge. The nut is on the right, as on the big neck. */
const wire = (fret: number) => 100 - (fromNut(fret) / length) * 100;
const center = (fret: number) => (fret === 0 ? 100 : (wire(fret) + wire(fret - 1)) / 2);

/** The whole neck in one slim line, with a frame around the frets shown above. */
export function NeckStrip({ step, next, left, slide }: { step: Step; next: Step | null; left: number; slide: number }) {
  const last = step.firstFret + FRETS_SHOWN - 1;
  const marks = [
    ...(next?.notes ?? []).map((note) => ({ note, kind: "neck-next" })),
    ...step.notes.map((note) => ({ note, kind: "neck-now" })),
  ];
  return (
    <div className="neck-strip" aria-hidden="true">
      <span style={{ width: left }}>Neck</span>
      <div className="neck-line">
        {Array.from({ length: FRETS_ON_NECK }, (_, i) => (
          <i key={i} className="neck-wire" style={{ left: `${wire(i + 1)}%` }} />
        ))}
        {[...SINGLE_INLAYS, 12].map((fret) => (
          <i key={fret} className={fret === 12 ? "neck-inlay double" : "neck-inlay"} style={{ left: `${center(fret)}%` }} />
        ))}
        {marks.map(({ note, kind }) => (
          <i key={`${kind}${note.id}`} className={kind} style={{ left: `${center(note.fret + (kind === "neck-now" && note.slideTo !== null ? slide : 0))}%`, top: `${((note.string.row + 0.5) / 6) * 100}%` }} />
        ))}
        <i
          className="neck-window"
          data-testid="neck-window"
          data-first={step.firstFret}
          style={{ left: `${wire(last)}%`, right: `${100 - wire(step.firstFret - 1)}%` }}
        />
      </div>
    </div>
  );
}
