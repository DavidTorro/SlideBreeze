import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Presentation } from "../schema/presentation.ts";
import { fontCodePoints, formatUnicodeRange } from "./font-coverage.ts";
import { downloadGoogleFont, FontNotFoundError } from "./font-download.ts";

/** Where a presentation keeps its own font files (spec §7.1). */
export const FONTS_DIR = "assets/fonts";

/** The font slides use when the theme sets no `fonts.body` (spec §12.1). */
export const DEFAULT_BODY_FONT = "Inter";

/** Where this package keeps the default font, with its license (`fonts/inter/OFL.txt`). */
export const BUNDLED_FONTS_DIR = fileURLToPath(new URL("../../fonts/inter/", import.meta.url));

/** URL prefix `dev` serves the bundled font files from. */
export const BUNDLED_FONTS_URL = "/@slidebreeze/fonts/";

/** Characters of each subset of the bundled Inter, as Fontsource ships them. */
const UNICODE_RANGES = {
  latin:
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329," +
    "U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  "latin-ext":
    "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329," +
    "U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F," +
    "U+A720-A7FF",
} as const;

const FORMATS = {
  woff2: { mime: "font/woff2", format: "woff2" },
  woff: { mime: "font/woff", format: "woff" },
  ttf: { mime: "font/ttf", format: "truetype" },
  otf: { mime: "font/otf", format: "opentype" },
} as const;

type FontExtension = keyof typeof FORMATS;

/**
 * `<Family>-<weight>[-italic][.<subset>].<ext>`, e.g. `Inter-400.woff2`, `Fraunces-600-italic.woff2`
 * or, for one language subset of a font, `Fraunces-400.latin-ext.woff2`.
 */
const FONT_FILE = /^(.+)-([1-9]00)(-italic)?(?:\.([a-z0-9-]+))?\.(woff2|woff|ttf|otf)$/i;

/** One font file of the theme, as an `@font-face` rule. */
export interface FontFace {
  readonly family: string;
  /** File name inside `assets/fonts/` (project) or `BUNDLED_FONTS_DIR` (bundled). */
  readonly file: string;
  readonly weight: number;
  readonly style: "normal" | "italic";
  readonly extension: FontExtension;
  /** `project`: the presentation's `assets/fonts/`; `bundled`: the Inter inside this package. */
  readonly source: "project" | "bundled";
  /** The language subset the file holds (`latin`, `latin-ext`…), when it is one part of a font. */
  readonly subset?: string;
  /** Characters the file covers, when it is one subset of a font. */
  readonly unicodeRange?: string;
}

/** The faces of the bundled Inter: 400, 600 and 700, italic 400, each in two subsets. */
const BUNDLED_INTER: readonly FontFace[] = (["latin", "latin-ext"] as const).flatMap((subset) =>
  (
    [
      [400, "normal"],
      [600, "normal"],
      [700, "normal"],
      [400, "italic"],
    ] as const
  ).map(
    ([weight, style]): FontFace => ({
      family: DEFAULT_BODY_FONT,
      file: `inter-${subset}-${weight}-${style}.woff2`,
      weight,
      style,
      extension: "woff2",
      source: "bundled",
      unicodeRange: UNICODE_RANGES[subset],
    }),
  ),
);

/** Whether `name` is one of the bundled font files, so `dev` may serve it. */
export const isBundledFontFile = (name: string): boolean =>
  BUNDLED_INTER.some((face) => face.file === name);

/**
 * The font of each role (`heading`, `body`…), from `theme.fonts` (already checked by the schema).
 * `body` is Inter unless the theme sets it; other roles exist only when the theme sets them.
 */
export const themeFonts = (presentation: Pick<Presentation, "theme">): Record<string, string> => ({
  ...presentation.theme?.fonts,
  body: presentation.theme?.fonts?.body ?? DEFAULT_BODY_FONT,
});

const normalize = (family: string): string => family.replace(/[\s-]+/g, "").toLowerCase();

/**
 * Finds the files of every theme font in `assets/fonts/`, named `<Family>-<weight>.woff2` (spaces in
 * the family name may be left out: `PlayfairDisplay-400.woff2`). Inter without files of its own uses
 * the copy bundled with SlideBreeze. Any other theme font without files fails: slides never fall
 * back to a system font (spec §12.1).
 */
export function findFontFaces(root: string, fonts: Record<string, string>): FontFace[] {
  const families = [...new Set(Object.values(fonts))];
  if (families.length === 0) return [];

  const files = fontFiles(root);
  const faces: FontFace[] = [];
  for (const family of families) {
    const found = projectFaces(files, family);
    if (found.length === 0 && normalize(family) === normalize(DEFAULT_BODY_FONT)) {
      faces.push(...BUNDLED_INTER);
      continue;
    }
    if (found.length === 0) {
      const example = `${family.replace(/\s+/g, "")}-400.woff2`;
      throw new Error(
        `Font "${family}" from presentation.json has no files in ${FONTS_DIR}/. ` +
          `Add one named like ${FONTS_DIR}/${example} (free licenses only).`,
      );
    }
    faces.push(...found);
  }
  return faces;
}

/** The files of `assets/fonts/`, sorted. */
function fontFiles(root: string): string[] {
  const dir = resolve(root, FONTS_DIR);
  return existsSync(dir) ? readdirSync(dir).sort() : [];
}

