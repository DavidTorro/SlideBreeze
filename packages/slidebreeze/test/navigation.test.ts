import { describe, expect, it } from "vitest";
import {
  clampPosition,
  isStepNumber,
  nextPosition,
  type Position,
  previousPosition,
  stepLevels,
} from "../src/runtime/navigation.ts";

const at = (slide: number, step: number): Position => ({ slide, step });

describe("stepLevels", () => {
  it("turns step numbers into the distinct steps of a slide, in order (gaps do not count)", () => {
    expect(stepLevels([1, 3, 3, 5])).toEqual([1, 3, 5]);
    expect(stepLevels([5, 1, 3])).toEqual([1, 3, 5]);
    expect(stepLevels([])).toEqual([]);
  });
});

describe("isStepNumber", () => {
  it.each([1, 2, 40])("accepts %s", (value) => {
    expect(isStepNumber(value)).toBe(true);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "2", null])("rejects %s", (value) => {
    expect(isStepNumber(value)).toBe(false);
  });
});

describe("next and previous", () => {
  // Three slides: two steps, no steps, one step.
  const steps = [2, 0, 1];
  const forward = [at(0, 0), at(0, 1), at(0, 2), at(1, 0), at(2, 0), at(2, 1)];

  it("walks the whole presentation forward, step by step and slide by slide", () => {
    const visited = [at(0, 0)];
    let position = at(0, 0);
    for (let i = 0; i < 10; i++) {
      position = nextPosition(position, steps);
      if (position.slide === visited.at(-1)?.slide && position.step === visited.at(-1)?.step) break;
      visited.push(position);
    }
    expect(visited).toEqual(forward);
  });

  it("does nothing at the last step of the last slide (no wrap-around)", () => {
    expect(nextPosition(at(2, 1), steps)).toEqual(at(2, 1));
  });

  it("enters the next slide with no step revealed", () => {
    expect(nextPosition(at(0, 2), steps)).toEqual(at(1, 0));
  });

  it("hides the last revealed step, then goes back to the previous slide complete", () => {
    expect(previousPosition(at(2, 1), steps)).toEqual(at(2, 0));
    expect(previousPosition(at(2, 0), steps)).toEqual(at(1, 0));
    expect(previousPosition(at(1, 0), steps)).toEqual(at(0, 2));
    expect(previousPosition(at(0, 2), steps)).toEqual(at(0, 1));
    expect(previousPosition(at(0, 1), steps)).toEqual(at(0, 0));
  });

  it("does nothing at the start of the first slide", () => {
    expect(previousPosition(at(0, 0), steps)).toEqual(at(0, 0));
  });

  it("walks backward from the end and always reaches each slide complete", () => {
    const visited = [at(2, 1)];
    let position = at(2, 1);
    for (let i = 0; i < 10; i++) {
      position = previousPosition(position, steps);
      if (position.slide === visited.at(-1)?.slide && position.step === visited.at(-1)?.step) break;
      visited.push(position);
    }
    expect(visited).toEqual([...forward].reverse());
    for (const [index, position] of visited.entries()) {
      const before = visited[index - 1];
      if (before && before.slide !== position.slide) {
        expect(position.step).toBe(steps[position.slide]);
      }
    }
  });

  it("handles a presentation with one slide and no steps", () => {
    expect(nextPosition(at(0, 0), [0])).toEqual(at(0, 0));
    expect(previousPosition(at(0, 0), [0])).toEqual(at(0, 0));
  });
});

describe("clampPosition", () => {
  const steps = [2, 0, 3];

  it("keeps a valid position", () => {
    expect(clampPosition(at(2, 3), steps)).toEqual(at(2, 3));
    expect(clampPosition(at(0, 0), steps)).toEqual(at(0, 0));
  });

  it("moves a position that does not exist to the nearest valid one", () => {
    expect(clampPosition(at(99, 0), steps)).toEqual(at(2, 0));
    expect(clampPosition(at(99, 99), steps)).toEqual(at(2, 3));
    expect(clampPosition(at(0, 9), steps)).toEqual(at(0, 2));
    expect(clampPosition(at(1, 4), steps)).toEqual(at(1, 0));
    expect(clampPosition(at(-3, -1), steps)).toEqual(at(0, 0));
  });

  it("treats numbers that are not whole positions as the start", () => {
    expect(clampPosition(at(Number.NaN, Number.NaN), steps)).toEqual(at(0, 0));
    expect(clampPosition(at(1.7, 0), steps)).toEqual(at(1, 0));
  });
});
