/**
 * Code that `check` runs inside the presentation page. Playwright sends each function to the
 * browser as its source text, so every function here is self-contained: it may only use its
 * arguments and the browser's globals, never something imported or defined elsewhere in this file.
 */

/** What the page holds once it has started. */
export interface PageDeck {
  /** The slide ids in presentation order, and how many steps each has. */
  readonly slides: readonly { readonly id: string; readonly steps: number }[];
  /** The message of the whole-presentation error screen of `dev`, if the page shows it. */
  readonly error: string | null;
}

/** Waits until the deck is mounted (or the error screen is up), and the fonts are loaded. */
export async function readDeck(): Promise<PageDeck> {
  const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()));
  for (;;) {
    const error = document.getElementById("slidebreeze-error");
    if (error) return { slides: [], error: JSON.parse(error.textContent ?? '""') as string };
    if (document.querySelector("[data-slide]")) break;
    await frame();
  }
  await document.fonts.ready;
  const containers = [...document.querySelectorAll<HTMLElement>("[data-slide-index]")];
  const slides = containers.map((container) => {
    // The distinct step numbers of the slide, as the runtime counts them (spec §10.1).
    const numbers = new Set(
      [...container.querySelectorAll<HTMLElement>("[data-step]")].map((element) =>
        Number(element.dataset.step),
      ),
    );
    return { id: container.dataset.slide ?? "", steps: numbers.size };
  });
  return { slides, error: null };
}

/**
 * Moves the presentation to an address (`#/3/2`) as someone editing it by hand would, then brings
 * every animation to its end so the position can be measured in its final state: finite animations
 * jump to their end and endless ones are dropped, as Playwright does for its own screenshots.
 *
 * @returns Whether the slide at `index` is the one on screen afterwards.
 */
export async function goToPosition({
  hash,
  index,
}: {
  hash: string;
  index: number;
}): Promise<boolean> {
  const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()));
  if (location.hash !== hash) {
    const moved = new Promise((done) => addEventListener("hashchange", done, { once: true }));
    location.hash = hash;
    await moved;
  }
  await frame();
  for (const animation of document.getAnimations()) {
    const end = animation.effect?.getComputedTiming().endTime;
    if (typeof end === "number" && Number.isFinite(end)) animation.finish();
    else animation.cancel();
  }
  await document.fonts.ready;
  await frame();
  await frame();
  const shown = document.querySelector<HTMLElement>(`[data-slide-index="${index}"]`);
  return shown !== null && !shown.hidden;
}

/** A box on the canvas, in CSS pixels of the 1920×1080 viewport. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Text that does not fit where it is shown. */
export interface TextOverflow {
  /** Out of the canvas, or out of a box of the slide. */
  readonly kind: "canvas" | "box";
  /** By how many pixels, rounded. */
  readonly by: number;
  /** For `box`: the box as a short selector (`div.h-[100px].w-[400px]`). */
  readonly box?: string;
  /** For `box`: whether the box cuts the text off (its `overflow` is not `visible`). */
  readonly clipped?: boolean;
}

/** One element of the slide on screen that shows text, as `check` measures it. */
export interface PageText {
  /** The start of its text, to name it in the report. */
  readonly text: string;
  /** The `text.yaml` it comes from and its keys (`dev` marks, spec §14.2); none if written in the design. */
  readonly file: string | null;
  readonly keys: readonly string[];
  /** One box per line of its text. */
  readonly lines: readonly Box[];
  readonly overflow: TextOverflow | null;
  /** Its color in sRGB (0–255) with the alpha it is painted with, opacity of its parents included. */
  readonly color: readonly [number, number, number, number] | null;
  /** In CSS pixels of the canvas. */
  readonly fontSize: number;
  readonly fontWeight: number;
}

/**
 * Measures every visible text of the slide at `index`: what is hidden, transparent or still waiting
 * for its step is left out. Text that goes past the canvas, or past a box that cuts it off or that
 * keeps it in its flow (a box with a fixed size), overflows; the tolerance is 1 px, plus the
 * half-leading of tight line heights, where the glyphs may pass the line box without harm.
 */
