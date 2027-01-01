import { expect, it } from "vitest";
import { loudness, NORMAL_VOLUME } from "./volume";

it("leaves the guitar as it was in the middle, silent at 0 and 4 times up at full", () => {
  expect([0, NORMAL_VOLUME, 1].map(loudness)).toEqual([0, 1, 4]);
});
