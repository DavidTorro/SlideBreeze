/**
 * Shared-element continuity across slides (optional). An element marked `data-continuity="key"` on
 * one slide and the element with the same key on the next one are the same thing to the audience:
 * when the presentation moves between those slides, the thing flies from its old box to its new
 * one instead of fading out in one place and in at another.
 *
 * Only a deck that imports this module carries it, and importing it does nothing by itself: the
 * caller registers the custom element (`continuityElement`) or starts a controller on the canvas
 * (`createContinuity`). The core navigator, transitions and animations are untouched.
 *
 * How it stays out of the core's way:
 *
 * - **Current slide.** The navigator hides every slide but the current one, and a transition shows
 *   the slide being left again, `inert`, until it ends. So the current slide is the one that is
 *   neither `hidden` nor `inert`; it is read once the DOM changes are delivered, after the core
 *   has finished what was running and started what is new.
 * - **No View Transitions.** `document.startViewTransition` must wrap the DOM change to capture
 *   the old state, and the navigator changes the DOM synchronously on its own. Instead, two
 *   still copies (old look, new look) fly in a layer above the slides with the Web Animations
 *   API, and the real elements only fade out (`opacity`) while their copies fly.
 * - **Geometry.** Boxes are measured against the slide container, whose box is the whole canvas,
 *   so the window's scale and a transition's own move or zoom cancel out: canvas pixels.
 * - **Only when it is meaningful.** Next and previous between neighbour slides fly; any other
 *   jump, reduced motion, an element a step hides or one the core is animating lands still.
 * - **Final states.** Every flight ends at once on the next change, when the overview or print
 *   pages are laid out, before the browser prints, when the tab is hidden and on `finish()`.
 *   Copies rest at `opacity: 0` and every animation runs with `fill: "none"`: whatever ends it,
 *   nothing stays on screen. Copies are marked `data-slidebreeze-continuity-copy` before they are
 *   inserted, `inert` and hidden from assistive technology; focus is never moved.
 */
import { CANVAS_WIDTH } from "../canvas.ts";
import { DURATION, EASING } from "../motion.ts";
import { type Box, checkPositive, VisualError } from "./geometry.ts";
import { isStillCopy } from "./scene.ts";

/** The attribute that names a shared element: `data-continuity="hero"`. */
export const CONTINUITY_ATTRIBUTE = "data-continuity";
/** Marks the flying copies (and their layer), so copies never act as live elements. */
export const CONTINUITY_COPY_ATTRIBUTE = "data-slidebreeze-continuity-copy";

export interface ContinuityOptions {
  /** Length of a flight in ms; the core's 500 when missing. */
  readonly duration?: number;
  /** CSS easing of a flight; the core's ease-out when missing. */
  readonly easing?: string;
  /** Told why a change landed still: a key used twice or not a simple name. */
  onError?(error: unknown): void;
}

export interface ContinuityController {
  readonly canvas: HTMLElement;
  /** Index of the current slide (`data-slide-index`), or undefined while none is settled. */
  readonly active: number | undefined;
  /** Whether a flight is on screen. */
  readonly running: boolean;
  /** Ends the flight on screen at once; the real elements show in their place. */
  finish(): void;
  /** Ends the flight, stops watching the canvas and frees it for another controller. */
  dispose(): void;
}

export type ContinuityElementClass = new () => HTMLElement;

const SLIDE = "data-slide-index";
const STILL_LAYERS = ["data-slidebreeze-overview", "data-slidebreeze-print"];
const KEY = /^[A-Za-z][A-Za-z0-9_-]*$/;
/** Inherited text styles a copy takes from its original, since it leaves the slide's tree. */
const INHERITED = [
  "color",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "letter-spacing",
  "line-height",
  "text-align",
  "text-transform",
  "white-space",
];

const controllers = new WeakMap<HTMLElement, ContinuityController>();
const holders = new WeakMap<HTMLElement, number>();

/** Whether an element is a still copy: a thumbnail, a print page, or a flying copy. */
const isCopy = (element: Element): boolean =>
  isStillCopy(element) || element.closest(`[${CONTINUITY_COPY_ATTRIBUTE}]`) !== null;

