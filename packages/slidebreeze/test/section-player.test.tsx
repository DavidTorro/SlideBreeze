import { afterEach, expect, it } from "vitest";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { type Player, startPlayer } from "../src/runtime/player.ts";
import { defineSlide } from "../src/runtime/slide.ts";

let player: Player | undefined;
afterEach(() => {
  player?.destroy();
  document.body.replaceChildren();
  history.replaceState(null, "", location.pathname);
});
const source = (id: string): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  module: { default: defineSlide(() => <h1>{id}</h1>) },
  text: { file: `${id}/text.yaml`, data: {} },
});
function play(pause = false) {
  const canvas = document.createElement("div");
  canvas.setAttribute("data-slidebreeze-canvas", "");
  document.body.replaceChildren(canvas);
  const deck = createDeck(canvas, [source("a"), source("b")], {
    lang: "en",
    sections: [
      { title: "Second", slides: ["b"] },
      { title: "First", slides: ["a"] },
    ],
  });
  player = startPlayer(deck, {
    showSectionProgress: true,
    ...(pause ? { sectionBreak: "pause" as const } : {}),
  });
  return { canvas, deck, player };
}
it("generates token-styled covers and orders slides, hashes, overview and print consistently", async () => {
  const { deck, player } = play();
  expect(deck.slides.map((slide) => slide.dataset.slide)).toEqual([
    "section-1",
    "b",
    "section-2",
    "a",
  ]);
  expect(deck.slides[0]?.querySelector("h1")?.textContent).toBe("Second");
  expect(deck.slides[0]?.querySelector("section")?.style.background).toBe("var(--color-bg)");
  expect(deck.sections).toEqual([
    { name: "Second", slides: [0, 1] },
    { name: "First", slides: [2, 3] },
  ]);
  player.navigator.go({ slide: 2, step: 0 });
  expect(location.hash).toBe("#/3");
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "h", bubbles: true }));
  expect(document.querySelectorAll("[data-slidebreeze-overview] button")).toHaveLength(4);
  const pages = await player.print.enter();
  expect(pages.map((page) => page.id)).toEqual(["section-1", "b", "section-2", "a"]);
});
it("shows section progress and requires a second press at a boundary in either direction", () => {
  const { canvas, player } = play(true);
  const bar = canvas.querySelector("[data-slidebreeze-section-progress]");
  expect(bar?.getAttribute("aria-valuetext")).toBe("1 / 2: Second");
  player.navigator.next();
  expect(player.navigator.position.slide).toBe(1);
  player.navigator.next();
  expect(player.navigator.position.slide).toBe(1);
  player.navigator.next();
  expect(player.navigator.position.slide).toBe(2);
  expect(bar?.getAttribute("aria-valuetext")).toBe("2 / 2: First");
  player.navigator.previous();
  expect(player.navigator.position.slide).toBe(2);
  player.navigator.previous();
  expect(player.navigator.position.slide).toBe(1);
  player.navigator.next();
  player.navigator.go({ slide: 0, step: 0 });
  player.navigator.go({ slide: 1, step: 0 });
  player.navigator.next();
  expect(player.navigator.position.slide).toBe(1);
});
it("uses collision-free cover ids and keeps plain decks unchanged", () => {
  const canvas = document.createElement("div");
  const sources = [source("section-1")];
  const plain = createDeck(canvas, sources, { lang: "en" });
  expect(plain.slides.map((slide) => slide.dataset.slide)).toEqual(["section-1"]);
  const grouped = createDeck(canvas, sources, {
    lang: "en",
    sections: [{ title: "A", slides: ["section-1"] }],
  });
  expect(new Set(grouped.slides.map((slide) => slide.dataset.slide)).size).toBe(2);
});
