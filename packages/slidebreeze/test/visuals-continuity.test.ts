import { execFileSync } from "node:child_process";
import { URL as NodeURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startAnimations } from "../src/runtime/animations.ts";
import { createDeck, createNavigator, type DeckSlide } from "../src/runtime/internal.ts";
import { EASING } from "../src/runtime/motion.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import type { Transition } from "../src/runtime/transitions.ts";
import {
  CONTINUITY_COPY_ATTRIBUTE,
  canvasBox,
  continuityElement,
  continuityKeys,
  continuityOf,
  createContinuity,
} from "../src/runtime/visuals/continuity.ts";
import { type Box, VisualError } from "../src/runtime/visuals/geometry.ts";
import {
  type FakeAnimation,
  type FakeAnimations,
  installFakeAnimations,
} from "./fake-animations.ts";

// ── A controllable browser: layout boxes, animations, reduced motion ──

/** Where an element sits on the 1920×1080 canvas, for the fake layout below. */
const canvasBoxes = new WeakMap<Element, Box>();
/** The client rectangle of a slide container: the canvas scaled to 0.5 and moved by (10, 20). */
const containerRects = new WeakMap<Element, DOMRect>();
const rect = (left: number, top: number, width: number, height: number): DOMRect =>
  ({
    left,
    top,
    width,
    height,
    x: left,
    y: top,
    right: left + width,
    bottom: top + height,
  }) as DOMRect;
const ZERO = rect(0, 0, 0, 0);
const SCALED = rect(10, 20, 960, 540);

/** A fake layout: hidden subtrees have no box; boxes follow the scale of their slide container. */
function layout(element: Element): DOMRect {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.hasAttribute("hidden")) return ZERO;
  }
  const own = containerRects.get(element);
  if (own) return own;
  const box = canvasBoxes.get(element);
  const container = element.closest("[data-slide-index]");
  if (!box || !container) return ZERO;
  const outer = layout(container);
  const scale = outer.width / 1920;
  return rect(outer.left + box.x * scale, outer.top + box.y * scale, box.w * scale, box.h * scale);
}

const media = { matches: false, addEventListener() {}, removeEventListener() {} };
const restores: (() => void)[] = [];
function stub(name: string, value: unknown): void {
  for (const target of new Set<object>([globalThis, document.defaultView ?? globalThis])) {
    const before = Object.getOwnPropertyDescriptor(target, name);
    Object.defineProperty(target, name, { configurable: true, writable: true, value });
    restores.push(() => {
      if (before) Object.defineProperty(target, name, before);
      else delete (target as Record<string, unknown>)[name];
    });
  }
}

let animations: FakeAnimations;
const originalRect = Element.prototype.getBoundingClientRect;
const originalGetAnimations = Element.prototype.getAnimations;
const cleanups: (() => void)[] = [];

beforeEach(() => {
  media.matches = false;
  stub(
    "matchMedia",
    vi.fn(() => media),
  );
  animations = installFakeAnimations();
  Element.prototype.getAnimations = function (this: Element) {
    return animations.running().filter((call) => call.element === this) as unknown as Animation[];
  };
  Element.prototype.getBoundingClientRect = function (this: Element) {
    return layout(this);
  };
});

afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
  for (const restore of restores.splice(0).reverse()) restore();
  animations.restore();
  Element.prototype.getAnimations = originalGetAnimations;
  Element.prototype.getBoundingClientRect = originalRect;
  document.body.replaceChildren();
});

/** Lets the mutation observers deliver what happened. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

// ── Fixtures ──

const CARD0: Box = { x: 100, y: 200, w: 400, h: 300 };
const CARD1: Box = { x: 1200, y: 100, w: 600, h: 450 };
const CARD2: Box = { x: 300, y: 600, w: 200, h: 150 };

/** An element shared by key, laid out at `box` on the canvas. */
function shared(key: string, box: Box, attributes: Record<string, string> = {}): HTMLElement {
  const element = document.createElement("div");
  element.setAttribute("data-continuity", key);
  element.className = "card";
  element.textContent = `Card ${key}`;
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  canvasBoxes.set(element, box);
  return element;
}

