import type { Navigator } from "./navigator.ts";

/** Height of the progress bar, in canvas pixels: thin enough not to cover the design. */
export const PROGRESS_HEIGHT = 6;

/**
 * The optional progress bar (spec §10.2): a thin line along the bottom edge of the canvas that
 * fills up slide by slide, `(slide + 1) / slides` of the width. It ignores clicks and is hidden
 * from assistive technology. Returns a function that removes it.
 */
export function createProgressBar(
  canvas: HTMLElement,
  navigator: Navigator,
  slides: number,
): () => void {
  const doc = canvas.ownerDocument;
  const bar = doc.createElement("div");
  bar.setAttribute("data-slidebreeze-progress", "");
  bar.setAttribute("aria-hidden", "true");
  const fill = doc.createElement("div");
  for (const [property, value] of Object.entries({
    position: "absolute",
    left: "0",
    right: "0",
    bottom: "0",
    height: `${PROGRESS_HEIGHT}px`,
    "z-index": "5",
    "pointer-events": "none",
  })) {
    bar.style.setProperty(property, value);
  }
  for (const [property, value] of Object.entries({
    height: "100%",
    background: "var(--color-accent, currentColor)",
    "transform-origin": "0 0",
  })) {
    fill.style.setProperty(property, value);
  }
  bar.append(fill);
  canvas.append(bar);

  const update = (): void => {
    // Only `transform` changes, so a later transition stays cheap (spec §11.3).
    fill.style.setProperty("transform", `scaleX(${(navigator.position.slide + 1) / slides})`);
  };
  update();
  const off = navigator.on(update);
  return () => {
    off();
    bar.remove();
  };
}
