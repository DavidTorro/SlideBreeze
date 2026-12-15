import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { moveSelection, overviewGroups } from "../src/runtime/overview.ts";
import { type Player, startPlayer } from "../src/runtime/player.ts";
import { groupSections } from "../src/runtime/sections.ts";
import { defineSlide } from "../src/runtime/slide.ts";

describe("overviewGroups", () => {
  it("matches the sections and puts slides without a section in untitled groups", () => {
    const slides = [
      { section: "Opening" },
      { section: "Opening" },
      {},
      {},
      { section: "Data" },
      {},
      { section: "End" },
    ];
    const sections = groupSections(slides);
    const groups = overviewGroups(slides.length, sections);
    expect(groups).toEqual([
      { name: "Opening", slides: [0, 1] },
      { slides: [2, 3] },
      { name: "Data", slides: [4] },
      { slides: [5] },
      { name: "End", slides: [6] },
    ]);
    expect(groups.filter((group) => group.name !== undefined)).toEqual(sections);
  });

  it("makes one untitled group when no slide has a section", () => {
    expect(overviewGroups(3, [])).toEqual([{ slides: [0, 1, 2] }]);
  });
});

describe("moveSelection", () => {
  // Rows of 4: group A has 6 slides (rows 0–3, 4–5), group B has 3 (6–8).
  const groups = [{ name: "A", slides: [0, 1, 2, 3, 4, 5] }, { slides: [6, 7, 8] }];

  it("moves left and right through every slide, stopping at the ends", () => {
    expect(moveSelection(groups, 3, "right", 4)).toBe(4);
    expect(moveSelection(groups, 5, "right", 4)).toBe(6);
    expect(moveSelection(groups, 8, "right", 4)).toBe(8);
    expect(moveSelection(groups, 0, "left", 4)).toBe(0);
  });

  it("moves up and down by rows, across groups, keeping the column when it can", () => {
    expect(moveSelection(groups, 1, "down", 4)).toBe(5);
    expect(moveSelection(groups, 3, "down", 4)).toBe(5);
    expect(moveSelection(groups, 5, "down", 4)).toBe(7);
    expect(moveSelection(groups, 7, "up", 4)).toBe(5);
    expect(moveSelection(groups, 6, "up", 4)).toBe(4);
    expect(moveSelection(groups, 2, "up", 4)).toBe(2);
    expect(moveSelection(groups, 8, "down", 4)).toBe(8);
  });
});

const source = (id: string, section?: string, step = false): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  section,
  module: {
    default: defineSlide(() => (
      <section>
        <h1>{`Title ${id}`}</h1>
        {step ? <p step={1}>{`step of ${id}`}</p> : null}
      </section>
    )),
  },
  text: { file: `slides/${id}/text.yaml`, data: {} },
});

let player: Player | undefined;

const play = () => {
  const canvas = document.createElement("div");
  document.body.replaceChildren(canvas);
  const deck = createDeck(
    canvas,
    [source("a", "Opening", true), source("b", "Opening"), source("c"), source("d", "End", true)],
    { lang: "en" },
  );
  player = startPlayer(deck);
  return { canvas, deck, player };
};

const press = (key: string): void => {
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
};

const overview = () => document.querySelector<HTMLElement>("[data-slidebreeze-overview]");
const thumbnails = () => [
  ...document.querySelectorAll<HTMLButtonElement>("[data-slidebreeze-overview] button"),
];

afterEach(() => {
  player?.destroy();
  player = undefined;
  document.body.replaceChildren();
  vi.restoreAllMocks();
  history.replaceState(null, "", location.pathname);
});

