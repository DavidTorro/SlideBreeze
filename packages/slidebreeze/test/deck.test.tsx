import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeck, type DeckSlide } from "../src/runtime/internal.ts";
import { defineSlide } from "../src/runtime/slide.ts";

const titled = defineSlide(({ text }) => <h1>{text.title}</h1>);

const slide = (id: string, title: string, section?: string): DeckSlide => ({
  id,
  dir: `slides/${id}`,
  section,
  module: { default: titled },
  text: { file: `slides/${id}/text.yaml`, data: { title } },
});

const canvas = (): HTMLElement => document.createElement("div");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createDeck", () => {
  it("mounts every slide in its own container, in presentation order", () => {
    const deck = createDeck(
      canvas(),
      [slide("intro", "Hi"), slide("data", "Numbers"), slide("end", "Bye")],
      { lang: "en" },
    );
    expect(deck.slides.map((element) => element.dataset.slide)).toEqual(["intro", "data", "end"]);
    expect(deck.slides.map((element) => element.dataset.slideIndex)).toEqual(["0", "1", "2"]);
    expect(deck.slides.map((element) => element.textContent)).toEqual(["Hi", "Numbers", "Bye"]);
    expect(deck.slides[0]?.parentElement?.children).toHaveLength(3);
  });

  it("follows the order it is given, not the folder names", () => {
    const deck = createDeck(canvas(), [slide("b", "B"), slide("a", "A")], { lang: "en" });
    expect(deck.slides.map((element) => element.dataset.slide)).toEqual(["b", "a"]);
  });

  it("shows only the first slide at the start", () => {
    const deck = createDeck(canvas(), [slide("a", "A"), slide("b", "B")], { lang: "en" });
    expect(deck.current).toBe(0);
    expect(deck.slides.map((element) => element.hidden)).toEqual([false, true]);
  });

  it("shows slide n and hides the others", () => {
    const deck = createDeck(canvas(), [slide("a", "A"), slide("b", "B"), slide("c", "C")], {
      lang: "en",
    });
    deck.show(2);
    expect(deck.current).toBe(2);
    expect(deck.slides.map((element) => element.hidden)).toEqual([true, true, false]);
    deck.show(1);
    expect(deck.slides.map((element) => element.hidden)).toEqual([true, false, true]);
  });

  it.each([-1, 2, 0.5, Number.NaN])("refuses to show slide %s", (index) => {
    const deck = createDeck(canvas(), [slide("a", "A"), slide("b", "B")], { lang: "en" });
    expect(() => deck.show(index)).toThrow(RangeError);
    expect(deck.current).toBe(0);
  });

  it("gives the sections with their slides", () => {
    const deck = createDeck(
      canvas(),
      [
        slide("a", "A", "Opening"),
        slide("b", "B", "Context"),
        slide("c", "C", "Context"),
        slide("d", "D"),
      ],
      { lang: "en" },
    );
    expect(deck.sections).toEqual([
      { name: "Opening", slides: [0] },
      { name: "Context", slides: [1, 2] },
    ]);
  });

  it("keeps the presentation language for number formats", () => {
    expect(createDeck(canvas(), [slide("a", "A")], { lang: "es-ES" }).lang).toBe("es-ES");
  });

  it("shows a missing text on its own slide and mounts the others", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const broken: DeckSlide = {
      ...slide("b", "B"),
      text: { file: "slides/b/text.yaml", data: {} },
    };
    const deck = createDeck(canvas(), [slide("a", "A"), broken, slide("c", "C")], { lang: "en" });
    expect(deck.slides[1]?.querySelector("[data-slidebreeze-error]")?.textContent).toBe(
      "Missing text `title` in slides/b/text.yaml. Add it to the YAML or remove it from slide.tsx.",
    );
    expect(deck.slides[0]?.textContent).toBe("A");
    expect(deck.slides[2]?.textContent).toBe("C");
  });

  it("renders one slide again on a hot update and leaves the others alone", () => {
    const deck = createDeck(canvas(), [slide("a", "A"), slide("b", "B")], { lang: "en" });
    const first = deck.slides[0]?.firstChild;
    deck.update(1, { text: { file: "slides/b/text.yaml", data: { title: "B2" } } });
    expect(deck.slides[1]?.textContent).toBe("B2");
    expect(deck.slides[0]?.firstChild).toBe(first);

    deck.update(1, { module: { default: defineSlide(({ text }) => <p>{text.title}!</p>) } });
    expect(deck.slides[1]?.innerHTML).toBe("<p>B2!</p>");
  });

  it("shows a load error in place of its slide until an update clears it", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failed: DeckSlide = {
      ...slide("b", "B"),
      error: "slides/b/slide.tsx:1:5: Unexpected token",
    };
    const deck = createDeck(canvas(), [slide("a", "A"), failed], { lang: "en" });
    expect(deck.slides[1]?.querySelector("[data-slidebreeze-error]")?.textContent).toBe(
      "slides/b/slide.tsx:1:5: Unexpected token",
    );
    expect(deck.slides[0]?.textContent).toBe("A");

    deck.update(1, { error: "slides/b/text.yaml:2:1: Invalid YAML: …" });
    expect(deck.slides[1]?.textContent).toBe("slides/b/text.yaml:2:1: Invalid YAML: …");

    deck.update(1, { error: undefined });
    expect(deck.slides[1]?.textContent).toBe("B");
  });
});