export function readTexts(index: number): PageText[] {
  const container = document.querySelector<HTMLElement>(`[data-slide-index="${index}"]`);
  if (!container) return [];
  const canvas = container.parentElement?.getBoundingClientRect() ?? {
    left: 0,
    top: 0,
    right: innerWidth,
    bottom: innerHeight,
  };
  const groups = new Map<Element, Text[]>();
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || !node.textContent?.trim()) continue;
    if (parent.closest("script, style, [data-slidebreeze-error]")) continue;
    const group = groups.get(parent);
    if (group) group.push(node as Text);
    else groups.set(parent, [node as Text]);
  }

  const past = (box: Box, outer: Box, slack: { x: number; y: number }): number =>
    Math.max(
      outer.left - box.left - slack.x,
      box.right - outer.right - slack.x,
      outer.top - box.top - slack.y,
      box.bottom - outer.bottom - slack.y,
      0,
    );
  // Any CSS color (hex, oklch, color-mix…) to sRGB, as the browser paints it.
  const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const toRgba = (css: string): [number, number, number, number] | null => {
    if (!paint || css === "" || css === "none" || css.startsWith("url(")) return null;
    paint.clearRect(0, 0, 1, 1);
    paint.fillStyle = "#000";
    paint.fillStyle = css;
    paint.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = paint.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const describe = (element: Element): string =>
    [element.localName, ...[...element.classList].slice(0, 3)].join(".");

  const texts: PageText[] = [];
  for (const [parent, nodes] of groups) {
    const style = getComputedStyle(parent);
    if (style.visibility !== "visible") continue;
    let opacity = 1;
    for (let element: Element | null = parent; element && element !== container; ) {
      opacity *= Number(getComputedStyle(element).opacity);
      element = element.parentElement;
    }
    if (opacity < 0.01) continue;
    const lines: Box[] = [];
    for (const node of nodes) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (rect.width > 0 && rect.height > 0) {
          lines.push({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
        }
      }
    }
    if (lines.length === 0) continue;
    const bounds: Box = {
      left: Math.min(...lines.map((line) => line.left)),
      top: Math.min(...lines.map((line) => line.top)),
      right: Math.max(...lines.map((line) => line.right)),
      bottom: Math.max(...lines.map((line) => line.bottom)),
    };
    const lineHeight = Number.parseFloat(style.lineHeight);
    const glyphs = Math.max(...lines.map((line) => line.bottom - line.top));
    const slack = {
      x: 1,
      y: 1 + (Number.isFinite(lineHeight) ? Math.max(0, (glyphs - lineHeight) / 2) : 0),
    };

    let overflow: TextOverflow | null = null;
    let hidden = false;
    // Out of the flow (positioned or moved) a text may leave the boxes around it on purpose, but
    // never its own box, nor a box that cuts it off.
    let escaped = false;
    for (let element: Element | null = parent; element && element !== container; ) {
      const box = getComputedStyle(element);
      const clips = box.overflowX !== "visible" || box.overflowY !== "visible";
      const rect = element.getBoundingClientRect();
      if (clips && (element.clientWidth <= 1 || element.clientHeight <= 1)) {
        hidden = true; // Text only for screen readers (`sr-only`).
        break;
      }
      if (!overflow && (clips || !escaped) && box.display !== "inline") {
        const inner: Box = clips
          ? {
              left: rect.left + element.clientLeft,
              top: rect.top + element.clientTop,
              right: rect.left + element.clientLeft + element.clientWidth,
              bottom: rect.top + element.clientTop + element.clientHeight,
            }
          : rect;
        const by = past(bounds, inner, slack);
        if (by > 0)
          overflow = { kind: "box", by: Math.round(by), box: describe(element), clipped: clips };
      }
      if (
        box.position === "absolute" ||
        box.position === "fixed" ||
        box.transform !== "none" ||
        box.translate !== "none"
      ) {
        escaped = true;
      }
      element = element.parentElement;
    }
    if (hidden) continue;
    const offCanvas = past(bounds, canvas, slack);
    if (!overflow && offCanvas > 0) overflow = { kind: "canvas", by: Math.round(offCanvas) };

    const marked = parent.closest("[data-slidebreeze-key]");
    const text = nodes
      .map((node) => node.textContent ?? "")
      .join("")
      .trim()
      .replace(/\s+/g, " ");
    const color = toRgba(parent instanceof SVGElement ? style.fill : style.webkitTextFillColor);
    texts.push({
      text: text.length > 60 ? `${text.slice(0, 57)}…` : text,
      file: marked?.getAttribute("data-slidebreeze-file") ?? null,
      keys: marked?.getAttribute("data-slidebreeze-key")?.split(" ") ?? [],
      lines,
      overflow,
      color: color ? [color[0], color[1], color[2], color[3] * opacity] : null,
      fontSize: Number.parseFloat(style.fontSize),
      fontWeight: Number.parseFloat(style.fontWeight),
    });
  }
  return texts;
}

/**
 * Hides the glyphs of every text, and only them, so a screenshot shows what lies under the text.
 * `color` stays as it is: borders and icons drawn with `currentColor` keep their look.
 */
