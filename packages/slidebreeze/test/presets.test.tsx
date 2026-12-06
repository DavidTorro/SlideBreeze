import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startAnimations } from "../src/runtime/animations.ts";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { planSlide } from "../src/runtime/plan.ts";
import { BASIC_PRESETS, PRESET_FRAMES, PRESETS, suggestPreset } from "../src/runtime/presets.ts";
import { render } from "../src/runtime/render.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

const source = (id: string, render: () => unknown): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  module: { default: defineSlide(render as () => never) },
  text: { file: `slides/${id}/text.yaml`, data: {} },
});

let fake: FakeAnimations;
beforeEach(() => {
  fake = installFakeAnimations();
});
afterEach(() => {
  fake.restore();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function deckOf(slides: DeckSlide[]) {
  const canvas = document.createElement("div");
  document.body.replaceChildren(canvas);
  const deck = createDeck(canvas, slides, { lang: "en" });
  const navigator = createNavigator(deck);
  const animations = startAnimations(deck, navigator);
  return { deck, navigator, animations };
}

const animated = () => fake.inSlides().map((call) => call.element.textContent);

describe("the basic catalogue", () => {
  it("has the eight presets of the spec", () => {
    expect([...BASIC_PRESETS]).toEqual([
      "fade",
      "fade-up",
      "fade-down",
      "fade-left",
      "fade-right",
      "zoom",
      "blur",
      "pop",
    ]);
  });

  it("only animates transform, opacity and filter, and ends on the element's own styles", () => {
    for (const name of BASIC_PRESETS) {
      const frames = PRESET_FRAMES[name];
      expect(frames[0]?.offset, name).toBe(0);
      // No frame at offset 1: the end is whatever the slide designed.
      expect(frames.some((frame) => frame.offset === 1)).toBe(false);
      for (const frame of frames) {
        for (const property of Object.keys(frame)) {
          expect(["offset", "opacity", "transform", "filter"], `${name}: ${property}`).toContain(
            property,
          );
        }
      }
    }
  });

  it("starts every preset hidden", () => {
    for (const name of BASIC_PRESETS) expect(PRESET_FRAMES[name][0]?.opacity, name).toBe(0);
  });
});

describe("animate says how, step says when", () => {
  const slides = () => [
    source("a", () => (
      <section>
        <h1 animate="fade-up">Title</h1>
        <p>Still</p>
        <p step={1} animate="zoom">
          Zoom <span animate="blur">inside</span>
        </p>
        <p step={2}>Plain step</p>
      </section>
    )),
    source("b", () => <h2 animate="pop">B</h2>),
  ];

  it("plans each element with its trigger, and a fade for a step without animate", () => {
    const { deck } = deckOf(slides());
    const plan = planSlide(deck.slides[0] as HTMLElement).map((target) => ({
      text: target.element.textContent,
      preset: target.animation.preset,
      trigger: target.trigger,
    }));
    expect(plan).toEqual([
      { text: "Title", preset: "fade-up", trigger: 0 },
      { text: "Zoom inside", preset: "zoom", trigger: 1 },
      // Inside step 1: it can only be seen from then on.
      { text: "inside", preset: "blur", trigger: 1 },
      { text: "Plain step", preset: "fade", trigger: 2 },
    ]);
  });

  it("plays the step's animations when it is revealed, and nothing when it is hidden", () => {
    const { navigator } = deckOf(slides());
    navigator.next();
    expect(animated()).toEqual(["Zoom inside", "inside"]);
    expect(fake.inSlides()[0]?.keyframes).toEqual(PRESET_FRAMES.zoom);
    navigator.next();
    expect(animated()).toEqual(["Zoom inside", "inside", "Plain step"]);
    expect(fake.inSlides()[2]?.keyframes).toEqual(PRESET_FRAMES.fade);
    navigator.previous();
    expect(fake.inSlides()).toHaveLength(3);
  });

  it("plays the elements without a step when the slide is entered going forward", () => {
    const { navigator } = deckOf(slides());
    navigator.next();
    navigator.next();
    navigator.next();
    expect(animated().at(-1)).toBe("B");
    expect(fake.inSlides().at(-1)?.keyframes).toEqual(PRESET_FRAMES.pop);
  });

  it("animates nothing when going back to a slide: it appears complete", () => {
    const { navigator } = deckOf(slides());
    navigator.go({ slide: 1, step: 0 });
    const before = fake.inSlides().length;
    navigator.previous();
    expect(fake.inSlides()).toHaveLength(before);
  });

  it("starts each animation in the same task that reveals it, so it never flashes", () => {
    const { deck, navigator } = deckOf(slides());
    navigator.next();
    const step = deck.slides[0]?.querySelector<HTMLElement>("[data-step='1']");
    // Revealed and already animating from its first frame, before the browser can paint.
    expect(step?.style.visibility).toBe("");
    expect(fake.inSlides()[0]?.element).toBe(step);
    expect(fake.inSlides()[0]?.options.fill).toBe("backwards");
  });
});

describe("an animate name that does not exist", () => {
  it("is an error that suggests the closest preset", () => {
    expect(() => render(<h1 animate={"fadeup" as "fade"}>x</h1>)).toThrow(
      'Unknown animation `animate="fadeup"` on <h1>. Did you mean `fade-up`?',
    );
  });

  it("is shown in place of the slide, with the slide's file", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { deck } = deckOf([source("a", () => <h1 animate={"zom" as "zoom"}>x</h1>)]);
    expect(deck.slides[0]?.querySelector("[data-slidebreeze-error]")?.textContent).toMatch(
      /^slides\/a\/slide\.tsx: Unknown animation .*Did you mean `zoom`\?/,
    );
  });

  it("suggests nothing for a name far from every preset", () => {
    expect(suggestPreset("spin-around")).toBeUndefined();
    expect(suggestPreset("Fade")).toBe("fade");
    expect(PRESETS).toContain("fade-right");
  });
});
