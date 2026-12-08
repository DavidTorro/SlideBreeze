import { describe, expect, it } from "vitest";
import {
  type Box,
  centerOf,
  checkBox,
  edgePath,
  place,
  regionOf,
  scaleBox,
  VisualError,
} from "../src/runtime/visuals/geometry.ts";

// Three nodes of the Radar workflow graph (examples/radar/components/workflow.tsx).
const MERGE: Box = Object.freeze({ x: 584, y: 245, w: 236, h: 150 });
const CHANGES: Box = Object.freeze({ x: 876, y: 245, w: 236, h: 150 });
const MODEL: Box = Object.freeze({ x: 1168, y: 245, w: 236, h: 150 });
const SOURCE_A: Box = Object.freeze({ x: 292, y: 60, w: 236, h: 150 });

describe("visual geometry", () => {
  it("frames several boxes with a margin, like Radar's focus frame", () => {
    expect(regionOf([MERGE, CHANGES, MODEL], 22)).toEqual({ x: 562, y: 223, w: 864, h: 194 });
    expect(regionOf([MERGE])).toEqual(MERGE);
  });

  it("scales and moves a box, and finds its centre", () => {
    const frame = regionOf([MERGE, CHANGES, MODEL], 22);
    expect(scaleBox(frame, 2, { x: -1140, y: -320 })).toEqual({ x: -16, y: 126, w: 1728, h: 388 });
    expect(scaleBox(frame, 0.5)).toEqual({ x: 281, y: 111.5, w: 432, h: 97 });
    expect(centerOf(frame)).toEqual({ x: 994, y: 320 });
  });

  it("joins the right edge of one box to the left edge of another with a curve", () => {
    expect(edgePath(MERGE, CHANGES)).toBe("M820 320 C848 320 848 320 876 320");
    expect(edgePath(SOURCE_A, MERGE)).toBe("M528 135 C556 135 556 320 584 320");
  });

  it("turns a box into absolute-position styles in canvas pixels", () => {
    expect(place(MERGE)).toEqual({ left: "584px", top: "245px", width: "236px", height: "150px" });
  });

  it("accepts empty boxes and a zero margin without producing NaN", () => {
    const dot: Box = { x: 10, y: 20, w: 0, h: 0 };
    expect(checkBox(dot)).toBe(dot);
    expect(regionOf([dot], 0)).toEqual(dot);
    expect(centerOf(dot)).toEqual({ x: 10, y: 20 });
    expect(edgePath(dot, dot)).toBe("M10 20 C10 20 10 20 10 20");
    expect(scaleBox(dot, 3)).toEqual({ x: 30, y: 60, w: 0, h: 0 });
  });

  it("rejects geometry that cannot be laid out, with a clear message", () => {
    const cases: [() => unknown, string][] = [
      [() => checkBox({ x: Number.NaN, y: 0, w: 1, h: 1 }), "`box.x` must be a finite number"],
      [() => checkBox({ x: 0, y: 0, w: -1, h: 1 }), "`box.w` must be a finite number of 0 or more"],
      [() => checkBox({ x: 0, y: 0, w: 1 } as Box), "`box.h` must be a finite number of 0 or more"],
      [() => scaleBox(MERGE, 0), "`scale` must be a finite number above 0, got 0."],
      [() => scaleBox(MERGE, 2, { x: Infinity, y: 0 }), "`offset.x` must be a finite number"],
      [() => regionOf([]), "regionOf needs at least one box."],
      [() => regionOf([MERGE], -4), "`margin` must be a finite number of 0 or more, got -4."],
      [() => regionOf([MERGE, { ...MODEL, y: Number.NaN }]), "`boxes[1].y` must be a finite"],
      [() => edgePath(MERGE, { ...CHANGES, w: Infinity }), "`to.w` must be a finite number"],
      [() => place({ ...MERGE, h: -2 }), "`box.h` must be a finite number of 0 or more, got -2."],
    ];
    for (const [call, message] of cases) {
      expect(call).toThrow(VisualError);
      expect(call).toThrow(message);
    }
  });
});