export function hideText(hidden: boolean): Promise<void> {
  document.getElementById("slidebreeze-check-hide-text")?.remove();
  if (hidden) {
    const style = document.createElement("style");
    style.id = "slidebreeze-check-hide-text";
    style.textContent = `*, *::before, *::after {
  -webkit-text-fill-color: transparent !important;
  -webkit-text-stroke: 0 !important;
  text-shadow: none !important;
  text-decoration-color: transparent !important;
}
svg text, svg tspan { fill: transparent !important; stroke: transparent !important; }`;
    document.head.append(style);
  }
  return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
}

/**
 * Samples the pixels of a screenshot (a base64 PNG of the canvas) inside the line boxes of each
 * text, up to about 4000 per text.
 *
 * @returns For each text, its samples as flat `r, g, b` triples.
 */
export async function sampleBackgrounds({
  png,
  texts,
}: {
  png: string;
  texts: readonly (readonly Box[])[];
}): Promise<number[][]> {
  const bytes = Uint8Array.from(atob(png), (char) => char.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext("2d");
  if (!context) return texts.map(() => []);
  context.drawImage(bitmap, 0, 0);
  const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
  return texts.map((lines) => {
    const boxes = lines.map((line) => ({
      left: Math.max(0, Math.floor(line.left)),
      top: Math.max(0, Math.floor(line.top)),
      right: Math.min(width, Math.ceil(line.right)),
      bottom: Math.min(height, Math.ceil(line.bottom)),
    }));
    const area = boxes.reduce(
      (sum, box) => sum + Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top),
      0,
    );
    const stride = Math.max(1, Math.ceil(Math.sqrt(area / 4000)));
    const samples: number[] = [];
    for (const box of boxes) {
      for (let y = box.top; y < box.bottom; y += stride) {
        for (let x = box.left; x < box.right; x += stride) {
          const at = (y * width + x) * 4;
          samples.push(data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0);
        }
      }
    }
    return samples;
  });
}

/** An image of a slide, once it has loaded or failed. */
export interface PageImage {
  /** The address it was asked for, absolute. */
  readonly src: string;
  readonly broken: boolean;
  /** Marks of the element (`dev`, spec §14.2): the `text.yaml` and key its address comes from. */
  readonly file: string | null;
  readonly keys: readonly string[];
}

/** What a slide shows besides its design: the error box of `dev`, and its images. */
export interface PageSlide {
  readonly index: number;
  /** The message of its error box, if it shows one instead of the slide. */
  readonly error: string | null;
  readonly images: readonly PageImage[];
}

/**
 * Reads the error box and the images of each slide, after waiting (up to 10 s) for every image to
 * load or fail. All slides are mounted when the presentation starts, so their images load at once.
 */
export async function readSlides(indexes: readonly number[]): Promise<PageSlide[]> {
  const settle = (image: HTMLImageElement): Promise<unknown> =>
    image.complete
      ? Promise.resolve()
      : new Promise((done) => {
          image.addEventListener("load", done, { once: true });
          image.addEventListener("error", done, { once: true });
          setTimeout(done, 10_000);
        });
  return Promise.all(
    indexes.map(async (index) => {
      const container = document.querySelector<HTMLElement>(`[data-slide-index="${index}"]`);
      const box = container?.querySelector("[data-slidebreeze-error]");
      const images = [...(container?.querySelectorAll("img") ?? [])];
      await Promise.all(images.map(settle));
      return {
        index,
        error: box ? (box.textContent ?? "") : null,
        images: images
          .filter((image) => image.currentSrc || image.src)
          .map((image) => ({
            src: image.currentSrc || image.src,
            broken: image.naturalWidth === 0,
            file: image.getAttribute("data-slidebreeze-file"),
            keys: image.getAttribute("data-slidebreeze-key")?.split(" ") ?? [],
          })),
      };
    }),
  );
}

/**
 * Whether the slide at `index` has a heading (`h1`–`h6`) with text that people can see or screen
 * readers can read (spec §18): one only for screen readers (`sr-only`) counts; one hidden from
 * them (`aria-hidden`), not displayed or in a step still hidden does not. A slide that shows its
 * error box counts as titled: `slide-error` already says what is wrong.
 */
export function hasTitle(index: number): boolean {
  const container = document.querySelector(`[data-slide-index="${index}"]`);
  if (container?.querySelector("[data-slidebreeze-error]")) return true;
  return [...(container?.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6") ?? [])].some(
    (heading) =>
      heading.textContent?.trim() !== "" &&
      heading.closest('[aria-hidden="true"]') === null &&
      heading.checkVisibility({ visibilityProperty: true }),
  );
}
