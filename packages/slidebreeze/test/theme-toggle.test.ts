import { afterEach, expect, it, vi } from "vitest";
import { createDeck } from "../src/runtime/deck.ts";
import { type Player, startPlayer } from "../src/runtime/player.ts";
import { PRINT_CSS } from "../src/runtime/print.ts";
import { defineSlide } from "../src/runtime/slide.ts";

let player: Player | undefined;
function play(toggle = true) {
  const canvas = document.createElement("div");
  document.body.replaceChildren(canvas);
  const deck = createDeck(
    canvas,
    [
      {
        id: "a",
        dir: "slides/a",
        module: { default: defineSlide(() => null) },
        text: { file: "a/text.yaml", data: {} },
      },
    ],
    { lang: "en" },
  );
  player = startPlayer(deck, { toggle, themeKey: "theme-test" });
  return document.querySelector<HTMLButtonElement>("[data-slidebreeze-theme-toggle]");
}
const press = () =>
  document.body.dispatchEvent(
    new KeyboardEvent("keydown", { key: "T", bubbles: true, cancelable: true }),
  );
afterEach(() => {
  player?.destroy();
  document.body.replaceChildren();
  document.documentElement.classList.remove("dark");
  vi.restoreAllMocks();
  localStorage.clear();
  history.replaceState(null, "", location.pathname);
});
it("offers an accessible visible button and T, persisting and restoring the choice", () => {
  const button = play();
  expect(button?.getAttribute("aria-label")).toBe("Toggle dark theme");
  expect(button?.getAttribute("aria-pressed")).toBe("false");
  expect(button?.textContent).toBe("🌙");
  button?.click();
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(button?.getAttribute("aria-pressed")).toBe("true");
  expect(localStorage.getItem("theme-test")).toBe("dark");
  expect(location.hash).toBe("");
  player?.destroy();
  const restored = play();
  expect(restored?.textContent).toBe("☀");
  press();
  expect(document.documentElement.classList.contains("dark")).toBe(false);
  expect(localStorage.getItem("theme-test")).toBe("light");
  expect(PRINT_CSS).toContain(":not([data-slide-index],[data-slidebreeze-print])");
});
it("adds no control and ignores T when disabled", () => {
  expect(play(false)).toBeNull();
  press();
  expect(document.documentElement.classList.contains("dark")).toBe(false);
  expect(localStorage.getItem("theme-test")).toBeNull();
});
it("survives unavailable storage", () => {
  vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw new Error("denied");
  });
  const button = play();
  expect(() => button?.click()).not.toThrow();
  expect(button?.getAttribute("aria-pressed")).toBe("true");
});