/**
 * The box of `element` in canvas pixels, measured against its slide `container` (whose box is the
 * whole canvas, however the window scales it or a transition moves it). Undefined when either is
 * not laid out or has no size.
 */
export function canvasBox(element: Element, container: Element): Box | undefined {
  const outer = container.getBoundingClientRect();
  const inner = element.getBoundingClientRect();
  if (!(outer.width > 0) || !(inner.width > 0) || !(inner.height > 0)) return undefined;
  const scale = CANVAS_WIDTH / outer.width;
  return {
    x: (inner.left - outer.left) * scale,
    y: (inner.top - outer.top) * scale,
    w: inner.width * scale,
    h: inner.height * scale,
  };
}

/**
 * The shared elements of one slide by key. Throws a `VisualError`, changing nothing, for a key
 * that is not a simple name or one used more than once in the slide.
 */
export function continuityKeys(container: Element): Map<string, HTMLElement> {
  const found = new Map<string, HTMLElement[]>();
  for (const element of container.querySelectorAll<HTMLElement>(`[${CONTINUITY_ATTRIBUTE}]`)) {
    const key = element.getAttribute(CONTINUITY_ATTRIBUTE) ?? "";
    if (!KEY.test(key)) {
      throw new VisualError(
        `${CONTINUITY_ATTRIBUTE}="${key}" must start with a letter and use only letters, digits, "-" and "_".`,
      );
    }
    found.set(key, [...(found.get(key) ?? []), element]);
  }
  const keys = new Map<string, HTMLElement>();
  for (const [key, elements] of found) {
    if (elements.length > 1) {
      throw new VisualError(
        `${CONTINUITY_ATTRIBUTE}="${key}" appears ${elements.length} times in one slide; each key names one element per slide.`,
      );
    }
    keys.set(key, elements[0] as HTMLElement);
  }
  return keys;
}

/** The controller that owns a canvas, if any. */
export function continuityOf(canvas: HTMLElement): ContinuityController | undefined {
  return controllers.get(canvas);
}

function checkOptions(input: ContinuityOptions): ContinuityOptions {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new VisualError("Continuity options must be an object.");
  }
  for (const key of Object.keys(input)) {
    if (!["duration", "easing", "onError"].includes(key)) {
      throw new VisualError(`Continuity: unknown option \`${key}\`.`);
    }
  }
  const options = { ...input };
  if (options.duration !== undefined) checkPositive(options.duration, "duration");
  if (
    options.easing !== undefined &&
    (typeof options.easing !== "string" || options.easing.trim() === "")
  ) {
    throw new VisualError(
      `\`easing\` must be a CSS easing such as \`ease-out\`, got ${String(options.easing)}.`,
    );
  }
  if (options.onError !== undefined && typeof options.onError !== "function") {
    throw new VisualError("`onError` must be a function.");
  }
  return Object.freeze(options);
}

/** Whether a step hides the element: steps hide with `visibility` in their style attribute. */
function stepHidden(element: Element, container: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if ((node as HTMLElement).style?.getPropertyValue("visibility") === "hidden") return true;
    if (node === container) break;
  }
  return false;
}

/** The animations running on an element or on its ancestors inside the slide (not the slide). */
function runningOn(element: Element, container: Element): Animation[] {
  const running: Animation[] = [];
  for (let node: Element | null = element; node && node !== container; node = node.parentElement) {
    if (typeof node.getAnimations !== "function") continue;
    for (const animation of node.getAnimations()) {
      if (animation.playState === "running" || animation.pending) running.push(animation);
    }
  }
  return running;
}

const round = (value: number): number => Number(value.toFixed(4)) || 0;
/** The transform that draws a box laid out at `at` over the box `over`. */
const fit = (at: Box, over: Box): string =>
  `translate(${round(over.x - at.x)}px, ${round(over.y - at.y)}px) scale(${round(over.w / at.w)}, ${round(over.h / at.h)})`;

