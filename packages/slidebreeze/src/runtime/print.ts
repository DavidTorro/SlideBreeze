/**
 * Print mode (spec §15): Ctrl+P / Cmd+P gives one complete page per slide, in its final state,
 * with nothing the runtime draws over the canvas. `slidebreeze pdf` asks for the same pages from
 * outside (`PRINT_BRIDGE`), with a range of slides or one page per step.
 *
 * The pages are still copies of the slides (the overview's final state, §11.3) in a layer of the
 * canvas that only the print styles show. The slides themselves are never touched, so printing
 * leaves the presentation exactly where it was.
 */
import { finalState } from "./animations.ts";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "./canvas.ts";
import type { Deck } from "./deck.ts";
import { applySteps, collectSteps } from "./steps.ts";

/** What to print. Slides are counted from 1, like the address (`#/3`) and `--slides 1-5`. */
export interface PrintOptions {
  /** First slide to print; 1 when missing. */
  readonly from?: number;
  /** Last slide to print; the last one when missing. */
  readonly to?: number;
  /** One page per step of each slide, from 0 revealed to all of them, instead of one per slide. */
  readonly steps?: boolean;
  /**
   * Exactly these slides, in this order (`--slides 1,3,5-7`), instead of `from`–`to`. Internal, for
   * `slidebreeze pdf`.
   */
  readonly slides?: readonly number[];
}

/** One printed page: a slide (from 1) with `step` steps revealed. */
export interface PrintPage {
  readonly slide: number;
  readonly id: string;
  readonly step: number;
}

export interface PrintMode {
  /** Whether the pages are laid out. */
  readonly active: boolean;
  /**
   * Lays out the pages at once, replacing any earlier ones, and resolves with them once their
   * fonts, images and video frames are ready. Rejects with a `RangeError` for a range outside the
   * presentation, leaving everything as it was.
   */
  enter(options?: PrintOptions): Promise<readonly PrintPage[]>;
  /** Removes the pages. */
  exit(): void;
}

/** The entry `slidebreeze pdf` uses, on `window[PRINT_BRIDGE]`. Internal: not for slides. */
export type PrintBridge = Pick<PrintMode, "enter" | "exit">;
export const PRINT_BRIDGE = "__slidebreezePrint";

/** How long to wait for a video's first frame before printing it as it is. */
export const FRAME_TIMEOUT = 5000;

/** Reuse selectors in the shipped template instead of repeating their full attribute names. */
const ATTRIBUTE_PREFIX = "data-slidebreeze-";
const PRINT_ATTRIBUTE = `${ATTRIBUTE_PREFIX}print`;
const PAGE_ATTRIBUTE = `${ATTRIBUTE_PREFIX}page`;
const SHEET_ATTRIBUTE = `${ATTRIBUTE_PREFIX}sheet`;
const STYLE_ATTRIBUTE = `${PRINT_ATTRIBUTE}-style`;
const CANVAS_SELECTOR = `[${ATTRIBUTE_PREFIX}canvas]`;
const SLIDE_SELECTOR = "[data-slide-index]";
const PAGE_SELECTOR = `[${PAGE_ATTRIBUTE}]`;
const SHEET_SELECTOR = `[${SHEET_ATTRIBUTE}]`;
const PRINT_SELECTOR = `[${PRINT_ATTRIBUTE}]`;
const ORIGINAL_SELECTOR = `${CANVAS_SELECTOR}>${SLIDE_SELECTOR}`;
const COPY_SELECTOR = `${SHEET_SELECTOR}>${PAGE_SELECTOR}`;

/** Shared declarations keep priority and print flow consistent across copies and fallback slides. */
const PRINT_BLOCK = "display:block!important";
const PRINT_OVERFLOW = "overflow:visible!important";
const PRINT_STATIC = "position:static!important";
const PRINT_HEIGHT = "height:auto!important";