/** A slide body: a wrapper with whatever nodes it is given. */
function body(...nodes: Node[]): HTMLElement {
  const wrapper = document.createElement("section");
  wrapper.append(...nodes);
  return wrapper;
}

/** A real deck with the real navigator and core animations, on a canvas scaled to 0.5. */
function deckOf(builders: (() => Node)[], transition: Transition = "fade") {
  const canvas = document.createElement("div");
  canvas.setAttribute("data-slidebreeze-canvas", "");
  document.body.append(canvas);
  const slides: DeckSlide[] = builders.map((build, index) => ({
    id: `s${index}`,
    dir: `slides/s${index}`,
    module: { default: defineSlide(() => build()) },
    text: { file: `slides/s${index}/text.yaml`, data: {} },
  }));
  const deck = createDeck(canvas, slides, { lang: "en" });
  for (const container of deck.slides) containerRects.set(container, SCALED);
  const navigator = createNavigator(deck);
  const core = startAnimations(deck, navigator, {
    transitions: deck.slides.map(() => transition),
  });
  cleanups.push(() => core.destroy());
  return { canvas, deck, navigator, core };
}

/** The usual three slides: one card each, at three places. */
const threeCards = (transition: Transition = "fade") =>
  deckOf(
    [
      () => body(shared("card", CARD0)),
      () => body(shared("card", CARD1)),
      () => body(shared("card", CARD2)),
    ],
    transition,
  );

function control(canvas: HTMLElement, options = {}) {
  const continuity = createContinuity(canvas, options);
  cleanups.push(() => continuity.dispose());
  return continuity;
}

const overlays = (canvas: Element) =>
  [...canvas.children].filter((child) => child.hasAttribute(CONTINUITY_COPY_ATTRIBUTE));
const copiesIn = (canvas: Element) =>
  overlays(canvas).flatMap((layer) => [...layer.children] as HTMLElement[]);
/** Animations this module started: on its copies, or opacity-only hides of the real elements. */
const ours = (): FakeAnimation[] =>
  animations.calls.filter(
    (call) =>
      call.element.closest(`[${CONTINUITY_COPY_ATTRIBUTE}]`) !== null ||
      (call.element.hasAttribute("data-continuity") &&
        call.keyframes.every((frame) => Object.keys(frame).join() === "opacity")),
  );
const cardOf = (container: Element | undefined) =>
  container?.querySelector("[data-continuity]") as HTMLElement;

// ── Geometry ──

describe("canvasBox", () => {
  it("measures in canvas pixels, whatever the scale of the window", () => {
    const { deck } = threeCards();
    expect(canvasBox(cardOf(deck.slides[0]), deck.slides[0] as HTMLElement)).toEqual(CARD0);
  });

  it("measures inside a slide that is being zoomed or slid by a transition", () => {
    const { deck } = threeCards();
    const container = deck.slides[0] as HTMLElement;
    // `zoom` scales the container to 0.92 around its centre; `slide` moves it 300 px.
    containerRects.set(
      container,
      rect(10 + 480 * 0.08 + 300, 20 + 270 * 0.08, 960 * 0.92, 540 * 0.92),
    );
    const box = canvasBox(cardOf(container), container) as Box;
    for (const name of ["x", "y", "w", "h"] as const) expect(box[name]).toBeCloseTo(CARD0[name], 6);
  });

  it("has no box for an element or a slide that is not laid out", () => {
    const { deck } = threeCards();
    const hidden = deck.slides[1] as HTMLElement;
    expect(canvasBox(cardOf(hidden), hidden)).toBeUndefined();
    const visible = deck.slides[0] as HTMLElement;
    canvasBoxes.set(cardOf(visible), { x: 5, y: 5, w: 0, h: 10 });
    expect(canvasBox(cardOf(visible), visible)).toBeUndefined();
  });
});