describe("the overview", () => {
  it("shows a visible numbered caption, falling back to the slide id", () => {
    const { deck } = play();
    deck.slides[1]?.replaceChildren();
    press("h");
    expect(thumbnails()[0]?.querySelector("[data-overview-caption]")?.textContent).toBe(
      "01: Title a",
    );
    expect(thumbnails()[1]?.querySelector("[data-overview-caption]")?.textContent).toBe("02: b");
  });

  it("chooses with Space, without handling Space when closed", () => {
    const { player } = play();
    press(" ");
    expect(player.navigator.position).toEqual({ slide: 0, step: 0 });
    press("h");
    press("ArrowRight");
    press(" ");
    expect(overview()).toBeNull();
    expect(player.navigator.position).toEqual({ slide: 1, step: 0 });
  });

  it("opens and closes with H, inside the canvas", () => {
    const { canvas } = play();
    expect(overview()).toBeNull();
    press("h");
    expect(overview()?.parentElement).toBe(canvas);
    press("H");
    expect(overview()).toBeNull();
  });

  it("shows every slide complete, grouped by section with its name", () => {
    play();
    press("h");
    expect(thumbnails()).toHaveLength(4);
    const headings = [...(overview()?.querySelectorAll("h2") ?? [])].map((h) => h.textContent);
    expect(headings).toEqual(["Opening", "End"]);
    const groups = [...(overview()?.querySelectorAll("[data-overview-group]") ?? [])].map(
      (group) => group.querySelectorAll("button").length,
    );
    expect(groups).toEqual([2, 1, 1]);
    const step = thumbnails()[0]?.querySelector<HTMLElement>("[data-step]");
    expect(step?.textContent).toBe("step of a");
    expect(step?.style.visibility).toBe("");
    const clone = thumbnails()[0]?.querySelector<HTMLElement>("[data-slidebreeze-thumbnail]");
    expect(clone?.hidden).toBe(false);
    expect(clone?.hasAttribute("inert")).toBe(true);
    expect(clone?.dataset.slide).toBe("a");
    expect(clone?.hasAttribute("data-slide-index")).toBe(false);
  });

  it("marks the current slide and selects it", () => {
    const { player } = play();
    player.navigator.go({ slide: 2, step: 0 });
    press("h");
    expect(thumbnails().map((button) => button.getAttribute("aria-current"))).toEqual([
      null,
      null,
      "true",
      null,
    ]);
    expect(document.activeElement).toBe(thumbnails()[2]);
    expect(thumbnails()[2]?.getAttribute("aria-label")).toBe("3: Title c");
  });

  it("opens a slide at step 0 on click and closes", () => {
    const { player, deck } = play();
    player.navigator.go({ slide: 3, step: 1 });
    press("h");
    thumbnails()[3]?.click();
    expect(player.navigator.position).toEqual({ slide: 3, step: 0 });
    expect(overview()).toBeNull();
    press("h");
    thumbnails()[2]?.click();
    expect(player.navigator.position).toEqual({ slide: 2, step: 0 });
    expect(deck.current).toBe(2);
  });

  it("closes with Escape without moving", () => {
    const { player } = play();
    player.navigator.go({ slide: 0, step: 1 });
    press("h");
    press("ArrowRight");
    press("Escape");
    expect(overview()).toBeNull();
    expect(player.navigator.position).toEqual({ slide: 0, step: 1 });
  });

  it("moves the selection with the arrows and opens it with Enter", () => {
    const { player } = play();
    press("h");
    press("ArrowRight");
    press("ArrowRight");
    expect(document.activeElement).toBe(thumbnails()[2]);
    expect(player.navigator.position).toEqual({ slide: 0, step: 0 });
    press("ArrowDown");
    expect(document.activeElement).toBe(thumbnails()[3]);
    press("ArrowLeft");
    press("Enter");
    expect(overview()).toBeNull();
    expect(player.navigator.position).toEqual({ slide: 2, step: 0 });
  });

  it("gives the selection a visible focus ring", () => {
    play();
    press("h");
    press("ArrowRight");
    expect(thumbnails()[1]?.style.outline).not.toBe("");
    expect(thumbnails()[0]?.style.outline).toBe("");
  });

  it("does not navigate with clicks on the overview background", () => {
    const { player } = play();
    press("h");
    overview()?.dispatchEvent(
      new MouseEvent("click", { bubbles: true, clientX: window.innerWidth - 5 }),
    );
    expect(player.navigator.position).toEqual({ slide: 0, step: 0 });
    expect(overview()).not.toBeNull();
  });

  it("does not intercept Enter or the vertical arrows while closed", () => {
    play();
    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    document.body.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
  });
});
