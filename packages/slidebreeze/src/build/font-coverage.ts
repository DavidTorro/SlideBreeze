import fontverter from "fontverter";

/** Inclusive ranges of code points, as `unicode-range` writes them. */
export type CodeRange = readonly [number, number];

/** The WebAssembly font tools give wrong results when two calls overlap: one at a time. */
let queue: Promise<unknown> = Promise.resolve();

/** Runs font work after the work already queued, one task at a time. */
export function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

/**
 * The characters a font file can draw, from its character map. WOFF and WOFF2 are unpacked first;
 * HarfBuzz (WebAssembly) reads the result. Only for the build and `dev`: never in the final HTML.
 */
export function fontCodePoints(bytes: Buffer): Promise<Set<number>> {
  return oneAtATime(async () => {
    const { Blob, Face } = await import("harfbuzzjs");
    const sfnt = await fontverter.convert(bytes, "sfnt");
    return new Set(new Face(new Blob(sfnt)).collectUnicodes());
  });
}

/** `U+0000-00FF, U+0131` → `[[0x0, 0xff], [0x131, 0x131]]`. Wildcards (`U+4??`) are expanded. */
export function parseUnicodeRange(range: string): CodeRange[] {
  return range
    .split(",")
    .map((part) => part.trim().replace(/^U\+/i, ""))
    .filter(Boolean)
    .map((part): CodeRange => {
      if (part.includes("?")) {
        return [
          Number.parseInt(part.replace(/\?/g, "0"), 16),
          Number.parseInt(part.replace(/\?/g, "F"), 16),
        ];
      }
      const [first = "0", last = first] = part.split("-");
      return [Number.parseInt(first, 16), Number.parseInt(last, 16)];
    });
}

const hex = (point: number): string => point.toString(16).toUpperCase().padStart(4, "0");

/** Code points as a compact `unicode-range` value: `U+0020-007E,U+00A0`. */
export function formatUnicodeRange(points: Iterable<number>): string {
  const sorted = [...new Set(points)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    const first = sorted[i] as number;
    let last = first;
    while (sorted[i + 1] === last + 1) last = sorted[++i] as number;
    parts.push(first === last ? `U+${hex(first)}` : `U+${hex(first)}-${hex(last)}`);
    i++;
  }
  return parts.join(",");
}

/** Whether any of the code points falls inside the ranges. */
export const rangesTouch = (ranges: readonly CodeRange[], points: Iterable<number>): boolean => {
  for (const point of points) {
    if (ranges.some(([first, last]) => point >= first && point <= last)) return true;
  }
  return false;
};