describe("continuityKeys", () => {
  it("maps each key of a slide to its one element", () => {
    const container = body(shared("hero", CARD0), shared("chart_2", CARD1));
    const keys = continuityKeys(container);
    expect([...keys.keys()]).toEqual(["hero", "chart_2"]);
    expect(keys.get("hero")?.textContent).toBe("Card hero");
  });

  it("refuses a key used twice in one slide, changing nothing", () => {
    const container = body(shared("hero", CARD0), shared("hero", CARD1));
    const before = container.outerHTML;
    expect(() => continuityKeys(container)).toThrow(VisualError);
    expect(() => continuityKeys(container)).toThrow(
      'data-continuity="hero" appears 2 times in one slide; each key names one element per slide.',
    );
    expect(container.outerHTML).toBe(before);
  });

  it("refuses a key that is not a simple name", () => {
    for (const key of ["", "9lives", "two words", "a.b"]) {
      expect(() => continuityKeys(body(shared(key, CARD0)))).toThrow(
        `data-continuity="${key}" must start with a letter and use only letters, digits, "-" and "_".`,
      );
    }
  });
});

// ── Options and ownership ──

describe("createContinuity", () => {
  it("refuses invalid options before it watches anything", async () => {
    const { canvas, navigator } = threeCards();
    expect(() => createContinuity(canvas, { duration: 0 })).toThrow(
      "`duration` must be a finite number above 0, got 0.",
    );
    expect(() => createContinuity(canvas, { duration: Number.NaN })).toThrow(VisualError);
    expect(() => createContinuity(canvas, { easing: "" })).toThrow(
      "`easing` must be a CSS easing such as `ease-out`, got .",
    );
    expect(() => createContinuity(canvas, { onError: "log" as never })).toThrow(
      "`onError` must be a function.",
    );
    expect(() => createContinuity(document.createTextNode("x") as never)).toThrow(
      "createContinuity needs the deck canvas, the element that holds the slides.",
    );
    expect(continuityOf(canvas)).toBeUndefined();
    // Nothing was left watching: navigation flies nothing.
    navigator.next();
    await settle();
    expect(ours()).toEqual([]);
    expect(overlays(canvas)).toHaveLength(0);
  });

  it("keeps one controller per canvas, and none leaks into another deck", async () => {
    const first = threeCards();
    const second = threeCards();
    const one = control(first.canvas);
    expect(() => createContinuity(first.canvas)).toThrow(
      "This canvas already has a continuity controller: dispose it first.",
    );
    const two = control(second.canvas);
    expect(continuityOf(first.canvas)).toBe(one);
    expect(continuityOf(second.canvas)).toBe(two);
    first.navigator.next();
    await settle();
    // Both decks use the key `card`; only the deck that moved flies, inside its own canvas.
    expect(overlays(first.canvas)).toHaveLength(1);
    expect(overlays(second.canvas)).toHaveLength(0);
    expect(second.canvas.querySelectorAll(`[${CONTINUITY_COPY_ATTRIBUTE}]`)).toHaveLength(0);
    one.dispose();
    expect(continuityOf(first.canvas)).toBeUndefined();
    expect(() => control(first.canvas)).not.toThrow();
  });
});

// ── Which slide is current ──

describe("the current slide", () => {
  it("is the one not hidden and not inert, even while the slide being left is shown again", async () => {
    const { canvas, deck, navigator } = threeCards("fade");
    const continuity = control(canvas);
    expect(continuity.active).toBe(0);
    navigator.next();
    await settle();
    // The core's transition shows slide 0 again, inert, on top of nothing else.
    expect((deck.slides[0] as HTMLElement).hidden).toBe(false);
    expect((deck.slides[0] as HTMLElement).hasAttribute("inert")).toBe(true);
    expect(continuity.active).toBe(1);
    // When the transition ends and slide 0 is hidden, nothing new flies.
    const started = ours().length;
    animations.endAll();
    await settle();
    expect(continuity.active).toBe(1);
    expect(ours()).toHaveLength(started);
  });
});

