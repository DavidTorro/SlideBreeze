import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startAnimations } from "../src/runtime/animations.ts";
import { customFrames } from "../src/runtime/custom.ts";
import { createDeck } from "../src/runtime/deck.ts";
import { EASING } from "../src/runtime/motion.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { planSlide } from "../src/runtime/plan.ts";
import { render } from "../src/runtime/render.ts";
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

describe("custom animations", () => {
  it("turns the example of §11.1 into the expected Web Animations frames", () => {
    expect(customFrames({ from: { opacity: 0, rotate: -8, scale: 1.2 }, duration: 800 })).toEqual([
      { offset: 0, opacity: 0, transform: "scale(1.2) rotate(-8deg)" },
    ]);
  });

  it("maps x, y and blur to transform and filter, and nothing else", () => {
    expect(customFrames({ from: { x: -40, y: 20, blur: 6 } })).toEqual([
      { offset: 0, transform: "translate(-40px, 20px)", filter: "blur(6px)" },
    ]);
    expect(customFrames({ from: { y: 30 } })).toEqual([
      { offset: 0, transform: "translate(0px, 30px)" },
    ]);
  });

  it("travels in the DOM as JSON and is planned like a preset", () => {
    const container = document.createElement("div");
    container.append(render(<h1 animate={{ from: { scale: 0.5 }, delay: 100 }}>Hi</h1>));
    expect(container.innerHTML).toBe(
      '<h1 data-animate="{&quot;from&quot;:{&quot;scale&quot;:0.5},&quot;delay&quot;:100}">Hi</h1>',
    );
    expect(planSlide(container)[0]?.animation).toEqual({
      custom: { from: { scale: 0.5 }, delay: 100 },
    });
  });

  it("plays with its own duration, easing and delay, added to the stagger", () => {
    const slide = defineSlide(() => (
      <ul stagger={80}>
        <li animate="fade">a</li>
        <li animate={{ from: { opacity: 0, x: 10 }, duration: 800, delay: 20, easing: "linear" }}>
          b
        </li>
      </ul>
    ));
    const canvas = document.createElement("div");
    document.body.append(canvas);
    const text = { file: "t.yaml", data: {} };
    const deck = createDeck(
      canvas,
      [
        { id: "x", dir: "slides/x", module: { default: defineSlide(() => "x") }, text },
        { id: "y", dir: "slides/y", module: { default: slide }, text },
      ],
      { lang: "en" },
    );
    const navigator = createNavigator(deck);
    startAnimations(deck, navigator);
    navigator.next();
    expect(fake.inSlides()[1]?.keyframes).toEqual([
      { offset: 0, opacity: 0, transform: "translate(10px, 0px)" },
    ]);
    expect(fake.inSlides()[1]?.options).toMatchObject({
      duration: 800,
      delay: 100,
      easing: "linear",
    });
    expect(fake.inSlides()[0]?.options.easing).toBe(EASING);
  });

  it("refuses keys that are not cheap to animate, in the editor and when rendered", () => {
    // @ts-expect-error: `width` is not a key of `from` (spec §11.3).
    const tree = <div animate={{ from: { width: 10 } }} />;
    expect(() => render(tree)).toThrow(
      "`animate` on <div>: `width` cannot be animated. Use opacity, x, y, scale, rotate, blur",
    );
  });

  it("explains every other mistake", () => {
    const cases: [unknown, string][] = [
      [{ duration: 300 }, "needs `from`"],
      [{ from: { opacity: "0" } }, "`from.opacity` must be a number"],
      [{ from: {}, duration: -1 }, "`duration` must be a number of ms"],
      [{ from: {}, speed: 2 }, "unknown option `speed`"],
      [{ from: {}, easing: "" }, "`easing` must be a CSS easing"],
    ];
    for (const [value, message] of cases) {
      expect(() => render(<p animate={value as never} />)).toThrow(message);
    }
  });
});
