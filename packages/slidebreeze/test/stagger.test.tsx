import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startAnimations } from "../src/runtime/animations.ts";
import { createDeck, type DeckSlide } from "../src/runtime/deck.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { planSlide } from "../src/runtime/plan.ts";
import { render } from "../src/runtime/render.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

let fake: FakeAnimations;
beforeEach(() => {
  fake = installFakeAnimations();
});
afterEach(() => {
  fake.restore();
  document.body.replaceChildren();
});

/** The plan of one slide: text, preset, trigger and delay of each animation. */
function planOf(tree: unknown) {
  const container = document.createElement("div");
  container.append(render(tree as never));
  return planSlide(container).map((target) => [
    target.element.textContent,
    target.animation.preset,
    target.trigger,
    target.delay,
  ]);
}

describe("stagger", () => {
  it("starts three children at 0, 80 and 160 ms", () => {
    expect(
      planOf(
        <ul stagger={80}>
          <li animate="fade">a</li>
          <li animate="fade">b</li>
          <li animate="fade">c</li>
        </ul>,
      ),
    ).toEqual([
      ["a", "fade", 0, 0],
      ["b", "fade", 0, 80],
      ["c", "fade", 0, 160],
    ]);
  });

  it("plays the parent's animate on each child, keeps a child's own, and leaves the parent visible", () => {
    expect(
      planOf(
        <ul animate="fade-up" stagger={80}>
          <li>a</li>
          <li animate="zoom">b</li>
          <li>c</li>
        </ul>,
      ),
    ).toEqual([
      ["a", "fade-up", 0, 0],
      ["b", "zoom", 0, 80],
      ["c", "fade-up", 0, 160],
    ]);
  });

  it("only delays children that appear together: each step counts on its own", () => {
    expect(
      planOf(
        <ul animate="fade-up" stagger={100}>
          <li step={1}>one</li>
          <li step={2}>two</li>
          <li step={2}>two again</li>
          <li>now</li>
        </ul>,
      ),
    ).toEqual([
      ["one", "fade-up", 1, 0],
      ["two", "fade-up", 2, 0],
      ["two again", "fade-up", 2, 100],
      ["now", "fade-up", 0, 0],
    ]);
  });

  it("skips children that do not animate, and passes a delay on to what is inside", () => {
    expect(
      planOf(
        <div stagger={50}>
          <p>still</p>
          <p animate="fade">first</p>
          <section animate="fade-up" stagger={10}>
            <span>x</span>
            <span>y</span>
          </section>
        </div>,
      ),
    ).toEqual([
      ["first", "fade", 0, 0],
      ["x", "fade-up", 0, 50],
      ["y", "fade-up", 0, 60],
    ]);
  });

  it("an element with animate and stagger but no child elements animates itself", () => {
    expect(
      planOf(
        <p animate="blur" stagger={80}>
          alone
        </p>,
      ),
    ).toEqual([["alone", "blur", 0, 0]]);
  });

  it("must be a delay of 0 ms or more", () => {
    expect(() => render(<ul stagger={-5} />)).toThrow(
      "`stagger={-5}` on <ul> must be a delay in ms of 0 or more, like stagger={80}.",
    );
    expect(() => render(<ul stagger={"80" as unknown as number} />)).toThrow("stagger={80}");
  });

  it("hands each delay to the engine when the slide is entered", () => {
    const slide: DeckSlide = {
      id: "a",
      dir: "slides/a",
      module: {
        default: defineSlide(() => (
          <ul animate="fade-up" stagger={80}>
            <li>a</li>
            <li>b</li>
            <li>c</li>
          </ul>
        )),
      },
      text: { file: "slides/a/text.yaml", data: {} },
    };
    const canvas = document.createElement("div");
    document.body.append(canvas);
    const deck = createDeck(canvas, [{ ...slide, id: "start" }, slide], { lang: "en" });
    const navigator = createNavigator(deck);
    startAnimations(deck, navigator);
    navigator.next();
    expect(fake.inSlides().map((call) => call.options.delay)).toEqual([0, 80, 160]);
  });
});
