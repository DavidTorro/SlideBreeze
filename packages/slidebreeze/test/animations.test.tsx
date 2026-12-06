import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { finalState, startAnimations } from "../src/runtime/animations.ts";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { type Player, startPlayer } from "../src/runtime/player.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

const source = (id: string, render: () => unknown): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  module: { default: defineSlide(render as () => never) },
  text: { file: `slides/${id}/text.yaml`, data: {} },
});

const slides = (): DeckSlide[] => [
  source("a", () => (
    <section>
      <h1>A</h1>
      <p step={1}>a1</p>
    </section>
  )),
  source("b", () => <h1>B</h1>),
];

let fake: FakeAnimations;
let player: Player | undefined;
beforeEach(() => {
  fake = installFakeAnimations();
});
afterEach(() => {
  player?.destroy();
  player = undefined;
  fake.restore();
  document.body.replaceChildren();
  history.replaceState(null, "", location.pathname);
});

function deckOf(list = slides()) {
  const canvas = document.createElement("div");
  document.body.replaceChildren(canvas);
  return createDeck(canvas, list, { lang: "en" });
}

describe("startAnimations: the engine follows the navigation", () => {
  it("makes whatever is running jump to its end on every move", () => {
    const deck = deckOf();
    const navigator = createNavigator(deck);
    const animations = startAnimations(deck, navigator);
    const h1 = deck.slides[0]?.querySelector("h1") as Element;
    animations.motion.play(h1, [{ opacity: 0, offset: 0 }], { group: deck.slides[0] as Element });
    navigator.next();
    expect(fake.calls[0]?.playState).toBe("finished");
    // Only the step that was just revealed is moving.
    expect(fake.running().map((call) => call.element.textContent)).toEqual(["a1"]);
    animations.destroy();
  });

  it("drops the animations of a slide that is rendered again, and keeps the others", () => {
    const deck = deckOf();
    const animations = startAnimations(deck, createNavigator(deck));
    const [a, b] = deck.slides as HTMLElement[];
    animations.motion.play(a as Element, [], { group: a as Element });
    animations.motion.play(b as Element, [], { group: b as Element });
    animations.refresh(0);
    expect(fake.calls.map((call) => call.playState)).toEqual(["idle", "running"]);
    animations.destroy();
    expect(animations.motion.running).toBe(0);
  });

  it("finishes every animation before the overview copies the slides", () => {
    player = startPlayer(deckOf());
    const container = document.querySelector("[data-slide]") as Element;
    player.animations.motion.play(container, [], { group: container });
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "h", bubbles: true }));
    expect(fake.calls[0]?.playState).toBe("finished");
  });
});

describe("finalState", () => {
  it("copies a slide with every step revealed and no media playing on its own", () => {
    const deck = deckOf([
      source("a", () => (
        <section>
          <p step={1}>one</p>
          {/* biome-ignore lint/a11y/useMediaCaption: test fixture. */}
          <video autoplay />
        </section>
      )),
    ]);
    createNavigator(deck);
    const container = deck.slides[0] as HTMLElement;
    container.hidden = true;
    const copy = finalState(container);
    expect(copy.hidden).toBe(false);
    expect(copy.querySelector<HTMLElement>("[data-step]")?.style.visibility).toBe("");
    expect(copy.querySelector("video")?.hasAttribute("autoplay")).toBe(false);
    // The slide itself is untouched.
    expect(container.querySelector<HTMLElement>("[data-step]")?.style.visibility).toBe("hidden");
  });
});
