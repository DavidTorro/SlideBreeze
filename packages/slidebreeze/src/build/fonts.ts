import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Presentation } from "../schema/presentation.ts";

/** Where a presentation keeps its own font files (spec §7.1). */
export const FONTS_DIR = "assets/fonts";

const FORMATS = {
  woff2: { mime: "font/woff2", format: "woff2" },
  woff: { mime: "font/woff", format: "woff" },
  ttf: { mime: "font/ttf", format: "truetype" },
  otf: { mime: "font/otf", format: "opentype" },
} as const;

type FontExtension = keyof typeof FORMATS;

/** `<Family>-<weight>[-italic].<ext>`, e.g. `Inter-400.woff2` or `Fraunces-600-italic.woff2`. */
const FONT_FILE = /^(.+)-([1-9]00)(-italic)?\.(woff2|woff|ttf|otf)$/i;

/** One font file of the theme, as an `@font-face` rule. */
export interface FontFace {
  readonly family: string;
  /** File name inside `assets/fonts/`. */
  readonly file: string;
  readonly weight: number;
  readonly style: "normal" | "italic";
  readonly extension: FontExtension;
}

/** `theme.fonts` (already checked by the schema): role names (`heading`, `body`…) to families. */
export const themeFonts = (presentation: Pick<Presentation, "theme">): Record<string, string> => ({
  ...presentation.theme?.fonts,
});

const normalize = (family: string): string => family.replace(/[\s-]+/g, "").toLowerCase();

/**
 * Finds the files of every theme font in `assets/fonts/`, named `<Family>-<weight>.woff2` (spaces in
 * the family name may be left out: `PlayfairDisplay-400.woff2`). A theme font without files fails:
 * slides never fall back to a system font (spec §12.1).
 */
export function findFontFaces(root: string, fonts: Record<string, string>): FontFace[] {
  const families = [...new Set(Object.values(fonts))];
  if (families.length === 0) return [];

  const dir = resolve(root, FONTS_DIR);
  const files = existsSync(dir) ? readdirSync(dir).sort() : [];
  const faces: FontFace[] = [];
  for (const family of families) {
    const found = files.flatMap((file): FontFace[] => {
      const match = FONT_FILE.exec(file);
      if (!match || normalize(match[1] ?? "") !== normalize(family)) return [];
      return [
        {
          family,
          file,
          weight: Number(match[2]),
          style: match[3] ? "italic" : "normal",
          extension: (match[4] ?? "").toLowerCase() as FontExtension,
        },
      ];
    });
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

/** The font file as a data URI, for the final HTML. */
export function fontDataUri(root: string, face: FontFace): string {
  const bytes = readFileSync(resolve(root, FONTS_DIR, face.file));
  return `data:${FORMATS[face.extension].mime};base64,${bytes.toString("base64")}`;
}

/** The font file as a URL served by `dev`. */
export const fontDevUrl = (face: FontFace): string => `/${FONTS_DIR}/${face.file}`;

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
        `font-weight:${face.weight};font-style:${face.style};font-display:block}`,
    )
    .join("\n");
}
