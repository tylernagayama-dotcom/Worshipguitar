import { describe, expect, it } from "vitest";
import { tempoReducer, type Tempo, type TempoAction } from "./trainer";

const run = (...actions: TempoAction[]) =>
  actions.reduce(tempoReducer, { speed: 1, training: false, loops: 0 } satisfies Tempo as Tempo);
const loop: TempoAction = { type: "loopFinished" };
const start: TempoAction = { type: "train", on: true };

describe("speed trainer", () => {
  it("starts at the slowest speed and rises one step after three loops", () => {
    expect(run(start).speed).toBe(0.5);
    expect(run(start, loop, loop).speed).toBe(0.5);
    expect(run(start, loop, loop, loop)).toEqual({ speed: 0.75, training: true, loops: 0 });
  });

  it("stops rising at full speed", () => {
    expect(run(start, ...Array<TempoAction>(20).fill(loop))).toEqual({ speed: 1, training: true, loops: 0 });
  });

  it("holds the speed for three more loops after Not yet", () => {
    const held = [start, loop, loop, { type: "hold" }, loop, loop] satisfies TempoAction[];
    expect(run(...held).speed).toBe(0.5);
    expect(run(...held, loop).speed).toBe(0.75);
  });

  it("ignores loops while it is off", () => {
    expect(run({ type: "speed", speed: 0.75 }, loop, loop, loop).speed).toBe(0.75);
  });
});
