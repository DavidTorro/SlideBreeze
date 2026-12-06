import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startAnimations } from "../src/runtime/animations.ts";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { TRANSITIONS, type Transition, transitionFrames } from "../src/runtime/transitions.ts";
import { TRANSITIONS as SCHEMA_TRANSITIONS } from "../src/schema/presentation.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

let fake: FakeAnimations;
beforeEach(() => {
  fake = installFakeAnimations();
});
afterEach(() => {
  fake.restore();
  document.body.replaceChildren();
});

const source = (id: string): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  module: { default: defineSlide(() => <h1>{id}</h1>) },
  text: { file: `slides/${id}/text.yaml`, data: {} },
});

function play(transitions: Transition[]) {
  const canvas = document.createElement("div");
  document.body.append(canvas);
  const deck = createDeck(
    canvas,
    transitions.map((_, index) => source(String.fromCharCode(97 + index))),
    { lang: "en" },
  );
  const navigator = createNavigator(deck);
  startAnimations(deck, navigator, { transitions });
  const slideCalls = () =>
    fake.calls
      .filter((call) => call.element.hasAttribute("data-slide"))
      .map((call) => [call.element.getAttribute("data-slide"), call.keyframes]);
  return { deck, navigator, slideCalls };
}

describe("transitions between slides", () => {
  it("offers the same values as presentation.json", () => {
    expect([...TRANSITIONS]).toEqual([...SCHEMA_TRANSITIONS]);
  });

  it("only moves transform and opacity", () => {
    for (const transition of TRANSITIONS) {
      for (const forward of [true, false]) {
        const frames = transitionFrames(transition, forward);
        for (const frame of [...(frames?.entering ?? []), ...(frames?.leaving ?? [])]) {
          for (const property of Object.keys(frame)) {
            expect(["offset", "opacity", "transform"]).toContain(property);
          }
        }
      }
    }
    expect(transitionFrames("none", true)).toBeUndefined();
  });

  it("uses the transition of the slide being entered, with both slides visible meanwhile", () => {
    const { deck, navigator, slideCalls } = play(["fade", "zoom", "none"]);
    navigator.next();
    expect(slideCalls()).toEqual([
      ["b", transitionFrames("zoom", true)?.entering],
      ["a", transitionFrames("zoom", true)?.leaving],
    ]);
    const [a, b] = deck.slides as HTMLElement[];
    expect([a?.hidden, b?.hidden]).toEqual([false, false]);
    // The slide being entered is drawn above, and the one being left cannot be used.
    expect(b?.style.zIndex).toBe("1");
    expect(a?.hasAttribute("inert")).toBe(true);
    expect(fake.calls[1]?.options.fill).toBe("both");
  });

  it("ends with only one slide visible", () => {
    const { deck, navigator } = play(["fade", "fade"]);
    navigator.next();
    fake.endAll();
    const [a, b] = deck.slides as HTMLElement[];
    expect([a?.hidden, b?.hidden]).toEqual([true, false]);
    expect(b?.style.zIndex).toBe("");
    expect(a?.hasAttribute("inert")).toBe(false);
    expect(fake.running()).toEqual([]);
  });

  it("runs slide the other way when going back", () => {
    const { navigator, slideCalls } = play(["slide", "slide"]);
    navigator.next();
    navigator.previous();
    expect(slideCalls().slice(2)).toEqual([
      ["a", [{ offset: 0, transform: "translateX(-100%)" }]],
      ["b", [{ offset: 1, transform: "translateX(100%)" }]],
    ]);
  });

  it("plays nothing for none", () => {
    const { navigator, slideCalls } = play(["fade", "none"]);
    navigator.next();
    expect(slideCalls()).toEqual([]);
  });

  it("ends the running transition at once when someone navigates on", () => {
    const { deck, navigator } = play(["fade", "fade", "fade"]);
    navigator.next();
    navigator.next();
    const [a, b, c] = deck.slides as HTMLElement[];
    // a is gone; b is being left; c is coming in.
    expect([a?.hidden, b?.hidden, c?.hidden]).toEqual([true, false, false]);
    expect(fake.running()).toHaveLength(2);
    fake.endAll();
    expect([a?.hidden, b?.hidden, c?.hidden]).toEqual([true, true, false]);
  });

  it("keeps a slide visible when someone comes straight back to it", () => {
    const { deck, navigator } = play(["fade", "fade"]);
    navigator.next();
    navigator.previous();
    fake.endAll();
    const [a, b] = deck.slides as HTMLElement[];
    expect([a?.hidden, b?.hidden]).toEqual([false, true]);
  });
});
