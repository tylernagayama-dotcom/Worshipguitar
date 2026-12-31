import { describe, expect, it } from "vitest";
import { dotPosition, rowY, wireX, type Board } from "./geometry";

const board: Board = { firstFret: 1, left: 30, right: 930, top: 20, rowGap: 30, openGap: 24 };

describe("teacher-view geometry", () => {
  it("puts the nut on the right edge and fret 5 on the left edge", () => {
    expect(wireX(board, 0)).toBeCloseTo(930);
    expect(wireX(board, 5)).toBeCloseTo(30);
  });

  it("moves left as frets go up, with frets getting narrower", () => {
    const widths = [1, 2, 3, 4, 5].map((f) => wireX(board, f - 1) - wireX(board, f));
    for (const w of widths) expect(w).toBeGreaterThan(0);
    for (let i = 1; i < widths.length; i++) expect(widths[i]! / widths[i - 1]!).toBeCloseTo(2 ** (-1 / 12));
  });

  it("puts row 0 (low E) at the top", () => {
    expect(rowY(board, 0)).toBeLessThan(rowY(board, 5));
  });

  it("puts a dot midway between its two fret wires, on its string", () => {
    const { x, y } = dotPosition(board, 1, 4);
    expect(x).toBeCloseTo((wireX(board, 3) + wireX(board, 4)) / 2);
    expect(y).toBe(rowY(board, 1));
  });

  it("puts an open string just past the nut", () => {
    expect(dotPosition(board, 2, 0).x).toBe(954);
  });

  it("fills the same width when the window slides up the neck", () => {
    const high = { ...board, firstFret: 7 };
    expect(wireX(high, 6)).toBeCloseTo(930);
    expect(wireX(high, 11)).toBeCloseTo(30);
  });
});
