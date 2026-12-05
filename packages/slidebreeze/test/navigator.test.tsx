import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { createNavigator, type NavigationEvent } from "../src/runtime/navigator.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { collectSteps } from "../src/runtime/steps.ts";

const source = (id: string, render: () => unknown): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  module: { default: defineSlide(render as () => never) },
  text: { file: `slides/${id}/text.yaml`, data: {} },
});

// Slide a: steps 1, 3, 3 and 5 (three steps). Slide b: none. Slide c: one step, nested in a box.
const slides = (): DeckSlide[] => [
  source("a", () => (
    <section>
      <h1>Always</h1>
      <p step={1}>one</p>
      <p step={3}>three</p>
      <p step={3}>three again</p>
      <p step={5}>five</p>
    </section>
  )),
  source("b", () => <h1>No steps</h1>),
  source("c", () => (
    <div>
      <span step={2}>two</span>
    </div>
  )),
];

const setup = () => {
  const canvas = document.createElement("div");
  const deck = createDeck(canvas, slides(), { lang: "en" });
  const navigator = createNavigator(deck);
  const events: NavigationEvent[] = [];
  navigator.on((event) => events.push(event));
  return { deck, navigator, events };
};

/** Text of the step elements that can be seen in a slide container. */
const shown = (container: HTMLElement | undefined): string[] =>
  [...(container?.querySelectorAll<HTMLElement>("[data-step]") ?? [])]
    .filter((element) => element.style.visibility !== "hidden")
    .map((element) => element.textContent ?? "");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("steps in the DOM", () => {
  it("finds the steps of a slide: distinct numbers in order", () => {
    const { deck } = setup();
    const steps = collectSteps(deck.slides[0] as HTMLElement);
    expect(steps.levels).toEqual([1, 3, 5]);
    expect(steps.elements.get(3)?.map((element) => element.textContent)).toEqual([
      "three",
      "three again",
    ]);
    expect(collectSteps(deck.slides[1] as HTMLElement).levels).toEqual([]);
  });

  it.each([0, 1.5, -2])("shows an error naming the slide file for step={%s}", (step) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const canvas = document.createElement("div");
    const deck = createDeck(canvas, [source("bad", () => <p step={step}>x</p>)], { lang: "en" });
    expect(deck.slides[0]?.querySelector("[data-slidebreeze-error]")?.textContent).toBe(
      `slides/bad/slide.tsx: \`step={${step}}\` on <p> must be a whole number above 0, like step={1}.`,
    );
  });

  it("hides steps without taking them out of the layout", () => {
    const { deck } = setup();
    const five = deck.slides[0]?.querySelector<HTMLElement>('[data-step="5"]');
    expect(five?.style.visibility).toBe("hidden");
    expect(five?.style.display).toBe("");
    expect(shown(deck.slides[0])).toEqual([]);
  });
});

describe("createNavigator", () => {
  it("starts at the first slide with no step revealed", () => {
    const { navigator, deck } = setup();
    expect(navigator.position).toEqual({ slide: 0, step: 0 });
    expect(navigator.steps).toEqual([3, 0, 1]);
    expect(deck.current).toBe(0);
  });

  it("reveals steps with the same number together", () => {
    const { navigator, deck } = setup();
    navigator.next();
    expect(shown(deck.slides[0])).toEqual(["one"]);
    navigator.next();
    expect(shown(deck.slides[0])).toEqual(["one", "three", "three again"]);
    navigator.next();
    expect(shown(deck.slides[0])).toEqual(["one", "three", "three again", "five"]);
  });

  it("emits the expected events, in order, with their direction", () => {
    const { navigator, events, deck } = setup();
    for (let i = 0; i < 6; i++) navigator.next();
    navigator.previous();
    navigator.previous();
    navigator.previous();
    const summary = events.map((event) =>
      event.type === "slide"
        ? `slide ${event.slide}/${event.step} ${event.direction}`
        : `step ${event.number} ${event.revealed ? "shown" : "hidden"} ${event.direction}`,
    );
    expect(summary).toEqual([
      "step 1 shown forward",
      "step 3 shown forward",
      "step 5 shown forward",
      "slide 1/0 forward",
      "slide 2/0 forward",
      "step 2 shown forward",
      "step 2 hidden backward",
      "slide 1/0 backward",
      "slide 0/3 backward",
    ]);
    const step = events[1];
    expect(step?.type === "step" && step.elements.map((element) => element.textContent)).toEqual([
      "three",
      "three again",
    ]);
    const slide = events[3];
    expect(slide?.type === "slide" && slide.container).toBe(deck.slides[1]);
    expect(slide?.type === "slide" && slide.from).toEqual({ slide: 0, step: 3 });
  });

  it("goes back to the previous slide complete", () => {
    const { navigator, deck } = setup();
    navigator.go({ slide: 1, step: 0 });
    navigator.previous();
    expect(navigator.position).toEqual({ slide: 0, step: 3 });
    expect(deck.current).toBe(0);
    expect(shown(deck.slides[0])).toHaveLength(4);
  });

  it("enters the next slide with no step revealed, even after visiting it complete", () => {
    const { navigator, deck } = setup();
    navigator.go({ slide: 2, step: 1 });
    navigator.go({ slide: 1, step: 0 });
    navigator.next();
    expect(navigator.position).toEqual({ slide: 2, step: 0 });
    expect(shown(deck.slides[2])).toEqual([]);
  });

  it("jumps to a position in its final state, clamped, with one event", () => {
    const { navigator, events, deck } = setup();
    navigator.go({ slide: 99, step: 99 });
    expect(navigator.position).toEqual({ slide: 2, step: 1 });
    expect(deck.current).toBe(2);
    expect(shown(deck.slides[2])).toEqual(["two"]);
    expect(events).toEqual([
      expect.objectContaining({ type: "slide", slide: 2, step: 1, direction: "jump" }),
    ]);
    navigator.go({ slide: 2, step: 1 });
    expect(events).toHaveLength(1);
  });

  it("does nothing and emits nothing at either end", () => {
    const { navigator, events } = setup();
    navigator.previous();
    navigator.go({ slide: 2, step: 1 });
    events.length = 0;
    navigator.next();
    expect(events).toEqual([]);
    expect(navigator.position).toEqual({ slide: 2, step: 1 });
  });

  it("applies every press at once: no queue", () => {
    const { navigator } = setup();
    navigator.next();
    navigator.next();
    navigator.next();
    navigator.next();
    expect(navigator.position).toEqual({ slide: 1, step: 0 });
  });

  it("stops sending events to a listener that unsubscribes", () => {
    const { navigator, events } = setup();
    const other: NavigationEvent[] = [];
    const off = navigator.on((event) => other.push(event));
    navigator.next();
    off();
    navigator.next();
    expect(other).toHaveLength(1);
    expect(events).toHaveLength(2);
  });

  it("reads the steps again after a hot update and keeps a valid position", () => {
    const { navigator, deck } = setup();
    navigator.go({ slide: 0, step: 3 });
    deck.update(0, { module: { default: defineSlide(() => <p step={1}>only</p>) } });
    navigator.refresh(0);
    expect(navigator.steps).toEqual([1, 0, 1]);
    expect(navigator.position).toEqual({ slide: 0, step: 1 });
    expect(shown(deck.slides[0])).toEqual(["only"]);
  });

  it("adds no visible control to the slides (spec §10.2)", () => {
    const { deck } = setup();
    const canvas = deck.slides[0]?.parentElement;
    expect(canvas?.children).toHaveLength(3);
    expect(canvas?.querySelector("button")).toBeNull();
  });
});
