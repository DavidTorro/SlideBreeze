import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startAnimations } from "../src/runtime/animations.ts";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { REDUCED_DURATION, REDUCED_FRAMES } from "../src/runtime/motion.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { type Player, startPlayer } from "../src/runtime/player.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

let fake: FakeAnimations;
let player: Player | undefined;
const proto = (globalThis.SVGGeometryElement ?? SVGElement).prototype as unknown as {
  getTotalLength: (() => number) | undefined;
};
const getTotalLength = proto.getTotalLength;
beforeEach(() => {
  fake = installFakeAnimations();
  proto.getTotalLength = () => 100;
});
afterEach(() => {
  player?.destroy();
  player = undefined;
  fake.restore();
  proto.getTotalLength = getTotalLength;
  vi.restoreAllMocks();
  document.body.replaceChildren();
  history.replaceState(null, "", location.pathname);
});

const source = (id: string, render: () => unknown): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  module: { default: defineSlide(render as () => never) },
  text: { file: `slides/${id}/text.yaml`, data: {} },
});

/** A start slide, then one that uses every kind of animation, then a closing slide. */
const slides = (): DeckSlide[] => [
  source("start", () => <h1 animate="fade-up">Start</h1>),
  source("all", () => (
    <section>
      <h1 animate="zoom">Zoom</h1>
      <p animate={{ from: { x: -20, rotate: 4 }, delay: 50 }}>Custom</p>
      <svg animate="draw" aria-hidden="true">
        <path d="M0 0 L1 1" />
      </svg>
      <p animate="count">+12.500</p>
      <ul animate="grow" stagger={100}>
        <li>bar</li>
        <li>bar</li>
      </ul>
      <p step={1} animate="blur">
        Step
      </p>
    </section>
  )),
  source("end", () => <h1>End</h1>),
];

function deckOf() {
  const canvas = document.createElement("div");
  document.body.append(canvas);
  return createDeck(canvas, slides(), { lang: "es" });
}

describe("with prefers-reduced-motion: reduce", () => {
  beforeEach(() => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) => ({ matches: query.includes("reduce"), media: query }) as MediaQueryList,
    );
  });

  it("turns every animation into a short fade that moves only opacity", () => {
    const deck = deckOf();
    const navigator = createNavigator(deck);
    startAnimations(deck, navigator, { transitions: ["fade", "slide", "zoom"] });
    navigator.next();
    navigator.next();
    for (const call of fake.calls) {
      expect(call.options.duration).toBe(REDUCED_DURATION);
      for (const frame of call.keyframes) {
        expect(Object.keys(frame).filter((key) => key !== "offset")).toEqual(["opacity"]);
      }
    }
    // Each element once, stagger and custom delays kept; slide became a cross-fade.
    expect(fake.inSlides().map((call) => [call.element.localName, call.options.delay])).toEqual([
      ["h1", 0],
      ["p", 50],
      ["svg", 0],
      ["p", 0],
      ["li", 0],
      ["li", 100],
      ["p", 0],
    ]);
    expect(fake.inSlides()[0]?.keyframes).toEqual(REDUCED_FRAMES);
  });

  it("shows count already at its final value", () => {
    const deck = deckOf();
    const navigator = createNavigator(deck);
    startAnimations(deck, navigator);
    navigator.next();
    const count = deck.slides[1]?.querySelectorAll("p")[1];
    expect(count?.innerHTML).toBe("+12.500");
  });
});

describe("final state instead of an entrance", () => {
  it("jumping to a step past 0 shows the slide complete, with its transition", () => {
    const deck = deckOf();
    const navigator = createNavigator(deck);
    startAnimations(deck, navigator);
    navigator.go({ slide: 1, step: 1 });
    expect(fake.inSlides()).toEqual([]);
    expect(fake.calls.map((call) => call.element.getAttribute("data-slide"))).toEqual([
      "all",
      "start",
    ]);
  });

  it("jumping to the start of a slide (the overview) plays its entrance", () => {
    const deck = deckOf();
    const navigator = createNavigator(deck);
    startAnimations(deck, navigator);
    navigator.go({ slide: 1, step: 0 });
    expect(fake.inSlides().map((call) => call.element.textContent)).toContain("Zoom");
  });

  it("opening without a position plays the first slide's entrance, with no transition", () => {
    player = startPlayer(deckOf());
    expect(fake.calls.map((call) => call.element.textContent)).toEqual(["Start"]);
  });

  it("opening at a position in the address shows it in its final state", () => {
    history.replaceState(null, "", "#/2");
    player = startPlayer(deckOf());
    expect(fake.calls).toEqual([]);
    expect(player.navigator.position).toEqual({ slide: 1, step: 0 });
  });
});
