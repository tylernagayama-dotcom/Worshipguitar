import { describe, expect, it } from "vitest";
import { echoSeconds, overdriveCurve } from "./tone";

describe("guitar tone", () => {
  it("keeps quiet notes at their level and rounds off loud ones", () => {
    const curve = overdriveCurve(4);
    const at = (x: number) => curve[Math.round(((x + 1) / 2) * 1024)]!;
    expect(at(0)).toBeCloseTo(0);
    expect(at(0.05) / 0.05).toBeGreaterThan(0.95);
    expect(at(1)).toBeLessThan(0.5);
    expect(at(-0.5)).toBeCloseTo(-at(0.5));
    // With grit, one side is squashed more than the other.
    const gritty = overdriveCurve(4, 0.25);
    expect(gritty.at(-1)!).toBeLessThan(-gritty[0]!);
  });

  it("echoes on the dotted eighth, following the speed", () => {
    expect(echoSeconds(90, 1)).toBeCloseTo(0.5);
    expect(echoSeconds(90, 0.5)).toBeCloseTo(1);
  });
});
