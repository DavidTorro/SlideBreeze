import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { type Child, jsx } from "../src/runtime/jsx-runtime.ts";
import { startPlayer } from "../src/runtime/player.ts";
import {
  createPrintMode,
  FRAME_TIMEOUT,
  PRINT_BRIDGE,
  PRINT_CSS,
  type PrintBridge,
  printPlan,
} from "../src/runtime/print.ts";
import { defineSlide } from "../src/runtime/slide.ts";

/** Print mode (spec §15, odd/tasks/print-styles.md): Ctrl+P and the entry for `slidebreeze pdf`. */

const el = (type: string, props: Record<string, unknown> = {}, ...children: Child[]) =>
  jsx(type, { ...props, children });

const source = (id: string, render: () => Child): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  module: { default: defineSlide(render as () => never) },
  text: { file: `slides/${id}/text.yaml`, data: {} },
});

/** a: two steps · b: no steps · c: steps 1, 3, 3 (two steps) and a video with a poster. */
const slides = (): DeckSlide[] => [
  source("a", () =>
    el("section", {}, el("h1", {}, "A"), el("p", { step: 1 }, "a1"), el("p", { step: 2 }, "a2")),
  ),
  source("b", () => el("h1", {}, "B")),
  source("c", () =>
    el(
      "section",
      {},
      el("p", { step: 1 }, "c1"),
      el("p", { step: 3 }, "c3"),
      el("p", { step: 3 }, "c3 again"),
      el("video", {
        class: "clip",
        width: "640",
        height: "360",
        poster: "data:image/png;base64,AAAA",
        controls: true,
        autoplay: true,
        src: "data:video/webm;base64,AAAA",
      }),
    ),
  ),
];

const mounted = (list = slides()) => {
  const canvas = document.createElement("div");
  canvas.setAttribute("data-slidebreeze-canvas", "");
  document.body.replaceChildren(canvas);
  return { canvas, deck: createDeck(canvas, list, { lang: "en" }) };
};

const layer = () => document.querySelector<HTMLElement>("[data-slidebreeze-print]");
const pages = () => [...document.querySelectorAll<HTMLElement>("[data-slidebreeze-page]")];
/** The `data-step` values a page shows, in order, without repeats. */
const shownSteps = (page: Element) => [
  ...new Set(
    [...page.querySelectorAll<HTMLElement>("[data-step]")]
      .filter((element) => element.style.visibility !== "hidden")
      .map((element) => element.dataset.step),
  ),
];
const bridge = () => (window as unknown as Record<string, PrintBridge | undefined>)[PRINT_BRIDGE];

afterEach(() => {
  document.body.replaceChildren();
  document.head.replaceChildren();
  history.replaceState(null, "", location.pathname);
});

describe("printPlan", () => {
  const ids = ["a", "b", "c"];
  const steps = [2, 0, 2];

  it("prints every slide once, in order, in its final state by default (S1, S2)", () => {
    expect(printPlan(ids, steps)).toEqual([
      { slide: 1, id: "a", step: 2 },
      { slide: 2, id: "b", step: 0 },
      { slide: 3, id: "c", step: 2 },
    ]);
  });

  it("prints a range of slides, one page per step from 0 to the last (S7)", () => {
    expect(printPlan(ids, steps, { from: 2, to: 3, steps: true })).toEqual([
      { slide: 2, id: "b", step: 0 },
      { slide: 3, id: "c", step: 0 },
      { slide: 3, id: "c", step: 1 },
      { slide: 3, id: "c", step: 2 },
    ]);
    expect(printPlan(ids, steps, { from: 3 })).toEqual([{ slide: 3, id: "c", step: 2 }]);
    expect(printPlan(ids, steps, { to: 1 })).toEqual([{ slide: 1, id: "a", step: 2 }]);
  });

  it("preserves explicit slide selection order and its exact rejection messages", () => {
    expect(printPlan(ids, steps, { slides: [3, 1] })).toEqual([
      { slide: 3, id: "c", step: 2 },
      { slide: 1, id: "a", step: 2 },
    ]);
    for (const [slides, selection] of [
      [[], "to print"],
      [[4], "4"],
    ] as const) {
      expect(() => printPlan(ids, steps, { slides })).toThrow(
        new RangeError(`There is no slide ${selection}: the presentation has slides 1 to 3.`),
      );
    }
  });

  it("refuses a range outside the presentation, counted from 1", () => {
    for (const range of [{ from: 0 }, { to: 4 }, { from: 3, to: 2 }, { from: 1.5 }]) {
      expect(() => printPlan(ids, steps, range)).toThrow(
        new RangeError(
          `There is no slide range ${range.from ?? 1}-${range.to ?? 3}: the presentation has slides 1 to 3.`,
        ),
      );
    }
  });
});