/** The files of `assets/fonts/` that belong to a family, as faces. */
function projectFaces(files: readonly string[], family: string): FontFace[] {
  return files.flatMap((file): FontFace[] => {
    const match = FONT_FILE.exec(file);
    if (!match || normalize(match[1] ?? "") !== normalize(family)) return [];
    return [
      {
        family,
        file,
        weight: Number(match[2]),
        style: match[3] ? "italic" : "normal",
        extension: (match[5] ?? "").toLowerCase() as FontExtension,
        source: "project",
        ...(match[4] ? { subset: match[4].toLowerCase() } : {}),
      },
    ];
  });
}

/** Families being downloaded, so two requests of `dev` at once download them once. */
const downloads = new Map<string, Promise<string[]>>();

/**
 * Downloads from Google Fonts, once, every theme font without files in `assets/fonts/` (spec
 * §12.1). Inter uses the copy bundled with SlideBreeze. Offline, or for a family Google Fonts does
 * not have, the error says which file to add by hand.
 *
 * @param log Told about each family downloaded.
 */
export async function downloadThemeFonts(
  root: string,
  fonts: Record<string, string>,
  log: (message: string) => void = () => {},
): Promise<void> {
  const families = [...new Set(Object.values(fonts))].filter(
    (family) => normalize(family) !== normalize(DEFAULT_BODY_FONT),
  );
  for (const family of families) {
    if (projectFaces(fontFiles(root), family).length > 0) continue;
    const key = `${resolve(root)}\0${family}`;
    let download = downloads.get(key);
    if (!download) {
      download = downloadGoogleFont(family, resolve(root, FONTS_DIR)).finally(() =>
        downloads.delete(key),
      );
      downloads.set(key, download);
      const files = await download.catch((error: unknown) => {
        const reason =
          error instanceof FontNotFoundError
            ? "Google Fonts has no font with that name"
            : `it could not be downloaded from Google Fonts: ${(error as Error).message}`;
        const example = `${family.replace(/\s+/g, "")}-400.woff2`;
        throw new Error(
          `Font "${family}" from presentation.json has no files in ${FONTS_DIR}/ and ${reason}. ` +
            `Check the name, or add one named like ${FONTS_DIR}/${example} (free licenses only).`,
        );
      });
      log(`Downloaded font "${family}" from Google Fonts: ${files.length} files in ${FONTS_DIR}/.`);
    } else {
      await download.catch(() => undefined);
    }
  }
}

/** `unicode-range` values already read, by file and its size and change time. */
const ranges = new Map<string, string>();

/** The characters a subset file covers, read from the file itself (cached while it stays). */
async function subsetRange(root: string, face: FontFace): Promise<FontFace> {
  if (face.unicodeRange !== undefined || face.subset === undefined) return face;
  const path = resolve(root, FONTS_DIR, face.file);
  const { size, mtimeMs } = statSync(path);
  const key = `${path}\0${size}\0${mtimeMs}`;
  let range = ranges.get(key);
  if (range === undefined) {
    range = formatUnicodeRange(await fontCodePoints(readFileSync(path)));
    ranges.set(key, range);
  }
  return { ...face, unicodeRange: range };
}

/**
 * The faces of every theme font, for `dev` and the build: downloads the fonts that have no files
 * yet, then finds the files. A file that holds one language subset of a font
 * (`Fraunces-400.latin.woff2`) gets the `unicode-range` of the characters it has, so the browser
 * loads it only for those.
 */
export async function themeFontFaces(
  root: string,
  presentation: Pick<Presentation, "theme">,
  log?: (message: string) => void,
): Promise<FontFace[]> {
  const fonts = {
    ...themeFonts(presentation),
    ...Object.fromEntries(
      Object.entries(presentation.theme?.dark?.fonts ?? {}).map(([role, family]) => [
        `dark:${role}`,
        family,
      ]),
    ),
  };
  await downloadThemeFonts(root, fonts, log);
  return Promise.all(findFontFaces(root, fonts).map((face) => subsetRange(root, face)));
}

/** The MIME type of a face's file: `font/woff2`… */
export const fontMime = (face: FontFace): string => FORMATS[face.extension].mime;

/** The font file as a data URI, for the final HTML. */
export function fontDataUri(root: string, face: FontFace): string {
  const dir = face.source === "bundled" ? BUNDLED_FONTS_DIR : resolve(root, FONTS_DIR);
  const bytes = readFileSync(resolve(dir, face.file));
  return `data:${FORMATS[face.extension].mime};base64,${bytes.toString("base64")}`;
}

/** The font file as a URL served by `dev`. */
export const fontDevUrl = (face: FontFace): string =>
  face.source === "bundled" ? `${BUNDLED_FONTS_URL}${face.file}` : `/${FONTS_DIR}/${face.file}`;

/**
 * The `@font-face` rules of the theme fonts, one per file. The `--font-<role>` variables and the
 * `font-<role>` classes come from Tailwind's theme (spec §12).
 *
 * @param url Gives the `src` of each file: a dev URL or a data URI.
 */
export function themeFontCss(faces: readonly FontFace[], url: (face: FontFace) => string): string {
  return faces
    .map(
      (face) =>
        `@font-face{font-family:"${face.family}";src:url("${url(face)}") format("${FORMATS[face.extension].format}");` +
        `font-weight:${face.weight};font-style:${face.style};font-display:block` +
        `${face.unicodeRange ? `;unicode-range:${face.unicodeRange}` : ""}}`,
    )
    .join("\n");
}
