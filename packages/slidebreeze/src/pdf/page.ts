/**
 * Code that `pdf` runs inside the final HTML. Playwright sends each function to the browser as its
 * source text, so every function here is self-contained: it may only use its arguments and the
 * browser's globals, never something imported or defined elsewhere in this file.
 */
import type { RichNode } from "../runtime/rich-text.ts";

/** A4 portrait with the slide at the full width of the page, inside its margins (S4). */
export const NOTES_PAGE = { width: 210, height: 297, margin: 12 } as const;
const MM = 96 / 25.4;
/** How much a 1920×1080 slide is scaled down to fill the width of an A4 page inside its margins. */
export const NOTES_SCALE = ((NOTES_PAGE.width - 2 * NOTES_PAGE.margin) * MM) / 1920;

/** Print styles of the notes pages: added by `pdf` only, never part of the final HTML. */
export const NOTES_CSS = `@page { size: ${NOTES_PAGE.width}mm ${NOTES_PAGE.height}mm; margin: ${NOTES_PAGE.margin}mm; }
@media print {
  html, html body, html body [data-slidebreeze-canvas] { background: #fff !important; }
  html body [data-slidebreeze-canvas] { width: auto !important; }
  [data-slidebreeze-notes-sheet] { display: block; }
  [data-slidebreeze-notes-sheet] + [data-slidebreeze-notes-sheet] { break-before: page; }
  [data-slidebreeze-notes-frame] { width: ${1920 * NOTES_SCALE}px; height: ${1080 * NOTES_SCALE}px; overflow: hidden; break-inside: avoid; }
  [data-slidebreeze-notes-frame] > [data-slidebreeze-page] { transform-origin: 0 0; scale: ${NOTES_SCALE}; }
  [data-slidebreeze-notes] { margin: 8mm 0 0; color: #000 !important; font-family: var(--font-body), sans-serif; font-size: 12pt; font-weight: 400; line-height: 1.5; text-align: start; white-space: pre-line; overflow-wrap: anywhere; }
}
`;

/** A problem the page shows: a slide that failed to render (its error box), or the whole deck. */
export interface ShownError {
  /** The id of the slide, or null for the whole presentation. */
  readonly slide: string | null;
  readonly message: string;
}

/** The error boxes the page shows instead of a slide, and the whole-presentation error. */
export function shownErrors(): ShownError[] {
  const errors: ShownError[] = [];
  const whole = document.getElementById("slidebreeze-error");
  if (whole) errors.push({ slide: null, message: whole.textContent ?? "" });
  for (const container of document.querySelectorAll<HTMLElement>("[data-slide-index]")) {
    const box = container.querySelector("[data-slidebreeze-error]");
    if (box)
      errors.push({ slide: container.dataset.slide ?? null, message: box.textContent ?? "" });
  }
  return errors;
}

/**
 * Lays the printed pages out as notes pages (S4): each slide at the top of an A4 page, scaled down to
 * its width, and its notes below, black on white, in the theme's body font. Notes that do not fit go
 * on to the next page without the slide. Built from text nodes only, never from HTML.
 *
 * @param notes The notes of each printed page, in order.
 */
export function layoutNotes({ notes, css }: { notes: RichNode[][]; css: string }): number {
  const style = document.createElement("style");
  style.setAttribute("data-slidebreeze-notes-style", "");
  style.textContent = css;
  document.head.append(style);
  const append = (parent: Node, nodes: readonly RichNode[]): void => {
    for (const node of nodes) {
      if (typeof node === "string") {
        parent.appendChild(document.createTextNode(node));
      } else {
        const element = document.createElement(node.tag === "strong" ? "strong" : "em");
        append(element, node.children);
        parent.appendChild(element);
      }
    }
  };
  const pages = [...document.querySelectorAll<HTMLElement>("[data-slidebreeze-page]")];
  pages.forEach((page, index) => {
    const sheet = document.createElement("section");
    sheet.setAttribute("data-slidebreeze-notes-sheet", "");
    const frame = document.createElement("div");
    frame.setAttribute("data-slidebreeze-notes-frame", "");
    page.replaceWith(sheet);
    frame.append(page);
    const text = document.createElement("div");
    text.setAttribute("data-slidebreeze-notes", "");
    append(text, notes[index] ?? []);
    sheet.append(frame, text);
  });
  return pages.length;
}

/**
 * Replaces a printed page with its screenshot (S6, `--raster`): a plain page holding only the image,
 * at the size of the canvas, so nothing of the slide is left as text. Resolves once the image is
 * decoded.
 *
 * @param index Position of the page among the printed pages.
 * @param image The screenshot, as a PNG data URL.
 */
export async function showRaster({
  index,
  image,
}: {
  index: number;
  image: string;
}): Promise<void> {
  const page = document.querySelectorAll<HTMLElement>("[data-slidebreeze-page]")[index];
  if (!page) throw new Error(`There is no printed page ${index + 1}.`);
  const still = document.createElement("div");
  still.setAttribute("data-slidebreeze-page", page.getAttribute("data-slidebreeze-page") ?? "");
  const picture = document.createElement("img");
  picture.alt = "";
  picture.setAttribute(
    "style",
    "display:block;width:1920px;height:1080px;max-width:none;margin:0;border:0;padding:0",
  );
  picture.src = image;
  still.append(picture);
  page.replaceWith(still);
  await picture.decode();
}

/**
 * Asks the runtime for its print pages (`window[PRINT_BRIDGE]`, odd/tasks/print-styles.md S7) and
 * waits until their fonts, images and video stills are ready.
 *
 * @returns How many pages were laid out.
 */
export async function enterPrint({
  name,
  options,
}: {
  name: string;
  options: { slides?: number[]; steps?: boolean };
}): Promise<number> {
  const bridge = (
    window as unknown as Record<string, { enter(options: object): Promise<unknown[]> } | undefined>
  )[name];
  if (!bridge) {
    throw new Error("The final HTML has no print mode: build it with this version of slidebreeze.");
  }
  return (await bridge.enter(options)).length;
}