/** A still copy of `element`, marked before it is ever inserted, laid out at `box`. */
function copyOf(element: HTMLElement, box: Box): HTMLElement {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.setAttribute(CONTINUITY_COPY_ATTRIBUTE, "");
  for (const node of [copy, ...copy.querySelectorAll("*")]) {
    node.removeAttribute("id");
    node.removeAttribute(CONTINUITY_ATTRIBUTE);
    node.removeAttribute("autoplay");
  }
  const computed = element.ownerDocument.defaultView?.getComputedStyle?.(element);
  for (const property of INHERITED) {
    const value = computed?.getPropertyValue(property);
    if (value) copy.style.setProperty(property, value);
  }
  const styles: Record<string, string> = {
    position: "absolute",
    left: `${box.x}px`,
    top: `${box.y}px`,
    width: `${box.w}px`,
    height: `${box.h}px`,
    margin: "0",
    "box-sizing": "border-box",
    "transform-origin": "0 0",
    visibility: "visible",
    // At rest a copy is invisible: only its animation shows it.
    opacity: "0",
  };
  for (const [property, value] of Object.entries(styles)) copy.style.setProperty(property, value);
  copy.style.removeProperty("transform");
  return copy;
}

interface Pair {
  readonly source: HTMLElement;
  readonly target: HTMLElement;
  readonly from: Box;
  readonly to: Box;
  readonly sourceShown: boolean;
}

/**
 * Starts continuity on a mounted deck's canvas (the element that holds the `data-slide-index`
 * containers). One controller per canvas; options are checked before anything is watched.
 */
