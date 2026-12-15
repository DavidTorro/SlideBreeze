import { makeAccessible } from "./accessibility.ts";
import { AnimateError } from "./presets.ts";
import { mount, StepError } from "./render.ts";
import { sectionCover } from "./section-cover.ts";
import { expandSections, groupSections, type Section, type SectionEntry } from "./sections.ts";
import { createText, isSlideDefinition } from "./slide.ts";

/** What the Vite plugin turns a `text.yaml` file into. */
export interface TextModule {
  /** Path of the YAML file relative to the presentation root, used in error messages. */
  readonly file: string;
  readonly data: unknown;
}

export interface SlideSource {
  /** Path of the slide folder relative to the presentation root. */
  readonly dir: string;
  /** The module namespace of `slide.tsx`. */
  readonly module: { readonly default?: unknown };
  readonly text: TextModule;
  /**
   * Why the slide could not be loaded (a file that does not compile, in `dev`): shown in place of
   * the slide, already formatted with its file, line and code.
   */
  readonly error?: string | undefined;
}

/** A slide of the presentation, as listed in `presentation.json`. */
export interface DeckSlide extends SlideSource {
  readonly cover?: boolean;
  readonly id: string;
  readonly section?: string | undefined;
}

export interface DeckOptions {
  readonly sections?: readonly SectionEntry[];
  /** Language of the presentation (`lang` in presentation.json), for number formats. */
  readonly lang: string;
  /**
   * Marks each element that shows a YAML value with its file and key (`data-slidebreeze-file`,
   * `data-slidebreeze-key`), for `check`. Only `dev` asks for it; the final HTML never has them.
   */
  readonly marks?: boolean;
}

export interface Deck {
  /** One container per slide, in presentation order, each with `data-slide="<id>"`. */
  readonly slides: readonly HTMLElement[];
  /** Consecutive slides that share a `section`, for the overview. */
  readonly sections: readonly Section[];
  readonly lang: string;
  /** Position of the visible slide. */
  readonly current: number;
  /**
   * Shows the slide at `index` and hides the others. A new slide is announced to screen readers, and
   * a focus inside the slide being left moves to the canvas (spec §18).
   */
  show(index: number): void;
  /** Renders one slide again with new code, text or a load error (hot updates in `dev`). */
  update(index: number, source: Partial<Pick<SlideSource, "module" | "text" | "error">>): void;
}

/** Renders one slide into `container`. Errors are shown in place so they are visible in `dev`. */
export function mountSlide(
  source: SlideSource,
  container: Element,
  { marks = false }: { marks?: boolean } = {},
): void {
  if (source.error !== undefined) {
    // dev already printed it in its terminal.
    showError(new Error(source.error), container, { log: false });
    return;
  }
  try {
    const slide = source.module.default;
    if (!isSlideDefinition(slide)) {
      throw new Error(`${source.dir}/slide.tsx must \`export default defineSlide(...)\`.`);
    }
    const text = createText(source.text.data, source.text.file, { marks });
    mount(slide.render({ text }), container);
  } catch (error) {
    showError(
      error instanceof StepError || error instanceof AnimateError
        ? new Error(`${source.dir}/slide.tsx: ${error.message}`)
        : error,
      container,
    );
  }
}

/**
 * Shows an error in place of what `container` holds, in the same box everywhere in `dev`. It is also
 * logged to the console, unless `log` is false (an error `dev` has already printed).
 */
export function showError(
  error: unknown,
  container: Element,
  { log = true }: { log?: boolean } = {},
): void {
  if (log) console.error(error);
  const doc = container.ownerDocument;
  const box = doc.createElement("pre");
  box.setAttribute("data-slidebreeze-error", "");
  box.setAttribute(
    "style",
    // Sized for the 1920×1080 canvas, filling the slide, so it can be read once scaled down.
    "box-sizing:border-box;width:100%;height:100%;margin:0;padding:64px;overflow:auto;font:28px/1.5 ui-monospace,monospace;white-space:pre-wrap;color:#ffd7d7;background:#3b0d0d",
  );
  box.textContent = error instanceof Error ? error.message : String(error);
  container.replaceChildren(box);
}

/**
 * Mounts every slide on the canvas when the presentation starts, each in its own full-canvas
 * container, in the order of `presentation.json` (spec §7.1). Only the first one is visible. A slide
 * that fails shows its error in its own container; the others are mounted all the same.
 */
export function createDeck(
  canvas: HTMLElement,
  slides: readonly DeckSlide[],
  options: DeckOptions,
): Deck {
  const doc = canvas.ownerDocument;
  const sources = expandSections(slides, options.sections, sectionCover);
  const containers = sources.map((slide, index) => {
    const container = doc.createElement("div");
    container.setAttribute("data-slide", slide.id);
    if (slide.cover) container.setAttribute("data-slidebreeze-section-cover", "");
    container.setAttribute("data-slide-index", String(index));
    container.style.setProperty("position", "absolute");
    container.style.setProperty("inset", "0");
    return container;
  });
  canvas.replaceChildren(...containers);
  const announce = makeAccessible(canvas, containers, doc);
  const marks = { marks: options.marks ?? false };
  sources.forEach((slide, index) => {
    mountSlide(slide, containers[index] as HTMLElement, marks);
  });

  let current = 0;
  const checkIndex = (index: number): void => {
    if (!Number.isInteger(index) || index < 0 || index >= containers.length) {
      throw new RangeError(
        `There is no slide ${index}: the presentation has slides 0 to ${containers.length - 1}.`,
      );
    }
  };
  const show = (index: number): void => {
    checkIndex(index);
    if (index !== current) {
      // A focused control of the slide being left would hide with it: the canvas keeps the focus.
      const leaving = containers[current] as HTMLElement;
      if (leaving.contains(doc.activeElement)) canvas.focus({ preventScroll: true });
      announce(index);
    }
    current = index;
    containers.forEach((container, position) => {
      container.hidden = position !== index;
    });
  };
  show(0);

  return {
    slides: containers,
    sections: groupSections(sources),
    lang: options.lang,
    get current() {
      return current;
    },
    show,
    update(index, source) {
      checkIndex(index);
      const next = { ...(sources[index] as DeckSlide), ...source };
      sources[index] = next;
      mountSlide(next, containers[index] as HTMLElement, marks);
    },
  };
}