// ── Flights ──

describe("a flight", () => {
  it("uses the last live layout after content/geometry changes before leaving without a transition", async () => {
    const { canvas, deck, navigator } = threeCards("none");
    control(canvas);
    const source = cardOf(deck.slides[0]);
    canvasBoxes.set(source, { x: 220, y: 280, w: 500, h: 200 });
    source.style.left = "220px";
    source.append(document.createElement("span"));
    await settle();
    navigator.next();
    await settle();
    expect(copiesIn(canvas)[1]?.style.left).toBe("220px");
    expect(copiesIn(canvas)[1]?.style.width).toBe("500px");
  });

  it("rejects unknown options before installing a controller", () => {
    const { canvas } = threeCards();
    let made: ReturnType<typeof createContinuity> | undefined;
    try {
      expect(() => {
        made = createContinuity(canvas, { duraton: 300 } as never);
      }).toThrow(/unknown option/);
      expect(continuityOf(canvas)).toBeUndefined();
      expect(overlays(canvas)).toHaveLength(0);
    } finally {
      made?.dispose();
    }
  });

  it("cancels partial animation creation and removes the overlay when a browser rejects it", async () => {
    const { canvas, navigator } = threeCards("none");
    const error = vi.fn();
    const continuity = control(canvas, { onError: error });
    const original = Element.prototype.animate;
    let count = 0;
    const spy = vi.spyOn(Element.prototype, "animate").mockImplementation(function (
      this: Element,
      frames,
      options,
    ) {
      if (++count === 2) throw new Error("Animation refused");
      return original.call(this, frames, options);
    });
    try {
      navigator.next();
      await settle();
      expect(continuity.running).toBe(false);
      expect(overlays(canvas)).toHaveLength(0);
      expect(animations.running()).toHaveLength(0);
      expect(error).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });

  it("moves a copy from the old box to the new one, forward, in canvas pixels", async () => {
    const { canvas, deck, navigator } = threeCards();
    const continuity = control(canvas);
    navigator.next();
    await settle();
    expect(continuity.running).toBe(true);
    const [layer] = overlays(canvas) as HTMLElement[];
    expect(layer?.getAttribute("aria-hidden")).toBe("true");
    expect(layer?.hasAttribute("inert")).toBe(true);
    const [target, source] = copiesIn(canvas);
    // The target's copy is drawn below the source's, which fades out on top of it.
    expect(target?.style.left).toBe("1200px");
    expect(target?.style.top).toBe("100px");
    expect(target?.style.width).toBe("600px");
    expect(target?.style.height).toBe("450px");
    expect(source?.style.left).toBe("100px");
    expect(source?.style.width).toBe("400px");
    for (const copy of [target, source]) {
      expect(copy?.hasAttribute(CONTINUITY_COPY_ATTRIBUTE)).toBe(true);
      expect(copy?.hasAttribute("data-continuity")).toBe(false);
      // At rest a copy is invisible: a flight that ends early never leaves one on screen.
      expect(copy?.style.opacity).toBe("0");
      expect(copy?.style.transform).toBe("");
    }
    const flights = ours();
    const of = (element: Element | undefined) => flights.find((call) => call.element === element);
    expect(of(target)?.keyframes).toEqual([
      { transform: "translate(-1100px, 100px) scale(0.6667, 0.6667)", opacity: 1 },
      { transform: "none", opacity: 1 },
    ]);
    expect(of(source)?.keyframes).toEqual([
      { transform: "none", opacity: 1 },
      { transform: "translate(1100px, -100px) scale(1.5, 1.5)", opacity: 0 },
    ]);
    expect(of(target)?.options).toEqual({ duration: 500, easing: EASING, fill: "none" });
    // The real elements only fade out while their copies fly: never a transform of their own.
    for (const real of [cardOf(deck.slides[0]), cardOf(deck.slides[1])]) {
      expect(of(real)?.keyframes).toEqual([{ opacity: 0 }, { opacity: 0 }]);
      expect(of(real)?.options.fill).toBe("none");
      expect(real.getAttribute("style")).toBeNull();
    }
    // When it ends, the copies go and the real elements show again.
    animations.endAll();
    await settle();
    expect(overlays(canvas)).toHaveLength(0);
    expect(continuity.running).toBe(false);
  });

  it("flies back too: from the slide being left to the one entered complete", async () => {
    const { canvas, navigator } = threeCards();
    navigator.next();
    animations.endAll();
    const continuity = control(canvas);
    navigator.previous();
    await settle();
    expect(continuity.active).toBe(0);
    const [target, source] = copiesIn(canvas);
    expect(target?.style.left).toBe("100px");
    expect(source?.style.left).toBe("1200px");
    expect(ours().find((call) => call.element === target)?.keyframes[0]).toEqual({
      transform: "translate(1100px, -100px) scale(1.5, 1.5)",
      opacity: 1,
    });
  });

  it("lands still on a jump between slides that are not neighbours", async () => {
    const { canvas, navigator } = threeCards();
    const continuity = control(canvas);
    navigator.go({ slide: 2, step: 0 });
    await settle();
    expect(continuity.active).toBe(2);
    expect(overlays(canvas)).toHaveLength(0);
    expect(ours()).toEqual([]);
  });

  it("lands still with reduced motion", async () => {
    media.matches = true;
    const { canvas, navigator } = threeCards();
    const continuity = control(canvas);
    navigator.next();
    await settle();
    expect(continuity.active).toBe(1);
    expect(ours()).toEqual([]);
  });

  it("skips an element a step still hides, and flies it once its step is revealed", async () => {
    const { canvas, navigator } = deckOf([
      () => body(shared("card", CARD0)),
      () => {
        const step = document.createElement("div");
        step.setAttribute("data-step", "1");
        step.append(shared("card", CARD1));
        return body(step);
      },
      () => body(shared("card", CARD2)),
    ]);
    const continuity = control(canvas);
    navigator.next();
    await settle();
    expect(continuity.active).toBe(1);
    // Entered at step 0: the card is still hidden, so nothing of ours runs.
    expect(overlays(canvas)).toHaveLength(0);
    expect(ours()).toEqual([]);
    navigator.next(); // reveals the step (the core's own fade)
    animations.endAll();
    navigator.next(); // to slide 2: the card was revealed when left
    await settle();
    expect(copiesIn(canvas).map((copy) => copy.style.left)).toEqual(["300px", "1200px"]);
    animations.endAll();
    await settle();
    navigator.previous(); // back into slide 1 complete: the card shows, so it flies back
    await settle();
    expect(continuity.active).toBe(1);
    expect(copiesIn(canvas).map((copy) => copy.style.left)).toEqual(["1200px", "300px"]);
  });

  it("never moves an element the core is animating: that element lands still", async () => {
    const { canvas, deck, navigator } = deckOf([
      () => body(shared("card", CARD0), shared("badge", CARD2)),
      () => body(shared("card", CARD1, { "data-animate": "fade" }), shared("badge", CARD0)),
    ]);
    const continuity = control(canvas);
    navigator.next();
    await settle();
    const card = cardOf(deck.slides[1]);
    // The core plays the card's entrance; continuity flies only the badge.
    expect(animations.running().some((call) => call.element === card)).toBe(true);
    expect(ours().some((call) => call.element === card)).toBe(false);
    expect(copiesIn(canvas).map((copy) => copy.textContent)).toEqual(["Card badge", "Card badge"]);
    expect(continuity.running).toBe(true);
  });

  it("finishes the flight still running before the next one starts", async () => {
    const { canvas, navigator } = threeCards();
    control(canvas);
    navigator.next();
    await settle();
    const [firstLayer] = overlays(canvas);
    const first = ours();
    navigator.next();
    await settle();
    expect(firstLayer?.isConnected).toBe(false);
    for (const call of first) expect(call.playState).not.toBe("running");
    expect(overlays(canvas)).toHaveLength(1);
    const [target, source] = copiesIn(canvas);
    expect(target?.style.left).toBe("300px");
    expect(source?.style.left).toBe("1200px");
  });

  it("without a transition, starts from the box measured while the old slide was visible", async () => {
    const { canvas, deck, navigator } = threeCards("none");
    control(canvas);
    const old = deck.slides[0] as HTMLElement;
    const records: MutationRecord[] = [];
    const watch = new MutationObserver((list) => records.push(...list));
    watch.observe(old, { attributes: true, attributeFilter: ["hidden", "inert", "style"] });
    navigator.next();
    await settle();
    watch.disconnect();
    // The old slide was hidden once and never shown again to be measured.
    expect(records.map((record) => record.attributeName)).toEqual(["hidden"]);
    expect(old.hidden).toBe(true);
    const [, source] = copiesIn(canvas);
    expect(source?.style.left).toBe("100px");
    expect(source?.style.top).toBe("200px");
  });

  it("reports a key used twice and flies nothing of that change", async () => {
    const onError = vi.fn();
    const { canvas, navigator } = deckOf([
      () => body(shared("card", CARD0), shared("badge", CARD2)),
      () => body(shared("card", CARD1), shared("badge", CARD0), shared("badge", CARD2)),
    ]);
    const continuity = control(canvas, { onError });
    navigator.next();
    await settle();
    expect(continuity.active).toBe(1);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(
      new VisualError(
        'data-continuity="badge" appears 2 times in one slide; each key names one element per slide.',
      ),
    );
    expect(overlays(canvas)).toHaveLength(0);
    expect(ours()).toEqual([]);
  });
});

// ── Final states: overview, print, check ──

describe("final states", () => {
  const flying = async () => {
    const setup = threeCards();
    const continuity = control(setup.canvas);
    setup.navigator.next();
    await settle();
    expect(continuity.running).toBe(true);
    return { ...setup, continuity };
  };

  it("finishes when the overview opens", async () => {
    const { canvas, continuity } = await flying();
    const layer = document.createElement("div");
    layer.setAttribute("data-slidebreeze-overview", "");
    canvas.append(layer);
    await settle();
    expect(continuity.running).toBe(false);
    expect(overlays(canvas)).toHaveLength(0);
    for (const call of ours()) expect(call.playState).not.toBe("running");
  });

  it("finishes when print pages are laid out, and before the browser prints", async () => {
    const pages = await flying();
    const layer = document.createElement("div");
    layer.setAttribute("data-slidebreeze-print", "");
    pages.canvas.append(layer);
    await settle();
    expect(pages.continuity.running).toBe(false);
    for (const cleanup of cleanups.splice(0).reverse()) cleanup();
    document.body.replaceChildren();

    const browser = await flying();
    window.dispatchEvent(new Event("beforeprint"));
    expect(browser.continuity.running).toBe(false);
    expect(overlays(browser.canvas)).toHaveLength(0);
  });

  it("leaves nothing visible behind when an outside tool finishes every animation", async () => {
    const { canvas, deck } = await flying();
    // What `check` does: finish all of the document's animations, then take the screenshot.
    for (const call of animations.running()) call.finish();
    for (const copy of copiesIn(canvas)) expect(copy.style.opacity).toBe("0");
    expect(cardOf(deck.slides[1]).getAttribute("style")).toBeNull();
    await settle();
    expect(overlays(canvas)).toHaveLength(0);
  });

  it("can be finished on request", async () => {
    const { canvas, continuity } = await flying();
    continuity.finish();
    expect(continuity.running).toBe(false);
    expect(overlays(canvas)).toHaveLength(0);
  });
});

// ── The custom element: lifecycle and copies ──

let tag = 0;
describe("continuityElement", () => {
  it("refuses invalid options when the class is made", () => {
    expect(() => continuityElement({ duration: -1 })).toThrow(
      "`duration` must be a finite number above 0, got -1.",
    );
  });

  it("shares one controller per deck and releases it when the last element leaves", async () => {
    const name = `deck-continuity-${++tag}`;
    customElements.define(name, continuityElement());
    const { canvas, deck, navigator } = deckOf([
      () => body(document.createElement(name), shared("card", CARD0)),
      () => body(document.createElement(name), shared("card", CARD1)),
      () => body(shared("card", CARD2)),
    ]);
    // The deck mounts every slide, then shows the first: that first settled slide lands still.
    await settle();
    const continuity = continuityOf(canvas);
    expect(continuity).toBeDefined();
    const hosts = [...canvas.querySelectorAll(name)];
    hosts[0]?.remove();
    expect(continuityOf(canvas)).toBe(continuity);
    navigator.next();
    await settle();
    expect(continuity?.running).toBe(true);
    hosts[1]?.remove();
    // Disconnection ends the flight, stops watching and frees the canvas.
    expect(continuityOf(canvas)).toBeUndefined();
    expect(continuity?.running).toBe(false);
    expect(overlays(canvas)).toHaveLength(0);
    for (const call of ours()) expect(call.playState).not.toBe("running");
    const before = ours().length;
    navigator.next();
    await settle();
    expect(ours()).toHaveLength(before);
    expect(deck.current).toBe(2);
  });

  it("does nothing inside a still copy: a thumbnail, a print page or its own flying copy", async () => {
    const name = `copy-continuity-${++tag}`;
    const probe = `copy-probe-${tag}`;
    const marked: boolean[] = [];
    customElements.define(name, continuityElement());
    customElements.define(
      probe,
      class extends HTMLElement {
        connectedCallback(): void {
          marked.push(this.closest(`[${CONTINUITY_COPY_ATTRIBUTE}]`) !== null);
        }
      },
    );
    const card = (box: Box) => {
      const element = shared("card", box);
      element.append(document.createElement(probe), document.createElement(name));
      return element;
    };
    const { canvas, deck, navigator } = deckOf([() => body(card(CARD0)), () => body(card(CARD1))]);
    expect(marked).toEqual([false, false]);
    await settle();
    const thumbnail = (deck.slides[0] as HTMLElement).cloneNode(true) as HTMLElement;
    thumbnail.removeAttribute("data-slide-index");
    thumbnail.setAttribute("data-slidebreeze-thumbnail", "");
    document.body.append(thumbnail);
    navigator.next();
    await settle();
    // Both copies were marked before they were inserted.
    expect(marked).toEqual([false, false, false, true, true]);
    // Only the two real elements hold the controller: removing them frees it.
    for (const host of deck.slides.map((slide) => slide.querySelector(name))) host?.remove();
    expect(continuityOf(canvas)).toBeUndefined();
  });

  it("is safe without a DOM: importing registers nothing", () => {
    const url = new NodeURL("../src/runtime/visuals/continuity.ts", import.meta.url).href;
    const output = execFileSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `const m = await import(${JSON.stringify(url)}); console.log(Object.keys(m).sort().join(","));
try { m.continuityElement(); } catch (error) { console.log(error.message); }`,
      ],
      { encoding: "utf8" },
    );
    expect(output.trim().split("\n")).toEqual([
      "CONTINUITY_ATTRIBUTE,CONTINUITY_COPY_ATTRIBUTE,canvasBox,continuityElement,continuityKeys,continuityOf,createContinuity",
      "continuityElement needs a browser: HTMLElement is not available.",
    ]);
  });
});