/**
 * The print styles request the canvas size, 1:1 with no margins. If the print system substitutes
 * narrower paper, a sheet reserves the fitted footprint while a transform scales the fixed
 * 1920×1080 layout without reflow (WebKit's layout zoom can change descendant line wrapping).
 * Container units measure the print parent, not the screen; atan2/tan avoids newer typed division.
 * Notes replace the page inside its sheet and keep their own layout. The direct-slide fallback
 * uses a negative margin for its scaled footprint and a base-layer override for Tailwind's
 * important [hidden] rule. Only copies are printed; without them the slides themselves are,
 * with every step revealed. The overview, the progress bar, the screen reader status next to the
 * canvas and anything else over the canvas never are. Written tight: it ships in every HTML.
 */
export const PRINT_CSS = `@page { size: ${CANVAS_WIDTH}px ${CANVAS_HEIGHT}px; margin: 0; }
${PRINT_SELECTOR}{display:none}
@media print{
html,body{${PRINT_HEIGHT};${PRINT_OVERFLOW};print-color-adjust: exact;-webkit-print-color-adjust:exact}
:has(>${CANVAS_SELECTOR}){${PRINT_STATIC};${PRINT_OVERFLOW}}
${CANVAS_SELECTOR}{${PRINT_STATIC};width:auto!important;${PRINT_HEIGHT};${PRINT_OVERFLOW};transform:none!important;container-type:inline-size}
${CANVAS_SELECTOR}>:not(${SLIDE_SELECTOR},${PRINT_SELECTOR}),${CANVAS_SELECTOR}~*,${CANVAS_SELECTOR}:has(>${PRINT_SELECTOR})>${SLIDE_SELECTOR}{display:none!important}
${PRINT_SELECTOR}{${PRINT_BLOCK}}
${PAGE_SELECTOR},${ORIGINAL_SELECTOR}{${PRINT_BLOCK};position:relative!important;inset:auto!important;width:${CANVAS_WIDTH}px!important;height:${CANVAS_HEIGHT}px!important;overflow:hidden!important;break-inside:avoid}
${SHEET_SELECTOR}:has(>${PAGE_SELECTOR}){position:relative;width:min(100%,${CANVAS_WIDTH}px);aspect-ratio:${CANVAS_WIDTH}/${CANVAS_HEIGHT};overflow:hidden;break-inside:avoid}
${COPY_SELECTOR}{position:absolute!important;inset:0!important}
${COPY_SELECTOR},${ORIGINAL_SELECTOR}{transform:scale(min(1,tan(atan2(100cqw,${CANVAS_WIDTH}px))))!important;transform-origin:0 0!important}
${ORIGINAL_SELECTOR}{margin-bottom:calc(min(100cqw,${CANVAS_WIDTH}px)*${CANVAS_HEIGHT / CANVAS_WIDTH} - ${CANVAS_HEIGHT}px)}
@layer base{${CANVAS_SELECTOR}:not(:has(>${PRINT_SELECTOR}))>${SLIDE_SELECTOR}{${PRINT_BLOCK}}}
${SHEET_SELECTOR}+${SHEET_SELECTOR},${SLIDE_SELECTOR}~${SLIDE_SELECTOR}{break-before:page}
${ORIGINAL_SELECTOR} [data-step]{visibility:visible!important}
${CANVAS_SELECTOR} :focus{outline:none!important}
}
`;

/** Adds the print styles to the document, once. */
export function installPrintStyles(doc: Document): void {
  if (doc.querySelector(`style[${STYLE_ATTRIBUTE}]`)) return;
  const style = doc.createElement("style");
  style.setAttribute(STYLE_ATTRIBUTE, "");
  style.textContent = PRINT_CSS;
  doc.head.append(style);
}

/**
 * The pages to print: each slide from `from` to `to`, in its final state, or each of its steps.
 *
 * @param steps How many steps each slide has.
 */
