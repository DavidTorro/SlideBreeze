import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { deriveLetterbox } from "./letterbox.ts";

/** The part of `presentation.json` that phase 0 reads. The full Zod schema arrives in phase 1. */
export interface PresentationManifest {
  id?: string;
  title?: string;
  lang?: string;
  slides: { id: string; dir: string }[];
  theme?: {
    colors?: Record<string, string>;
    fonts?: Record<string, string>;
    letterbox?: string;
  };
}

/** What the stage needs from the theme: canvas colors and the band color (spec §9). */
export interface StageTheme {
  /** Theme colors; always has `bg`. */
  colors: Record<string, string>;
  letterbox: string;
}

/** Canvas background when the theme sets none: the browser default, white. */
const DEFAULT_BG = "#FFFFFF";

/** Reads `theme.colors` and `theme.letterbox`. The full Zod schema arrives in phase 1. */
export function readStageTheme(manifest: PresentationManifest): StageTheme {
  const theme: { colors?: unknown; letterbox?: unknown } = manifest.theme ?? {};
  const colors: Record<string, string> = {};
  if (theme.colors !== undefined) {
    if (typeof theme.colors !== "object" || theme.colors === null || Array.isArray(theme.colors)) {
      throw new Error("presentation.json: theme.colors must be an object of colors.");
    }
    for (const [name, value] of Object.entries(theme.colors)) {
      if (!/^[A-Za-z][\w-]*$/.test(name)) {
        throw new Error(
          `presentation.json: theme.colors key ${JSON.stringify(name)} must be a simple name like "accent".`,
        );
      }
      if (typeof value !== "string") {
        throw new Error(`presentation.json: theme.colors.${name} must be a string.`);
      }
      colors[name] = value;
    }
  }
  colors.bg ??= DEFAULT_BG;

  if (theme.letterbox !== undefined) {
    if (typeof theme.letterbox !== "string" || theme.letterbox.trim() === "") {
      throw new Error("presentation.json: theme.letterbox must be a non-empty string.");
    }
    return { colors, letterbox: theme.letterbox };
  }
  return { colors, letterbox: deriveLetterbox(colors.bg) };
}

export function readManifest(root: string): PresentationManifest {
  const path = resolve(root, "presentation.json");
  let manifest: Partial<PresentationManifest>;
  try {
    manifest = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`Cannot read presentation.json in ${root}: ${(error as Error).message}`);
  }
  if (!Array.isArray(manifest.slides) || manifest.slides.length === 0) {
    throw new Error("presentation.json needs a `slides` list with at least one slide.");
  }
  return manifest as PresentationManifest;
}

/** A slide folder as a clean POSIX path relative to the root, e.g. `slides/01-intro`. */
export const slideDir = (dir: string): string =>
  dir.replace(/\\/g, "/").replace(/^\.?\/+|\/+$/g, "");
