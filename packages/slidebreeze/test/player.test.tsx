import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { type Player, type PlayerOptions, startPlayer } from "../src/runtime/player.ts";
import { defineSlide } from "../src/runtime/slide.ts";

const source = (id: string, render: () => unknown): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  module: { default: defineSlide(render as () => never) },
  text: { file: `slides/${id}/text.yaml`, data: {} },
});

/** Two slides with two steps each, then one without steps. */
const playerSlides = (): DeckSlide[] => [
  source("a", () => (
    <section>
      <h1>A</h1>
      <p step={1}>a1</p>
      <p step={2}>a2</p>
    </section>
  )),
  source("b", () => (
    <section>
      <h1>B</h1>
      <p step={1}>b1</p>
      <p step={2}>b2</p>
    </section>
  )),
  source("c", () => <h1>C</h1>),
];

let player: Player | undefined;

function play(options: PlayerOptions = {}, slides = playerSlides()) {
  const canvas = document.createElement("div");
  document.body.replaceChildren(canvas);
  const deck = createDeck(canvas, slides, { lang: "en" });
  player = startPlayer(deck, options);
  return { canvas, deck, player };
}

const press = (key: string, target: EventTarget = document.body): void => {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
};

afterEach(() => {
  player?.destroy();
  player = undefined;
  document.body.replaceChildren();
  vi.restoreAllMocks();
  // The player writes the position into the address; start every test without one.
  history.replaceState(null, "", location.pathname);
});

describe("startPlayer: controls", () => {
  it("disables the overview when index is false", () => {
    play({ index: false });
    press("h");
    expect(document.querySelector("[data-slidebreeze-overview]")).toBeNull();
  });

  it("moves forward with → and PageDown, back with ← and PageUp", () => {
    const { player } = play();
    press("ArrowRight");
    press("PageDown");
    press("ArrowRight");
    expect(player.navigator.position).toEqual({ slide: 1, step: 0 });
    press("ArrowLeft");
    expect(player.navigator.position).toEqual({ slide: 0, step: 2 });
    press("PageUp");
    expect(player.navigator.position).toEqual({ slide: 0, step: 1 });
  });

  it("toggles fullscreen with F and survives a browser that refuses it", () => {
    const request = vi.fn(() => Promise.reject(new Error("denied")));
    document.documentElement.requestFullscreen = request;
    const { player } = play();
    press("f");
    expect(request).toHaveBeenCalledOnce();
    expect(player.navigator.position).toEqual({ slide: 0, step: 0 });
  });

  it("re-reads the steps of a slide after a hot update", () => {
    const { player, deck } = play();
    player.update(0, { module: { default: defineSlide(() => <p step={1}>only</p>) } });
    expect(deck.slides[0]?.textContent).toBe("only");
    expect(player.navigator.steps).toEqual([1, 2, 0]);
  });

  it("moves with clicks on either half of the window, but not on a link", () => {
    const { player, deck } = play();
    const click = (x: number, target: Element = document.body) =>
      target.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: x }));
    click(window.innerWidth - 5);
    expect(player.navigator.position).toEqual({ slide: 0, step: 1 });
    click(5);
    expect(player.navigator.position).toEqual({ slide: 0, step: 0 });
    const link = document.createElement("a");
    link.href = "#somewhere";
    deck.slides[0]?.append(link);
    click(window.innerWidth - 5, link);
    expect(player.navigator.position).toEqual({ slide: 0, step: 0 });
  });

  it("stops listening when destroyed", () => {
    const { player } = play();
    player.destroy();
    press("ArrowRight");
    expect(player.navigator.position).toEqual({ slide: 0, step: 0 });
  });
});

describe("startPlayer: progress bar", () => {
  const bar = () => document.querySelector<HTMLElement>("[data-slidebreeze-progress]");
  const fill = () => bar()?.firstElementChild as HTMLElement | null;

  it("adds no bar unless asked to", () => {
    play();
    expect(bar()).toBeNull();
  });

  it("adds a thin bar at the bottom of the canvas that grows slide by slide", () => {
    const { canvas, player } = play({ progress: true });
    expect(bar()?.parentElement).toBe(canvas);
    expect(bar()?.style.bottom).toBe("0px");
    expect(bar()?.style.height).toBe("6px");
    expect(bar()?.style.pointerEvents).toBe("none");
    expect(fill()?.style.transform).toBe(`scaleX(${1 / 3})`);
    player.navigator.next();
    expect(fill()?.style.transform).toBe(`scaleX(${1 / 3})`);
    player.navigator.go({ slide: 1, step: 0 });
    expect(fill()?.style.transform).toBe(`scaleX(${2 / 3})`);
    player.navigator.go({ slide: 2, step: 0 });
    expect(fill()?.style.transform).toBe("scaleX(1)");
  });

  it("removes the bar when the player is destroyed", () => {
    const { player } = play({ progress: true });
    player.destroy();
    expect(bar()).toBeNull();
  });
});