export function printPlan(
  ids: readonly string[],
  steps: readonly number[],
  options: PrintOptions = {},
): PrintPage[] {
  const { from = 1, to = ids.length } = options;
  const invalid = (selection: string | number): RangeError =>
    new RangeError(
      `There is no slide ${selection}: the presentation has slides 1 to ${ids.length}.`,
    );
  let chosen: readonly number[];
  if (options.slides !== undefined) {
    const wrong = options.slides.find(
      (slide) => !Number.isInteger(slide) || slide < 1 || slide > ids.length,
    );
    if (wrong !== undefined || options.slides.length === 0) {
      throw invalid(wrong ?? "to print");
    }
    chosen = options.slides;
  } else {
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 1 ||
      to > ids.length ||
      from > to
    ) {
      throw invalid(`range ${from}-${to}`);
    }
    chosen = Array.from({ length: to - from + 1 }, (_, index) => from + index);
  }
  const pages: PrintPage[] = [];
  for (const slide of chosen) {
    const id = ids[slide - 1] as string;
    const last = steps[slide - 1] ?? 0;
    for (let step = options.steps ? 0 : last; step <= last; step++) pages.push({ slide, id, step });
  }
  return pages;
}

/** Video attributes an image does not take. */
const MEDIA_ATTRIBUTES = new Set([
  "src",
  "poster",
  "controls",
  "controlslist",
  "autoplay",
  "loop",
  "muted",
  "preload",
  "playsinline",
  "crossorigin",
  "disablepictureinpicture",
  "disableremoteplayback",
]);

/** The frame a video shows right now, as an image address; undefined when it has none. */
function frameOf(video: HTMLVideoElement): string | undefined {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return undefined;
  try {
    const canvas = video.ownerDocument.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return undefined;
    context.drawImage(video, 0, 0);
    return canvas.toDataURL("image/png");
  } catch {
    return undefined;
  }
}

/** The first frame of a video, read from a silent copy so the one on screen keeps playing. */
function firstFrame(video: HTMLVideoElement): Promise<string | undefined> {
  return new Promise((resolve) => {
    const probe = video.cloneNode(true) as HTMLVideoElement;
    probe.removeAttribute("autoplay");
    probe.muted = true;
    probe.preload = "auto";
    const done = (frame: string | undefined): void => {
      clearTimeout(timer);
      resolve(frame);
    };
    const timer = setTimeout(() => done(undefined), FRAME_TIMEOUT);
    probe.addEventListener("loadeddata", () => done(frameOf(probe)), { once: true });
    probe.addEventListener("error", () => done(undefined), { once: true });
    probe.load?.();
  });
}

const decoded = (image: HTMLImageElement): Promise<void> =>
  image.decode ? image.decode().catch(() => undefined) : Promise.resolve();

/**
 * Turns the copy of a video into a still image (spec §15): its poster, or else its first frame.
 * When no frame can be read at once, the copy stays (without controls) until one arrives.
 */
function printVideo(copy: HTMLVideoElement, original: HTMLVideoElement): Promise<void> {
  for (const name of ["controls", "autoplay", "loop"]) copy.removeAttribute(name);
  const doc = copy.ownerDocument;
  const fit =
    doc.defaultView?.getComputedStyle(original).getPropertyValue("object-fit") || "contain";
  const image = doc.createElement("img");
  for (const { name, value } of [...copy.attributes]) {
    if (!MEDIA_ATTRIBUTES.has(name)) image.setAttribute(name, value);
  }
  image.alt = "";
  image.style.setProperty("object-fit", fit);
  const show = (src: string | undefined): Promise<void> => {
    if (!src) return Promise.resolve();
    image.src = src;
    if (copy.parentNode) copy.replaceWith(image);
    return decoded(image);
  };

  const poster = copy.getAttribute("poster");
  if (poster) return show(poster);
  if (original.currentTime === 0) {
    const frame = frameOf(original);
    if (frame) return show(frame);
  }
  // A video that is playing shows its current frame until the first one is read.
  const shown = show(frameOf(original));
  return Promise.all([shown, firstFrame(original).then(show)]).then(() => undefined);
}

