import { describe, expect, it } from "vitest";
import {
  DRAG_THRESHOLD_PX,
  clampOrbPosition,
  exceededDragThreshold,
} from "../../src/orb/orb-controller";

describe("orb-controller helpers", () => {
  it("clamps orb positions within screen bounds", () => {
    expect(clampOrbPosition({ x: -40, y: 1200 }, { maxX: 1800, maxY: 1000 })).toEqual({
      x: 0,
      y: 1000,
    });
    expect(clampOrbPosition({ x: 320.6, y: 140.2 }, { maxX: 1800, maxY: 1000 })).toEqual({
      x: 321,
      y: 140,
    });
  });

  it("distinguishes clicks from drags using the threshold", () => {
    expect(exceededDragThreshold(100, 100, 101, 102)).toBe(false);
    expect(exceededDragThreshold(100, 100, 100 + DRAG_THRESHOLD_PX, 100)).toBe(true);
  });
});