export function createContinuity(
  canvas: HTMLElement,
  input: ContinuityOptions = {},
): ContinuityController {
  if (
    typeof canvas !== "object" ||
    canvas === null ||
    (canvas as Node).nodeType !== 1 ||
    !canvas.ownerDocument
  ) {
    throw new VisualError(
      "createContinuity needs the deck canvas, the element that holds the slides.",
    );
  }
  const options = checkOptions(input);
  if (controllers.has(canvas)) {
    throw new VisualError("This canvas already has a continuity controller: dispose it first.");
  }
  const doc = canvas.ownerDocument;
  const win = doc.defaultView;
  const duration = options.duration ?? DURATION;
  const easing = options.easing ?? EASING;

  /** Boxes measured while each slide was current and still, for slides left without a transition. */
  const remembered = new Map<number, Map<string, Box>>();
  let active: number | undefined;
  let layer: HTMLElement | undefined;
  let flights: Animation[] = [];
  let waiting: (() => void) | undefined;
  let disposed = false;

  const slides = (): HTMLElement[] =>
    [...canvas.children].filter((child): child is HTMLElement => child.hasAttribute(SLIDE));
  const containerOf = (index: number): HTMLElement | undefined =>
    slides().find((slide) => Number(slide.getAttribute(SLIDE)) === index);
  const current = (): number | undefined => {
    const shown = slides().filter((slide) => !slide.hidden && !slide.hasAttribute("inert"));
    return shown.length === 1 ? Number(shown[0]?.getAttribute(SLIDE)) : undefined;
  };

  const firstActive = current();
  if (firstActive !== undefined) continuityKeys(containerOf(firstActive) as HTMLElement);
  const report = (error: unknown): void => {
    if (options.onError) options.onError(error);
    else console.error(error);
  };

  const finish = (): void => {
    const ending = flights;
    const shown = layer;
    flights = [];
    layer = undefined;
    // `fill: "none"` and copies at rest at `opacity: 0`: cancelling is exactly the final state.
    for (const animation of ending) animation.cancel();
    shown?.remove();
  };

  /** Measures the shared elements of the current slide once nothing moves them. */
  const remember = (index: number): void => {
    waiting?.();
    waiting = undefined;
    const container = containerOf(index);
    if (!container || container.hidden) return;
    let keys: Map<string, HTMLElement>;
    try {
      keys = continuityKeys(container);
    } catch {
      return;
    }
    const moving = [...keys.values()].flatMap((element) => runningOn(element, container));
    if (moving.length > 0) {
      // Measure once they end (finished or cancelled), if this slide is still current.
      let left = moving.length;
      const done = (): void => {
        if (--left === 0 && !disposed && active === index) remember(index);
      };
      for (const animation of moving) {
        animation.addEventListener("finish", done);
        animation.addEventListener("cancel", done);
      }
      waiting = () => {
        for (const animation of moving) {
          animation.removeEventListener?.("finish", done);
          animation.removeEventListener?.("cancel", done);
        }
      };
      return;
    }
    const boxes = new Map<string, Box>();
    for (const [key, element] of keys) {
      const box = canvasBox(element, container);
      if (box) boxes.set(key, box);
    }
    remembered.set(index, boxes);
  };

  const pairsOf = (from: number, to: number): Pair[] | undefined => {
    const fromContainer = containerOf(from);
    const toContainer = containerOf(to);
    if (!fromContainer || !toContainer) return undefined;
    let fromKeys: Map<string, HTMLElement>;
    let toKeys: Map<string, HTMLElement>;
    try {
      fromKeys = continuityKeys(fromContainer);
      toKeys = continuityKeys(toContainer);
    } catch (error) {
      // All or nothing: a slide with an invalid key flies nothing.
      report(error);
      return undefined;
    }
    // The slide being left is measured live while a transition shows it; otherwise from memory.
    const sourceShown = !fromContainer.hidden;
    const pairs: Pair[] = [];
    for (const [key, target] of toKeys) {
      const source = fromKeys.get(key);
      if (!source) continue;
      if (stepHidden(source, fromContainer) || stepHidden(target, toContainer)) continue;
      // The core owns an element it animates: no second transform on it.
      if (runningOn(target, toContainer).length > 0) continue;
      if (sourceShown && runningOn(source, fromContainer).length > 0) continue;
      const start = sourceShown ? canvasBox(source, fromContainer) : remembered.get(from)?.get(key);
      const end = canvasBox(target, toContainer);
      if (!start || !end) continue;
      pairs.push({ source, target, from: start, to: end, sourceShown });
    }
    return pairs;
  };

  const fly = (pairs: readonly Pair[]): void => {
    const overlay = doc.createElement("div");
    // Marked before insertion, so nothing inside ever connects as a live element.
    overlay.setAttribute(CONTINUITY_COPY_ATTRIBUTE, "");
    overlay.setAttribute("inert", "");
    overlay.setAttribute("aria-hidden", "true");
    const styles: Record<string, string> = {
      position: "absolute",
      inset: "0",
      overflow: "hidden",
      "pointer-events": "none",
      "z-index": "2",
    };
    for (const [property, value] of Object.entries(styles)) {
      overlay.style.setProperty(property, value);
    }
    const timing: KeyframeAnimationOptions = { duration, easing, fill: "none" };
    const copies = pairs.map((pair) => ({
      pair,
      target: copyOf(pair.target, pair.to),
      source: copyOf(pair.source, pair.from),
    }));
    // The old look is drawn above the new one and fades out on top of it: no dip in between.
    for (const { target, source } of copies) overlay.append(target, source);
    canvas.append(overlay);
    layer = overlay;

    const started: Animation[] = [];
    // Own each successful animation immediately, even if a later animate() throws.
    flights = started;
    const own = (animation: Animation): void => {
      started.push(animation);
      animation.finished?.catch(() => {});
    };
    for (const { pair, target, source } of copies) {
      own(
        target.animate(
          [
            { transform: fit(pair.to, pair.from), opacity: 1 },
            { transform: "none", opacity: 1 },
          ],
          timing,
        ),
      );
      own(
        source.animate(
          [
            { transform: "none", opacity: 1 },
            { transform: fit(pair.from, pair.to), opacity: 0 },
          ],
          timing,
        ),
      );
      const hidden: Keyframe[] = [{ opacity: 0 }, { opacity: 0 }];
      own(pair.target.animate(hidden, timing));
      if (pair.sourceShown) own(pair.source.animate(hidden, timing));
    }
    flights = started;
    const lead = started[0];
    const end = (): void => {
      if (layer !== overlay) return;
      finish();
      if (active !== undefined) remember(active);
    };
    lead?.addEventListener("finish", end);
    lead?.addEventListener("cancel", end);
  };

  const change = (from: number | undefined, to: number | undefined): void => {
    finish();
    if (to === undefined) return;
    const meaningful =
      from !== undefined &&
      Math.abs(to - from) === 1 &&
      win?.matchMedia?.("(prefers-reduced-motion: reduce)").matches !== true;
    const pairs = meaningful ? pairsOf(from, to) : undefined;
    const animates = typeof (containerOf(to) as HTMLElement | undefined)?.animate === "function";
    if (pairs && pairs.length > 0 && animates) {
      try {
        fly(pairs);
      } catch (error) {
        finish();
        report(error);
        remember(to);
      }
    } else remember(to);
  };

  const sync = (): void => {
    const next = current();
    if (next === undefined) return;
    if (next === active) {
      if (!layer) remember(next);
      return;
    }
    const from = active;
    active = next;
    change(from, next);
  };

  const observer = new (win?.MutationObserver ?? MutationObserver)((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (
          record.target === canvas &&
          node.nodeType === 1 &&
          STILL_LAYERS.some((name) => (node as Element).hasAttribute(name))
        ) {
          finish();
        }
      }
    }
    sync();
  });
  const onHidden = (): void => {
    if (doc.visibilityState === "hidden") finish();
  };
  observer.observe(canvas, {
    attributes: true,
    attributeFilter: ["hidden", "inert", "style", "class", "width", "height"],
    childList: true,
    subtree: true,
  });
  win?.addEventListener("beforeprint", finish);
  doc.addEventListener("visibilitychange", onHidden);
  active = firstActive;
  if (active !== undefined) remember(active);
  const onLayout = (): void => {
    if (!disposed && !layer && active !== undefined) remember(active);
  };
  win?.addEventListener("resize", onLayout);
  doc.fonts?.addEventListener?.("loadingdone", onLayout);
  doc.fonts?.ready?.then(onLayout).catch(report);

  const controller: ContinuityController = {
    canvas,
    get active() {
      return active;
    },
    get running() {
      return layer !== undefined;
    },
    finish,
    dispose() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      win?.removeEventListener("beforeprint", finish);
      win?.removeEventListener("resize", onLayout);
      doc.fonts?.removeEventListener?.("loadingdone", onLayout);
      doc.removeEventListener("visibilitychange", onHidden);
      waiting?.();
      waiting = undefined;
      finish();
      remembered.clear();
      if (controllers.get(canvas) === controller) controllers.delete(canvas);
    },
  };
  controllers.set(canvas, controller);
  return controller;
}

