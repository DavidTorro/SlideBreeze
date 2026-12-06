import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startAnimations } from "../src/runtime/animations.ts";
import { createDeck } from "../src/runtime/deck.ts";
import { drawFrames, strokeLength, strokesOf } from "../src/runtime/draw.ts";
import { createNavigator } from "../src/runtime/navigator.ts";
import { planSlide } from "../src/runtime/plan.ts";
import { render } from "../src/runtime/render.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { type FakeAnimations, installFakeAnimations } from "./fake-animations.ts";

let fake: FakeAnimations;
// happy-dom measures every stroke as 0; stub the shared prototype of its shapes.
const proto = (globalThis.SVGGeometryElement ?? SVGElement).prototype as unknown as {
  getTotalLength: (() => number) | undefined;
};
const original = proto.getTotalLength;
beforeEach(() => {
  fake = installFakeAnimations();
  proto.getTotalLength = () => 100;
});
afterEach(() => {
  fake.restore();
  proto.getTotalLength = original;
  document.body.replaceChildren();
});

const svgOf = (tree: unknown): Element => {
  const container = document.createElement("div");
  container.append(render(tree as never));
  return container.firstElementChild as Element;
};

function enter(tree: () => unknown) {
  const canvas = document.createElement("div");
  document.body.append(canvas);
  const text = { file: "t.yaml", data: {} };
  const deck = createDeck(
    canvas,
    [
      { id: "x", dir: "slides/x", module: { default: defineSlide(() => "start") }, text },
      { id: "y", dir: "slides/y", module: { default: defineSlide(tree as () => never) }, text },
    ],
    { lang: "en" },
  );
  const navigator = createNavigator(deck);
  startAnimations(deck, navigator);
  navigator.next();
  return deck.slides[1] as HTMLElement;
}

describe("draw", () => {
  it("hides the stroke behind one long dash and moves it until the stroke is whole", () => {
    expect(drawFrames(240)).toEqual([
      { offset: 0, strokeDasharray: "240 240", strokeDashoffset: "240" },
      { offset: 1, strokeDasharray: "240 240", strokeDashoffset: "0" },
    ]);
  });

  it("draws a single stroke", () => {
    enter(() => (
      <svg aria-hidden="true" viewBox="0 0 10 10">
        <path animate="draw" d="M0 0 L10 10" />
        <circle cx="5" cy="5" r="2" />
      </svg>
    ));
    expect(fake.inSlides().map((call) => call.element.localName)).toEqual(["path"]);
    expect(fake.inSlides()[0]?.keyframes).toEqual(drawFrames(100));
  });

  it("draws every stroke inside an <svg>, one after another with stagger", () => {
    enter(() => (
      <svg aria-hidden="true" animate="draw" stagger={200} viewBox="0 0 10 10">
        <g>
          <line x1="0" y1="0" x2="10" y2="0" />
          <polyline points="0,0 5,5" />
        </g>
        <text>label</text>
        <rect width="4" height="4" />
      </svg>
    ));
    expect(fake.inSlides().map((call) => [call.element.localName, call.options.delay])).toEqual([
      ["line", 0],
      ["polyline", 200],
      ["rect", 400],
    ]);
  });

  it("draws them all at once without stagger, and plans the <svg> as one animation", () => {
    const svg = svgOf(
      <svg aria-hidden="true" animate="draw">
        <path d="M0 0" />
        <ellipse rx="1" ry="1" />
      </svg>,
    );
    const container = document.createElement("div");
    container.append(svg);
    expect(planSlide(container).map((target) => target.element.localName)).toEqual(["svg"]);
    enter(() => (
      <svg aria-hidden="true" animate="draw">
        <path d="M0 0" />
        <ellipse rx="1" ry="1" />
      </svg>
    ));
    expect(fake.inSlides().map((call) => call.options.delay)).toEqual([0, 0]);
  });

  it("uses pathLength when the stroke declares it, and skips strokes it cannot measure", () => {
    const svg = svgOf(
      <svg aria-hidden="true">
        <path pathLength="1" d="M0 0" />
        <polygon points="0,0 1,1" />
      </svg>,
    );
    const [path, polygon] = strokesOf(svg);
    expect(strokeLength(path as Element)).toBe(1);
    proto.getTotalLength = () => 0;
    expect(strokeLength(polygon as Element)).toBeUndefined();
  });

  it("finds no strokes in HTML elements with the same names", () => {
    const div = document.createElement("div");
    div.append(document.createElement("line"));
    expect(strokesOf(div)).toEqual([]);
  });
});
