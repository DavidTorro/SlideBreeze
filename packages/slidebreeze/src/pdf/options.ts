import { CliError } from "../cli/errors.ts";
import { parseRichText, type RichNode } from "../runtime/rich-text.ts";

/**
 * The options of `slidebreeze pdf` (spec §15, odd/tasks/pdf-export.md), read and checked before
 * anything is built or written.
 */

/** What one run writes: each slide in its final state, one page per step, or speaker notes. */
export type PdfKind = "slides" | "steps" | "notes";

/** The file of each kind, in `output/pdf/` (L2 of the feature document). */
export const pdfFileName = (id: string, kind: PdfKind): string =>
  kind === "slides" ? `${id}.pdf` : `${id}-${kind}.pdf`;

/** One PDF per run (S7): `--steps` and `--notes` together are an error. */
export function checkPdfKind(options: { steps?: boolean; notes?: boolean }): PdfKind {
  if (options.steps && options.notes) {
    throw new CliError(
      "--steps and --notes make different PDFs: choose one of them, and run pdf again for the other.",
    );
  }
  if (options.steps) return "steps";
  return options.notes ? "notes" : "slides";
}

const slideCount = (count: number): string => `${count} slide${count === 1 ? "" : "s"}`;

/**
 * `--slides` as typed: `3`, `2-4` or `1,3,5-7`, counted from 1 as in the address (spec §10.2).
 *
 * @returns The slide numbers, each once, in presentation order; undefined without the option.
 */
export function parseSlides(value: unknown, count: number): number[] | undefined {
  if (value === undefined) return undefined;
  if (Array.isArray(value)) {
    throw new CliError(
      "--slides is given more than once: put every slide in one list, like 1,3,5-7.",
    );
  }
  const text = String(value);
  const fail = (reason: string): CliError => new CliError(`--slides ${text}: ${reason}`);
  const numbers = new Set<number>();
  for (const part of text.split(",")) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(part);
    if (typeof value === "boolean" || !match) {
      throw fail(
        "write a slide number, a range or a list, like 3, 2-4 or 1,3,5-7. " +
          `The presentation has ${slideCount(count)}.`,
      );
    }
    const first = Number(match[1]);
    const last = match[2] === undefined ? first : Number(match[2]);
    if (last < first) {
      throw fail(
        "a range goes from the lower slide to the higher one, like 2-4. " +
          `The presentation has ${slideCount(count)}.`,
      );
    }
    if (first < 1 || last > count) {
      throw fail(
        `the presentation has ${slideCount(count)}, ` +
          (count === 1 ? "numbered 1." : `numbered from 1 to ${count}.`),
      );
    }
    for (let slide = first; slide <= last; slide++) numbers.add(slide);
  }
  return [...numbers].sort((a, b) => a - b);
}

/** Which slides a PDF has, for the final message: `slides 1, 3-5: intro, data, demo, closing`. */
export function describeSlides(slides: readonly number[], ids: readonly string[]): string {
  const ranges: string[] = [];
  for (let index = 0; index < slides.length; ) {
    const first = slides[index] as number;
    let last = first;
    while (slides[index + 1] === last + 1) {
      last++;
      index++;
    }
    index++;
    ranges.push(first === last ? `${first}` : `${first}-${last}`);
  }
  const names = slides.map((slide) => ids[slide - 1] ?? "").join(", ");
  return `${slides.length === 1 ? "slide" : "slides"} ${ranges.join(", ")}: ${names}`;
}

/**
 * The speaker notes of a slide (spec §8.3), parsed with the same `**bold**` and `*italic*` as the
 * slides. Plain data, never HTML: the page only turns it into text nodes, `<strong>` and `<em>`.
 *
 * @param text The data of the slide's `text.yaml`.
 */
export function notesOf(text: Record<string, unknown>): RichNode[] {
  const notes = text.notes;
  if (notes === undefined || notes === null) return [];
  const source = Array.isArray(notes) ? notes.map(String).join("\n") : String(notes);
  // A YAML block (`notes: |`) ends with a line break that is not part of the notes.
  return parseRichText(source.replace(/\s+$/, ""));
}
