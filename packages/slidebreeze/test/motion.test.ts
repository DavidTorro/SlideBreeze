import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMotion, DURATION, EASING } from "../src/runtime/motion.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

let fake: FakeAnimations;
beforeEach(() => {
  fake = installFakeAnimations();
});
afterEach(() => fake.restore());

const element = () => document.createElement("div");

describe("createMotion", () => {
  it("plays with the common duration and easing, keeping the first frame during the delay", () => {
    const motion = createMotion(window);
    const group = element();
    motion.play(element(), [{ opacity: 0, offset: 0 }], { group, delay: 80 });
    expect(fake.calls[0]?.options).toEqual({
      duration: DURATION,
      delay: 80,
      easing: EASING,
      fill: "backwards",
    });
    expect(DURATION).toBeGreaterThanOrEqual(400);
    expect(DURATION).toBeLessThanOrEqual(600);
  });

  it("finish() makes every running animation jump to its end and runs its onEnd at once", () => {
    const motion = createMotion(window);
    const group = element();
    const onEnd = vi.fn();
    motion.play(element(), [], { group, onEnd });
    motion.play(element(), [], { group, onEnd });
    expect(motion.running).toBe(2);
    motion.finish();
    expect(fake.calls.map((call) => call.playState)).toEqual(["finished", "finished"]);
    expect(onEnd).toHaveBeenCalledTimes(2);
    expect(motion.running).toBe(0);
  });

  it("cancel(group) drops only the animations of that slide", () => {
    const motion = createMotion(window);
    const [a, b] = [element(), element()];
    motion.play(element(), [], { group: a });
    motion.play(element(), [], { group: b });
    motion.cancel(a);
    expect(fake.calls.map((call) => call.playState)).toEqual(["idle", "running"]);
    expect(motion.running).toBe(1);
  });

  it("forgets an animation that ends on its own, and runs its onEnd only once", () => {
    const motion = createMotion(window);
    const onEnd = vi.fn();
    motion.play(element(), [], { group: element(), onEnd });
    fake.endAll();
    motion.finish();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(motion.running).toBe(0);
  });

  it("leaves the element in its final state when the browser has no Web Animations", () => {
    fake.restore();
    const original = Element.prototype.animate;
    // @ts-expect-error: simulating a browser without the API.
    Element.prototype.animate = undefined;
    try {
      const onEnd = vi.fn();
      const motion = createMotion(window);
      expect(motion.play(element(), [], { group: element(), onEnd })).toBeUndefined();
      expect(onEnd).toHaveBeenCalledOnce();
    } finally {
      Element.prototype.animate = original;
    }
  });

  it("reads prefers-reduced-motion live", () => {
    let matches = false;
    const win = {
      matchMedia: () => ({
        get matches() {
          return matches;
        },
      }),
    } as unknown as Window;
    const motion = createMotion(win);
    expect(motion.reduced).toBe(false);
    matches = true;
    expect(motion.reduced).toBe(true);
  });
});
