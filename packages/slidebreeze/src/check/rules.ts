import type { Issue } from "../cli/report.ts";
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
