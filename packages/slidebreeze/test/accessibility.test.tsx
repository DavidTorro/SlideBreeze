import { afterEach, describe, expect, it } from "vitest";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { defineSlide } from "../src/runtime/slide.ts";

/**
 * Accessibility of the playing deck (a11y-performance S3, S4; spec §18): named slides, the
 * announcement of each slide change and where the focus goes when its slide is left.
 */

const source = (id: string, render: () => unknown): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  module: { default: defineSlide(render as () => never) },
  text: { file: `slides/${id}/text.yaml`, data: {} },
});

// intro: a link and one step · data: a heading inside a box, a link · end: no heading at all.
const slides = (): DeckSlide[] => [
  source("intro", () => (
    <section>
      <h1>Hello</h1>
      <a href="#more">More</a>
      <p step={1}>Later</p>
    </section>
  )),
  source("data", () => (
    <section>
      <div>
        <h2>
          The <em>numbers</em>
        </h2>
      </div>
      <a href="#data">Data</a>
    </section>
  )),
  source("end", () => <p>Thanks</p>),
];

/** A stage like the runtime's: a container in the page holding the canvas. */
const setup = () => {
  const stage = document.createElement("div");
  const canvas = document.createElement("div");
  stage.append(canvas);
  document.body.append(stage);
  const deck = createDeck(canvas, slides(), { lang: "en" });
  const navigator = createNavigator(deck);
  const announcer = stage.querySelector<HTMLElement>('[role="status"]');
  return { stage, canvas, deck, navigator, announcer };
};

afterEach(() => {
  document.body.replaceChildren();
});

describe("named slides (S4)", () => {
  it('exposes each slide as a group named "n / total", without words', () => {
    const { deck } = setup();
    expect(deck.slides.map((slide) => slide.getAttribute("role"))).toEqual([
      "group",
      "group",
      "group",
    ]);
    expect(deck.slides.map((slide) => slide.getAttribute("aria-label"))).toEqual([
      "1 / 3",
      "2 / 3",
      "3 / 3",
    ]);
  });

  it("keeps the canvas for the slides alone: the announcer lives next to it", () => {
    const { canvas, deck, announcer } = setup();
    expect([...canvas.children]).toEqual(deck.slides);
    expect(announcer?.previousElementSibling).toBe(canvas);
  });
});

describe("the announcement of a slide change (S4)", () => {
  it("announces the number and the first heading of the slide entered", () => {
    const { navigator, announcer } = setup();
    expect(announcer?.textContent).toBe("");
    navigator.next(); // the step of intro
    navigator.next();
    expect(announcer?.textContent).toBe("2 / 3: The numbers");
    navigator.previous();
    expect(announcer?.textContent).toBe("1 / 3: Hello");
  });

  it("announces only the number of a slide without a heading", () => {
    const { navigator, announcer } = setup();
    navigator.go({ slide: 2, step: 0 });
    expect(announcer?.textContent).toBe("3 / 3");
  });

  it("does not announce again when a step is revealed or hidden", async () => {
    const { navigator, announcer } = setup();
    const changes: MutationRecord[] = [];
    const observer = new MutationObserver((records) => changes.push(...records));
    observer.observe(announcer as HTMLElement, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    navigator.next();
    navigator.previous();
    navigator.go({ slide: 0, step: 1 });
    await Promise.resolve();
    observer.disconnect();
    expect(changes).toEqual([]);
    expect(announcer?.textContent).toBe("");
  });

  it("is visually hidden but read by screen readers: a polite status, not aria-hidden", () => {
    const { announcer } = setup();
    expect(announcer?.getAttribute("aria-hidden")).toBeNull();
    expect(announcer?.hidden).toBe(false);
    // Out of the flow and clipped to nothing.
    expect(announcer?.style.position).toBe("absolute");
    expect(announcer?.style.getPropertyValue("clip-path")).toBe("inset(50%)");
  });
});

describe("focus when a slide is left (S3)", () => {
  it("moves the focus from a control of the slide that is left to the canvas", () => {
    const { canvas, deck, navigator } = setup();
    deck.slides[0]?.querySelector("a")?.focus();
    expect(document.activeElement?.textContent).toBe("More");
    navigator.go({ slide: 1, step: 0 });
    expect(document.activeElement).toBe(canvas);
    // Focusable from code only: Tab never stops on the canvas itself.
    expect(canvas.tabIndex).toBe(-1);
  });

  it("leaves the focus alone when it is not in the slide that is left", () => {
    const { deck, navigator } = setup();
    // A step of the same slide keeps the focus where it is.
    deck.slides[0]?.querySelector("a")?.focus();
    navigator.next();
    expect(navigator.position).toEqual({ slide: 0, step: 1 });
    expect(document.activeElement?.textContent).toBe("More");
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    navigator.go({ slide: 1, step: 0 });
    expect(document.activeElement).toBe(outside);
  });
});