/** Holds the canvas's shared controller for one element; returns the release. */
function hold(canvas: HTMLElement, options: ContinuityOptions): () => void {
  if (!controllers.has(canvas)) createContinuity(canvas, options);
  holders.set(canvas, (holders.get(canvas) ?? 0) + 1);
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    const count = (holders.get(canvas) ?? 1) - 1;
    if (count > 0) {
      holders.set(canvas, count);
      return;
    }
    holders.delete(canvas);
    controllers.get(canvas)?.dispose();
  };
}

/**
 * A custom element class that turns continuity on for its deck while it is on a live slide. Put
 * one in each slide that has shared elements: all of a deck share one controller, released when
 * the last one leaves. It is not registered: the caller picks the tag, for example
 * `customElements.define("slide-continuity", continuityElement())`. The first element of a deck
 * decides the options. Inside a thumbnail, a print page or a flying copy it does nothing.
 */
export function continuityElement(input: ContinuityOptions = {}): ContinuityElementClass {
  const Base = globalThis.HTMLElement;
  if (typeof Base !== "function") {
    throw new TypeError("continuityElement needs a browser: HTMLElement is not available.");
  }
  const options = checkOptions(input);
  return class extends Base {
    #release: (() => void) | undefined;
    connectedCallback(): void {
      if (this.#release || isCopy(this)) return;
      const canvas = this.closest(`[${SLIDE}]`)?.parentElement;
      if (!canvas) return;
      try {
        this.#release = hold(canvas, options);
      } catch (error) {
        if (options.onError) options.onError(error);
        else console.error(error);
      }
    }
    disconnectedCallback(): void {
      const release = this.#release;
      this.#release = undefined;
      release?.();
    }
  };
}
