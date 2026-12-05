/**
 * Letterbox color derived from the theme background (spec §9): same hue, darker and a little less
 * saturated, never pure black. Computed at build time, so only the resulting color ships.
 *
 * The math runs in OKLCH, where lightness matches what the eye sees, so the same rule works for
 * dark and light themes:
 *   L' = max(L × (0.7 + 0.22 × L), 0.12)   dark backgrounds darken more, light ones only a little;
 *                                          the floor keeps the bands off pure black
 *   C' = 0.75 × C                          a little less saturated
 *   h' = h                                 same hue
 */
export function deriveLetterbox(bg: string): string {
  const rgb = parseHex(bg);
  if (!rgb) {
    throw new Error(
      `Cannot derive the letterbox color from ${JSON.stringify(bg)}: theme.colors.bg must be a hex color like #14141F, or set theme.letterbox.`,
    );
  }
  const [l, c, h] = oklabToOklch(linearRgbToOklab(rgb.map(toLinear) as Rgb));
  const lightness = Math.max(l * (0.7 + 0.22 * l), 0.12);
  return toHex(oklabToLinearRgb(oklchToOklab([lightness, c * 0.75, h])).map(toSrgb) as Rgb);
}

type Rgb = [number, number, number];
type Triple = [number, number, number];

/** `#RGB` or `#RRGGBB` → channels from 0 to 1. */
function parseHex(color: string): Rgb | undefined {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!match?.[1]) return undefined;
  const digits = match[1].length === 3 ? [...match[1]].map((d) => d + d).join("") : match[1];
  const value = Number.parseInt(digits, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((v) => v / 255) as Rgb;
}

function toHex(rgb: Rgb): string {
  const channel = (v: number): string =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${rgb.map(channel).join("")}`.toUpperCase();
}

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c: number): number => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

// OKLab matrices from Björn Ottosson, https://bottosson.github.io/posts/oklab/
function linearRgbToOklab([r, g, b]: Rgb): Triple {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklabToLinearRgb([lightness, a, b]: Triple): Rgb {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const oklabToOklch = ([l, a, b]: Triple): Triple => [l, Math.hypot(a, b), Math.atan2(b, a)];
const oklchToOklab = ([l, c, h]: Triple): Triple => [l, c * Math.cos(h), c * Math.sin(h)];
