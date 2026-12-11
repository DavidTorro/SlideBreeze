import type { Issue } from "../cli/report.ts";
import { isLargeText, LARGE_RATIO, measureContrast, NORMAL_RATIO } from "./contrast.ts";
import type { PageText } from "./page.ts";
import type { KeyPosition } from "./yaml-keys.ts";

/** Where a measured text is reported: its `text.yaml` and key, or the design of its slide. */
export interface TextPlace {
  /** The slide's `slide.tsx`, for text without a mark (written in the design). */
  readonly design: string;
  readonly slide: string;
  readonly step: number;
  readonly findKey: (file: string, key: string) => KeyPosition | undefined;
}

/** File, line, column and key of a measured text, plus its slide and step. */
export function textLocation(
  text: PageText,
  place: TextPlace,
): Pick<Issue, "file" | "line" | "column" | "key" | "slide" | "step"> {
  const at = { slide: place.slide, step: place.step };
  const [first] = text.keys;
  if (text.file === null || first === undefined) return { file: place.design, ...at };
  const position = place.findKey(text.file, first);
  return {
    file: text.file,
    ...(position ? { line: position.line, column: position.column } : {}),
    key: text.keys.join(", "),
    ...at,
  };
}

/** Text that goes past the canvas or its box (spec §14.2, §17): always an error. */
export function overflowIssue(text: PageText, place: TextPlace): Issue | undefined {
  const { overflow } = text;
  if (!overflow) return undefined;
  const where = textLocation(text, place);
  const fromYaml = where.key !== undefined;
  if (overflow.kind === "canvas") {
    return {
      severity: "error",
      rule: "text-off-canvas",
      ...where,
      message: `"${text.text}" goes ${overflow.by} px outside the 1920×1080 canvas.`,
      hint: "Move it inside the canvas, make it smaller, or let it wrap onto more lines.",
    };
  }
  return {
    severity: "error",
    rule: "text-overflow",
    ...where,
    message: `"${text.text}" ${overflow.clipped ? "is cut off by" : "overflows"} its box <${overflow.box}> by ${overflow.by} px.`,
    hint: fromYaml
      ? "Shorten the text in text.yaml, or give its box more room in slide.tsx (a larger or automatic size, a smaller font)."
      : "Give the box more room in slide.tsx (a larger or automatic size, a smaller font), or shorten the text.",
  };
}

/**
 * Text without enough contrast with what lies under it (spec §14.2, §18): WCAG AA, 4.5:1, or 3:1
 * for large text. An error over a plain background; a warning over one that changes (an image, a
 * gradient), where the measure is less sure.
 *
 * @param pixels The background under the text, sampled from a screenshot without text.
 */
export function contrastIssue(
  text: PageText,
  pixels: readonly number[],
  place: TextPlace,
): Issue | undefined {
  if (!text.color || text.color[3] < 0.01) return undefined;
  const contrast = measureContrast(text.color, pixels);
  if (!contrast) return undefined;
  const large = isLargeText(text.fontSize, text.fontWeight);
  const needed = large ? LARGE_RATIO : NORMAL_RATIO;
  if (contrast.ratio >= needed) return undefined;
  const shown = Math.floor(contrast.ratio * 100) / 100;
  return {
    severity: contrast.plain ? "error" : "warning",
    rule: "contrast",
    ...textLocation(text, place),
    message: `"${text.text}" has a contrast of ${shown}:1 ${contrast.plain ? "with its background" : "over the image or gradient behind it"}; ${large ? "large " : ""}text needs ${needed}:1.`,
    hint: contrast.plain
      ? "Use a text color further from the background (a theme color), or change the background."
      : "Darken or lighten the area behind the text (an overlay or a solid panel), or change the text color.",
  };
}

/**
 * A slide without a title (spec §18): no heading at its last step that people can see or screen
 * readers can read. Only a warning: a slide may be a full-bleed image or a quote on purpose.
 */
export function slideTitleIssue(place: Pick<TextPlace, "design" | "slide" | "step">): Issue {
  return {
    severity: "warning",
    rule: "slide-title",
    file: place.design,
    slide: place.slide,
    step: place.step,
    message: `Slide "${place.slide}" has no heading (h1–h6) that people can see or screen readers can read.`,
    hint: 'Give the slide a title in an <h1>–<h6>, with its text in text.yaml; if the design shows none, add one with class="sr-only" (spec §18).',
  };
}
