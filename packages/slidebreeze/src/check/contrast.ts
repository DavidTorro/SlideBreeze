/**
 * Text contrast as WCAG 2 defines it (spec §14.2, §18), measured against the pixels of the
 * background under the text, so it also works over images and gradients.
 */

/** An sRGB color with channels from 0 to 255 and alpha from 0 to 1. */
export type Rgba = readonly [number, number, number, number];

/** WCAG AA: 4.5:1 for normal text, 3:1 for large text. */
export const NORMAL_RATIO = 4.5;
export const LARGE_RATIO = 3;

/**
 * Large text on the 1920 canvas: twice WCAG's 24 px, or 18.66 px in bold, because the canvas is
 * drawn at twice the size of a 960 px page (spec §12).
 */
export const isLargeText = (fontSize: number, fontWeight: number): boolean =>
  fontSize >= 48 || (fontSize >= 37 && fontWeight >= 700);

/** Relative luminance of an sRGB color (WCAG 2). */
export function luminance(r: number, g: number, b: number): number {
  const channel = (value: number): number => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Contrast ratio between two luminances, from 1 to 21. */
export const ratio = (a: number, b: number): number =>
  (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** How far apart the channels of a background may be (5th to 95th percentile) and still be plain. */
const PLAIN_SPREAD = 8;
/** Over a background that changes, the ratio that 90% of the pixels under the text reach. */
const VARYING_PERCENTILE = 0.1;

export interface Contrast {
  /** The ratio the text gets. */
  readonly ratio: number;
  /** Whether the background is a plain color (else an image or a gradient). */
  readonly plain: boolean;
}

const percentile = (sorted: readonly number[], at: number): number =>
  sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(at * (sorted.length - 1))))] ?? 0;

/**
 * The contrast of a text color over the pixels sampled under it. A semi-transparent text is blended
 * over each pixel first. Over a plain background, the ratio against its color; over one that
 * changes, the ratio that 90% of the pixels reach.
 *
 * @param pixels Background samples, as flat `r, g, b` triples.
 * @returns undefined when there is nothing to measure.
 */
export function measureContrast(text: Rgba, pixels: readonly number[]): Contrast | undefined {
  const count = Math.floor(pixels.length / 3);
  const [tr, tg, tb, alpha] = text;
  if (count === 0 || alpha <= 0) return undefined;
  const channels: number[][] = [[], [], []];
  const ratios: number[] = [];
  for (let i = 0; i < count; i++) {
    const r = pixels[i * 3] ?? 0;
    const g = pixels[i * 3 + 1] ?? 0;
    const b = pixels[i * 3 + 2] ?? 0;
    channels[0]?.push(r);
    channels[1]?.push(g);
    channels[2]?.push(b);
    const fg = luminance(
      alpha * tr + (1 - alpha) * r,
      alpha * tg + (1 - alpha) * g,
      alpha * tb + (1 - alpha) * b,
    );
    ratios.push(ratio(fg, luminance(r, g, b)));
  }
  const plain = channels.every((values) => {
    values.sort((a, b) => a - b);
    return percentile(values, 0.95) - percentile(values, 0.05) <= PLAIN_SPREAD;
  });
  ratios.sort((a, b) => a - b);
  return { ratio: percentile(ratios, plain ? 0.5 : VARYING_PERCENTILE), plain };
}
