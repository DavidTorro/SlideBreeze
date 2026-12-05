import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** The part of `presentation.json` that phase 0 reads. The full Zod schema arrives in phase 1. */
export interface PresentationManifest {
  title?: string;
  lang?: string;
  slides: { id: string; dir: string }[];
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
