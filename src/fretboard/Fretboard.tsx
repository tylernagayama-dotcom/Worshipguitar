import { useLayoutEffect, useRef, useState } from "react";
import type { SoundingNote } from "../music/notes";
import { STRINGS } from "../music/strings";
import { dotPosition, FRETS_SHOWN, fretCenterX, rowY, wireX, type Board } from "./geometry";

const SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
const HEIGHT = 226;
const DOT = 14;

export function Fretboard({ notes, firstFret = 1 }: { notes: SoundingNote[]; firstFret?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(992);

  // Draw at the real width, so text and dots keep their size on a phone.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const board: Board = { firstFret, left: 26, right: width - 40, top: 48, rowGap: 30, openGap: 24 };
  const neckTop = board.top - 15;
  const neckBottom = rowY(board, 5) + 15;
  const middle = (neckTop + neckBottom) / 2;
  const frets = Array.from({ length: FRETS_SHOWN }, (_, i) => firstFret + i);

  return (
    <div ref={box} className="fretboard">
      <svg width={width} height={HEIGHT} role="img" aria-label="Guitar neck, seen facing the player">
        <rect className="neck" x={board.left} y={neckTop} width={board.right - board.left} height={neckBottom - neckTop} />

        {frets.map((fret) => (
          <g key={fret}>
            <text className="fret-number" x={fretCenterX(board, fret)} y={20} textAnchor="middle">
              {fret}
            </text>
            <line className="wire" x1={wireX(board, fret)} x2={wireX(board, fret)} y1={neckTop} y2={neckBottom} />
            {SINGLE_INLAYS.includes(fret) && <circle className="inlay" cx={fretCenterX(board, fret)} cy={middle} r={5} />}
            {fret === 12 &&
              [1, 3].map((row) => (
                <circle key={row} className="inlay" cx={fretCenterX(board, fret)} cy={rowY(board, row + 0.5)} r={5} />
              ))}
          </g>
        ))}

        {firstFret === 1 && (
          <rect className="nut" data-testid="nut" x={board.right - 3} y={neckTop} width={7} height={neckBottom - neckTop} />
        )}

        {STRINGS.map((string) => (
          <g key={string.row}>
            <text className="string-name" data-testid="string-name" x={8} y={rowY(board, string.row) + 5} textAnchor="middle">
              {string.label}
            </text>
            <line
              className="string"
              x1={board.left}
              x2={board.right}
              y1={rowY(board, string.row)}
              y2={rowY(board, string.row)}
              strokeWidth={3.5 - string.row * 0.5}
            />
          </g>
        ))}

        {notes.map((note) => {
          const { x, y } = dotPosition(board, note.string.row, note.fret);
          return (
            <g
              key={note.id}
              className="dot"
              data-testid="dot"
              data-note={note.id}
              data-row={note.string.row}
              data-fret={note.fret}
            >
              <circle cx={x} cy={y} r={DOT} />
              <text x={x} y={y + 5} textAnchor="middle">
                {note.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
