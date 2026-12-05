import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatAddress, parseAddress } from "../src/runtime/address.ts";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { type Player, startPlayer } from "../src/runtime/player.ts";
import { defineSlide } from "../src/runtime/slide.ts";

describe("parseAddress", () => {
  it.each([
    ["#/3/2", { slide: 2, step: 2 }],
    ["#/3", { slide: 2, step: 0 }],
    ["#/3/0", { slide: 2, step: 0 }],
    ["#/1/", { slide: 0, step: 0 }],
    ["#/99/99", { slide: 98, step: 99 }],
  ])("reads %s (slides count from 1, the step is how many are revealed)", (hash, position) => {
    expect(parseAddress(hash)).toEqual(position);
  });

  it.each(["", "#", "#/", "#intro", "#/x", "#/2/b", "#/2/1/4", "#/-1", "#/1.5"])(
    "does not understand %j",
    (hash) => {
      expect(parseAddress(hash)).toBeNull();
    },
  );
});

describe("formatAddress", () => {
  it("writes the slide from 1 and leaves out step 0", () => {
    expect(formatAddress({ slide: 2, step: 2 })).toBe("#/3/2");
    expect(formatAddress({ slide: 0, step: 0 })).toBe("#/1");
  });
});

const source = (id: string, steps: number): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  module: {
    default: defineSlide(() =>
      Array.from({ length: steps }, (_, index) => <p step={index + 1}>{`${id}${index + 1}`}</p>),
    ),
  },
  text: { file: `slides/${id}/text.yaml`, data: {} },
});

let player: Player | undefined;

const play = () => {
  const canvas = document.createElement("div");
  document.body.replaceChildren(canvas);
  const deck = createDeck(canvas, [source("a", 2), source("b", 1), source("c", 0)], {
    lang: "en",
  });
  player = startPlayer(deck);
  return { deck, player };
};

const setHash = (hash: string, notify = false): void => {
  history.replaceState(null, "", hash === "" ? location.pathname : hash);
  if (notify) window.dispatchEvent(new HashChangeEvent("hashchange"));
};

const press = (key: string): void => {
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
};

beforeEach(() => {
  setHash("");
});

afterEach(() => {
  player?.destroy();
  player = undefined;
  vi.restoreAllMocks();
  setHash("");
});

describe("the position in the address", () => {
  it("opens at the position of the address, in its final state", () => {
    setHash("#/2/1");
    const { player, deck } = play();
    expect(player.navigator.position).toEqual({ slide: 1, step: 1 });
    expect(deck.current).toBe(1);
    expect(deck.slides[1]?.querySelector("p")?.style.visibility).toBe("");
  });

  it("moves a position that does not exist to the nearest valid one", () => {
    setHash("#/99/99");
    const { player } = play();
    expect(player.navigator.position).toEqual({ slide: 2, step: 0 });
    expect(location.hash).toBe("#/3");
  });

  it("opens the start when the address is not understood", () => {
    setHash("#intro");
    expect(play().player.navigator.position).toEqual({ slide: 0, step: 0 });
  });

  it("updates the address on every move without adding history entries", () => {
    const push = vi.spyOn(history, "pushState");
    const replace = vi.spyOn(history, "replaceState");
    play();
    press("ArrowRight");
    expect(location.hash).toBe("#/1/1");
    press("ArrowRight");
    press("ArrowRight");
    expect(location.hash).toBe("#/2");
    expect(push).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalled();
  });

  it("follows an address edited by hand", () => {
    const { player } = play();
    setHash("#/2/1", true);
    expect(player.navigator.position).toEqual({ slide: 1, step: 1 });
    setHash("#/3/5", true);
    expect(player.navigator.position).toEqual({ slide: 2, step: 0 });
    expect(location.hash).toBe("#/3");
  });

  it("keeps the position when the address changes to something else, like an anchor", () => {
    const { player } = play();
    press("ArrowRight");
    setHash("#notes", true);
    expect(player.navigator.position).toEqual({ slide: 0, step: 1 });
  });

  it("stops following the address when destroyed", () => {
    const { player } = play();
    player.destroy();
    setHash("#/2", true);
    expect(player.navigator.position).toEqual({ slide: 0, step: 0 });
  });
});