/** A fitted sheet holding a fixed-layout still page; collects what its media has to wait for. */
function pageOf(container: HTMLElement, page: PrintPage, waits: Promise<void>[]): HTMLElement {
  const copy = finalState(container);
  copy.removeAttribute("data-slide-index");
  copy.setAttribute(PAGE_ATTRIBUTE, `${page.slide}/${page.step}`);
  const originals = container.querySelectorAll("video");
  copy.querySelectorAll("video").forEach((video, index) => {
    const original = originals[index];
    if (original) waits.push(printVideo(video, original));
  });
  applySteps(collectSteps(copy), page.step);
  for (const image of copy.querySelectorAll("img")) waits.push(decoded(image));
  const sheet = container.ownerDocument.createElement("div");
  sheet.setAttribute(SHEET_ATTRIBUTE, "");
  sheet.append(copy);
  return sheet;
}

/**
 * The print mode of a mounted deck.
 *
 * @param settle Brings every animation to its end before the slides are copied, so none is caught
 * half-way (the player passes `animations.finish`).
 */
export function createPrintMode(deck: Deck, settle: () => void = () => {}): PrintMode {
  const canvas = deck.slides[0]?.parentElement;
  const doc = canvas?.ownerDocument ?? document;
  installPrintStyles(doc);
  let layer: HTMLElement | undefined;

  const exit = (): void => {
    layer?.remove();
    layer = undefined;
  };

  return {
    get active() {
      return layer !== undefined;
    },
    enter(options = {}) {
      let pages: PrintPage[];
      try {
        pages = printPlan(
          deck.slides.map((container) => container.dataset.slide ?? ""),
          deck.slides.map((container) => collectSteps(container).levels.length),
          options,
        );
      } catch (error) {
        return Promise.reject(error);
      }
      exit();
      if (!canvas) return Promise.resolve(pages);
      settle();
      const waits: Promise<void>[] = [];
      layer = doc.createElement("div");
      layer.setAttribute(PRINT_ATTRIBUTE, "");
      layer.setAttribute("inert", "");
      layer.setAttribute("aria-hidden", "true");
      layer.append(
        ...pages.map((page) => pageOf(deck.slides[page.slide - 1] as HTMLElement, page, waits)),
      );
      canvas.append(layer);
      const fonts = doc.fonts?.ready.then(() => undefined) ?? Promise.resolve();
      return Promise.all([...waits, fonts]).then(() => pages);
    },
    exit,
  };
}

/**
 * Follows the browser's print (Ctrl+P / Cmd+P: every slide in its final state, laid out before the
 * browser lays out the pages and removed after) and offers the print mode on `window[PRINT_BRIDGE]`.
 * Pages asked for from outside stay until `exit()`, whatever the browser's print does. Returns a
 * function that stops both and removes the pages.
 */
export function bindPrint(win: Window, mode: PrintMode): () => void {
  let byBrowser = false;
  const before = (): void => {
    if (mode.active) return;
    byBrowser = true;
    mode.enter().catch(() => undefined);
  };
  const after = (): void => {
    if (!byBrowser) return;
    byBrowser = false;
    mode.exit();
  };
  const bridge: PrintBridge = {
    enter(options) {
      byBrowser = false;
      return mode.enter(options);
    },
    exit() {
      byBrowser = false;
      mode.exit();
    },
  };
  const slots = win as unknown as Record<string, PrintBridge | undefined>;
  win.addEventListener("beforeprint", before);
  win.addEventListener("afterprint", after);
  slots[PRINT_BRIDGE] = bridge;
  return () => {
    win.removeEventListener("beforeprint", before);
    win.removeEventListener("afterprint", after);
    if (slots[PRINT_BRIDGE] === bridge) delete slots[PRINT_BRIDGE];
    mode.exit();
  };
}