describe("print styles", () => {
  it("asks for a 1920×1080 px page with no margins and exact colors (S1)", () => {
    expect(PRINT_CSS).toContain("@page { size: 1920px 1080px; margin: 0; }");
    expect(PRINT_CSS).toContain("print-color-adjust: exact");
  });

  it("are added to the document once, however many print modes start", () => {
    const { deck } = mounted();
    createPrintMode(deck);
    createPrintMode(deck);
    const styles = document.querySelectorAll("style[data-slidebreeze-print-style]");
    expect(styles).toHaveLength(1);
    expect(styles[0]?.textContent).toBe(PRINT_CSS);
  });
});

describe("createPrintMode", () => {
  it("lays out one still page per slide, every step revealed, and leaves the deck alone (S1, S2)", async () => {
    const { canvas, deck } = mounted();
    const print = createPrintMode(deck);
    const before = canvas.innerHTML;
    const slidesBefore = deck.slides.map((slide) => slide.outerHTML);

    const printed = await print.enter();

    expect(printed.map((page) => page.id)).toEqual(["a", "b", "c"]);
    expect(print.active).toBe(true);
    expect(layer()?.parentElement).toBe(canvas);
    expect(layer()?.hasAttribute("inert")).toBe(true);
    expect(pages().map((page) => page.getAttribute("data-slidebreeze-page"))).toEqual([
      "1/2",
      "2/0",
      "3/2",
    ]);
    expect(pages().map((page) => page.getAttribute("data-slide"))).toEqual(["a", "b", "c"]);
    for (const page of pages()) {
      expect(page.hidden).toBe(false);
      expect(page.hasAttribute("data-slide-index")).toBe(false);
      expect(page.parentElement?.hasAttribute("data-slidebreeze-sheet")).toBe(true);
      expect(page.parentElement?.children).toHaveLength(1);
    }
    expect(shownSteps(pages()[0] as HTMLElement)).toEqual(["1", "2"]);
    expect(shownSteps(pages()[2] as HTMLElement)).toEqual(["1", "3"]);
    // The real slides keep their state: only the first is visible, each exactly as it was.
    expect(deck.slides.map((slide) => slide.hidden)).toEqual([false, true, true]);
    expect(deck.slides.map((slide) => slide.outerHTML)).toEqual(slidesBefore);

    print.exit();
    expect(print.active).toBe(false);
    expect(layer()).toBeNull();
    expect(canvas.innerHTML).toBe(before);
  });

  it("prints a range one page per step (S7)", async () => {
    const { deck } = mounted();
    const print = createPrintMode(deck);
    await print.enter({ from: 3, to: 3, steps: true });
    expect(pages().map((page) => page.getAttribute("data-slidebreeze-page"))).toEqual([
      "3/0",
      "3/1",
      "3/2",
    ]);
    expect(pages().map(shownSteps)).toEqual([[], ["1"], ["1", "3"]]);
  });

  it("replaces the previous pages when entered again, and rejects a bad range untouched", async () => {
    const { deck } = mounted();
    const print = createPrintMode(deck);
    await print.enter({ from: 1, to: 1 });
    await print.enter({ from: 2, to: 2 });
    expect(document.querySelectorAll("[data-slidebreeze-print]")).toHaveLength(1);
    expect(pages().map((page) => page.dataset.slide)).toEqual(["b"]);
    await expect(print.enter({ from: 9 })).rejects.toThrow(RangeError);
    expect(pages().map((page) => page.dataset.slide)).toEqual(["b"]);
  });

  it("brings every animation to its end before copying the slides (S2)", async () => {
    const { deck } = mounted();
    const calls: string[] = [];
    const print = createPrintMode(deck, () => calls.push("settle"));
    await print.enter();
    expect(calls).toEqual(["settle"]);
  });

  it("prints a video as its poster, with no controls (S4)", async () => {
    const { deck } = mounted();
    await createPrintMode(deck).enter({ from: 3, to: 3 });
    const page = pages()[0] as HTMLElement;
    const poster = page.querySelector<HTMLImageElement>("img.clip");
    expect(poster?.getAttribute("src")).toBe("data:image/png;base64,AAAA");
    expect(poster?.getAttribute("width")).toBe("640");
    expect(poster?.getAttribute("height")).toBe("360");
    expect(poster?.getAttribute("alt")).toBe("");
    for (const name of ["controls", "autoplay", "poster"]) {
      expect(poster?.hasAttribute(name)).toBe(false);
    }
    // The video on screen is untouched.
    expect(deck.slides[2]?.querySelector("video.clip")?.hasAttribute("controls")).toBe(true);
  });

  it("keeps a video with no frame to read, without controls, and stops waiting for one (S4)", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const { deck } = mounted([
        source("v", () =>
          el("video", { class: "plain", controls: true, src: "data:video/webm;base64,BBBB" }),
        ),
      ]);
      let printed = false;
      const entered = createPrintMode(deck)
        .enter()
        .then(() => {
          printed = true;
        });
      const plain = pages()[0]?.querySelector<HTMLVideoElement>("video.plain");
      expect(plain?.hasAttribute("controls")).toBe(false);
      await vi.advanceTimersByTimeAsync(FRAME_TIMEOUT - 1);
      expect(printed).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await entered;
      expect(printed).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("startPlayer: printing", () => {
  const play = () => {
    const { canvas, deck } = mounted();
    return { canvas, deck, player: startPlayer(deck) };
  };

  it("lays out every slide when the browser prints and removes it after, in place (S2, S5)", () => {
    const { player } = play();
    player.navigator.go({ slide: 0, step: 1 });
    window.dispatchEvent(new Event("beforeprint"));
    expect(pages().map((page) => page.dataset.slide)).toEqual(["a", "b", "c"]);
    window.dispatchEvent(new Event("afterprint"));
    expect(layer()).toBeNull();
    expect(player.navigator.position).toEqual({ slide: 0, step: 1 });
    expect(location.hash).toBe("#/1/1");
    player.destroy();
  });

  it("can cancel browser printing repeatedly without changing the slide or leaving copies", () => {
    const { canvas, player } = play();
    player.navigator.go({ slide: 0, step: 1 });
    const before = canvas.innerHTML;
    for (let attempt = 0; attempt < 2; attempt++) {
      window.dispatchEvent(new Event("beforeprint"));
      expect(pages()).toHaveLength(3);
      window.dispatchEvent(new Event("afterprint"));
      expect(layer()).toBeNull();
      expect(canvas.innerHTML).toBe(before);
      expect(player.navigator.position).toEqual({ slide: 0, step: 1 });
      expect(location.hash).toBe("#/1/1");
    }
    player.destroy();
  });

  it("offers the print mode from outside, for `slidebreeze pdf` (S7)", async () => {
    const { player } = play();
    const entry = bridge();
    expect(entry).toBeDefined();
    const printed = await entry?.enter({ from: 1, to: 2, steps: true });
    expect(printed).toEqual([
      { slide: 1, id: "a", step: 0 },
      { slide: 1, id: "a", step: 1 },
      { slide: 1, id: "a", step: 2 },
      { slide: 2, id: "b", step: 0 },
    ]);
    // The browser's own print events leave pages asked for from outside alone.
    window.dispatchEvent(new Event("beforeprint"));
    window.dispatchEvent(new Event("afterprint"));
    expect(pages()).toHaveLength(4);
    entry?.exit();
    expect(layer()).toBeNull();
    player.destroy();
  });

  it("stops listening and removes the entry and the pages when destroyed", async () => {
    const { player } = play();
    await bridge()?.enter();
    player.destroy();
    expect(layer()).toBeNull();
    expect(bridge()).toBeUndefined();
    window.dispatchEvent(new Event("beforeprint"));
    expect(layer()).toBeNull();
  });
});
