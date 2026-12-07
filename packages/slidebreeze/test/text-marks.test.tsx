import { describe, expect, it } from "vitest";
import { createDeck, type DeckSlide } from "../src/runtime/internal.ts";
import { defineSlide } from "../src/runtime/slide.ts";

const design = defineSlide(({ text }) => (
  <section>
    <h1>{text.title}</h1>
    <p>
      {text.a} and {text.b}
    </p>
    <ul>
      {text.points.map((point: string) => (
        <li>{point}</li>
      ))}
    </ul>
    <img src={text.photo} alt={text.title} />
    <p class="plain">Written in the design</p>
  </section>
));

const source: DeckSlide = {
  id: "intro",
  dir: "slides/01-intro",
  module: { default: design },
  text: {
    file: "slides/01-intro/text.yaml",
    data: { title: "Hi *there*", a: "A", b: "B", points: ["one"], photo: "/hero.jpg" },
  },
};
const FILE = "slides/01-intro/text.yaml";

const marked = (container: Element) =>
  [...container.querySelectorAll("[data-slidebreeze-key]")].map((element) => [
    element.localName,
    element.getAttribute("data-slidebreeze-file"),
    element.getAttribute("data-slidebreeze-key"),
  ]);

describe("text marks (spec §14.2, for check)", () => {
  it("in dev, mark each element that shows a YAML value with its file and key", () => {
    const deck = createDeck(document.createElement("div"), [source], { lang: "en", marks: true });
    expect(marked(deck.slides[0] as HTMLElement)).toEqual([
      ["h1", FILE, "title"],
      ["p", FILE, "a b"],
      ["li", FILE, "points.0"],
      ["img", FILE, "photo title"],
    ]);
  });

  it("keep their marks when a slide is rendered again", () => {
    const deck = createDeck(document.createElement("div"), [source], { lang: "en", marks: true });
    deck.update(0, {
      text: { file: FILE, data: { ...(source.text.data as object), title: "New" } },
    });
    expect(marked(deck.slides[0] as HTMLElement)[0]).toEqual(["h1", FILE, "title"]);
  });

  it("are left out by default", () => {
    const deck = createDeck(document.createElement("div"), [source], { lang: "en" });
    expect(marked(deck.slides[0] as HTMLElement)).toEqual([]);
  });
});
