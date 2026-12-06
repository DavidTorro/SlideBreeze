import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startAnimations } from "../src/runtime/animations.ts";
import { createDeck } from "../src/runtime/deck.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { GROW_FRAMES, PRESETS } from "../src/runtime/presets.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

let fake: FakeAnimations;
beforeEach(() => {
  fake = installFakeAnimations();
});
afterEach(() => {
  fake.restore();
  document.body.replaceChildren();
});

/** The properties whose value changes between frames. */
const moving = (frames: Keyframe[]): string[] =>
  [...new Set(frames.flatMap((frame) => Object.keys(frame)))].filter(
    (property) =>
      property !== "offset" &&
      new Set(frames.map((frame) => String(frame[property] ?? ""))).size > 1,
  );

describe("grow", () => {
  it("is in the catalogue with grow-x", () => {
    expect(PRESETS).toContain("grow");
    expect(PRESETS).toContain("grow-x");
  });

  it("grows upwards from the bottom, and grow-x rightwards from the left, only with transform", () => {
    expect(GROW_FRAMES.grow[0]).toMatchObject({
      transform: "scaleY(0)",
      transformOrigin: "50% 100%",
    });
    expect(GROW_FRAMES["grow-x"][0]).toMatchObject({
      transform: "scaleX(0)",
      transformOrigin: "0% 50%",
    });
    // The pivot holds still: transform is the only thing that moves.
    expect(moving(GROW_FRAMES.grow)).toEqual(["transform"]);
    expect(moving(GROW_FRAMES["grow-x"])).toEqual(["transform"]);
  });

  it("plays on bars, staggered like any preset", () => {
    const canvas = document.createElement("div");
    document.body.append(canvas);
    const text = { file: "t.yaml", data: {} };
    const deck = createDeck(
      canvas,
      [
        { id: "x", dir: "slides/x", module: { default: defineSlide(() => "start") }, text },
        {
          id: "y",
          dir: "slides/y",
          module: {
            default: defineSlide(() => (
              <div animate="grow" stagger={100}>
                <div class="h-40" />
                <div class="h-80" />
              </div>
            )),
          },
          text,
        },
      ],
      { lang: "en" },
    );
    const navigator = createNavigator(deck);
    startAnimations(deck, navigator);
    navigator.next();
    expect(fake.inSlides().map((call) => [call.keyframes, call.options.delay])).toEqual([
      [GROW_FRAMES.grow, 0],
      [GROW_FRAMES.grow, 100],
    ]);
  });
});
