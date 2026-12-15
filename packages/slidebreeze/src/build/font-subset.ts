import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import subsetFont from "subset-font";
import type { Presentation } from "../schema/presentation.ts";
import {
  type CodeRange,
  fontCodePoints,
  oneAtATime,
  parseUnicodeRange,
  rangesTouch,
} from "./font-coverage.ts";
import { BUNDLED_FONTS_DIR, FONTS_DIR, type FontFace } from "./fonts.ts";
import { CACHE_DIR } from "./images.ts";
import { slideDir } from "./project.ts";
import { parseTextYaml } from "./yaml-module.ts";

/**
 * The language subsets of Google Fonts (the ones the bundled Inter and the downloaded fonts come
 * in). A font in one file is cut down to the subsets the deck uses (spec §13, step 5).
 */
const SUBSETS: Record<string, string> = {
  latin:
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329," +
    "U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  "latin-ext":
    "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329," +
    "U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F," +
    "U+A720-A7FF",
  vietnamese:
    "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301," +
    "U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB",
  cyrillic: "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116",
  "cyrillic-ext": "U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F",
  greek: "U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF",
  "greek-ext": "U+1F00-1FFF",
};

/**
 * What `count` (spec §11.2) may write besides the deck's own text: digits, signs and the spaces some
 * languages group thousands with. The separators of the presentation's `lang` are added to these.
 */
const COUNT_CHARACTERS = "0123456789.,+-\u2212% \u00A0\u202F";

/** Every string value inside a parsed YAML document. */
function strings(value: unknown, into: string[]): string[] {
  if (typeof value === "string") into.push(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, into);
  else if (typeof value === "object" && value !== null) {
    for (const item of Object.values(value)) strings(item, into);
  }
  return into;
}

/** The thousands and decimal separators, and the minus sign, that `lang` writes numbers with. */
function numberCharacters(lang: string): string {
  try {
    return new Intl.NumberFormat(lang)
      .formatToParts(-1234567.8)
      .filter((part) => part.type !== "integer" && part.type !== "fraction")
      .map((part) => part.value)
      .join("");
  } catch {
    return "";
  }
}

/**
 * Every character the deck can show (spec §13, step 5): the texts of every `text.yaml`, notes
 * included (the PDF prints them), the section names the overview shows, and what `count` writes in
 * the presentation's `lang`.
 */
export function deckCharacters(
  root: string,
  presentation: Pick<Presentation, "lang" | "slides" | "sections">,
): Set<number> {
  const texts = [
    COUNT_CHARACTERS,
    numberCharacters(presentation.lang),
    ...(presentation.sections?.map((section) => section.title) ?? []),
  ];
  for (const slide of presentation.slides) {
    if (slide.section !== undefined) texts.push(slide.section);
    const file = `${slideDir(slide.dir)}/text.yaml`;
    const path = resolve(root, file);
    if (existsSync(path)) strings(parseTextYaml(readFileSync(path, "utf8"), file), texts);
  }
  const points = new Set<number>();
  for (const text of texts) for (const char of text) points.add(char.codePointAt(0) as number);
  return points;
}

/**
 * The characters a font in one file keeps: every language subset the deck touches, whole, and any
 * other character the deck uses (an arrow, CJK…).
 */
export function keptRanges(used: ReadonlySet<number>): CodeRange[] {
  const ranges = Object.values(SUBSETS)
    .map((range) => parseUnicodeRange(range))
    .filter((ranges) => rangesTouch(ranges, used))
    .flat();
  const others = [...used]
    .filter((point) => !rangesTouch(ranges, [point]))
    .map((point): CodeRange => [point, point]);
  return [...ranges, ...others];
}

const RECIPE = "subset-v1";

/** A face of the final HTML: the file's bytes as they are embedded. */
export interface EmbeddedFace {
  readonly face: FontFace;
  readonly bytes: Buffer;
}

/**
 * The theme font files the final HTML needs, cut down to the deck's characters (spec §13, step 5).
 * A file that holds one language subset (with its `unicode-range`) goes in only when the deck uses
 * one of its characters; a font in one file is cut down to the subsets the deck uses, as WOFF2. The
 * cut files are kept in `.slidebreeze/cache/fonts/`.
 */
export async function embeddedFaces(
  root: string,
  faces: readonly FontFace[],
  used: ReadonlySet<number>,
): Promise<EmbeddedFace[]> {
  const kept = keptRanges(used);
  const text = String.fromCodePoint(
    ...kept.flatMap(([first, last]) =>
      Array.from({ length: last - first + 1 }, (_, i) => first + i),
    ),
  );
  const result: EmbeddedFace[] = [];
  for (const face of faces) {
    const dir = face.source === "bundled" ? BUNDLED_FONTS_DIR : resolve(root, FONTS_DIR);
    const bytes = readFileSync(resolve(dir, face.file));
    if (face.unicodeRange !== undefined) {
      if (rangesTouch(parseUnicodeRange(face.unicodeRange), used)) result.push({ face, bytes });
      continue;
    }
    result.push({ face: { ...face, extension: "woff2" }, bytes: await cut(root, bytes, text) });
  }
  return result;
}

/** A font file cut down to the characters of `text`, as WOFF2, through the cache. */
async function cut(root: string, bytes: Buffer, text: string): Promise<Buffer> {
  const key = createHash("sha256").update(RECIPE).update(text).update(bytes).digest("hex");
  const dir = resolve(root, CACHE_DIR, "fonts");
  const file = resolve(dir, `${key}.woff2`);
  if (existsSync(file)) return readFileSync(file);
  const result = await oneAtATime(() => subsetFont(bytes, text, { targetFormat: "woff2" }));
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, result);
  return result;
}

/** The characters an embedded file can draw (for tests and the size report). */
export const embeddedCodePoints = (face: EmbeddedFace): Promise<Set<number>> =>
  fontCodePoints(face.bytes);
