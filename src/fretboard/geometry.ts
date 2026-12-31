/** Where things sit on the teacher-view neck: nut on the right, low E on top. */
export const FRETS_SHOWN = 5;
export const FRETS_ON_NECK = 22;
export const SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];

export type Board = {
  /** Lowest fret in the window. The nut shows when this is 1. */
  firstFret: number;
  left: number;
  right: number;
  /** Height of the low E string. */
  top: number;
  rowGap: number;
  /** How far past the right edge an open-string dot sits. */
  openGap: number;
};

/** Distance from the nut to a fret wire, as a share of the string length. */
export const fromNut = (fret: number) => 1 - 2 ** (-fret / 12);

export function wireX(board: Board, fret: number): number {
  const start = fromNut(board.firstFret - 1);
  const end = fromNut(board.firstFret - 1 + FRETS_SHOWN);
  const share = (fromNut(fret) - start) / (end - start);
  return board.right - share * (board.right - board.left);
}

export function fretCenterX(board: Board, fret: number): number {
  return (wireX(board, fret - 1) + wireX(board, fret)) / 2;
}

export function rowY(board: Board, row: number): number {
  return board.top + row * board.rowGap;
}

export function dotPosition(board: Board, row: number, fret: number): { x: number; y: number } {
  return {
    x: fret === 0 ? board.right + board.openGap : fretCenterX(board, fret),
    y: rowY(board, row),
  };
}
