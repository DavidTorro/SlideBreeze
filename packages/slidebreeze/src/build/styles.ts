import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import type { Presentation } from "../schema/presentation.ts";
import { slideDir } from "./project.ts";

/** Folder of the `tailwindcss` package this one depends on, so users never install it. */
const TAILWIND_DIR = dirname(createRequire(import.meta.url).resolve("tailwindcss/package.json"));

/** A path as a CSS string: forward slashes on every system, quotes and backslashes escaped. */
const cssPath = (path: string): string => JSON.stringify(path.replaceAll("\\", "/"));

/** Files Tailwind reads classes from in each slide folder: the code, never the text. */
const SLIDE_CODE = "**/*.{tsx,ts,jsx,js}";

/**
 * The presentation's Tailwind stylesheet (spec §12): Tailwind's theme and utilities, with the
 * classes read only from the code of every slide folder in `presentation.json`. Automatic source
 * detection is off, so classes from other files (the YAML texts, `node_modules`, the output) never
 * add CSS, and Tailwind only generates the classes the slides use.
 *
 * @param root Absolute path of the presentation root.
 */
export function stylesCss(root: string, presentation: Pick<Presentation, "slides">): string {
  const sources = presentation.slides.map(
    (slide) => `@source ${cssPath(`${resolve(root, slideDir(slide.dir))}/${SLIDE_CODE}`)};`,
  );
  return [
    "@layer theme, base, components, utilities;",
    `@import ${cssPath(`${TAILWIND_DIR}/theme.css`)} layer(theme);`,
    `@import ${cssPath(`${TAILWIND_DIR}/utilities.css`)} layer(utilities) source(none);`,
    ...sources,
    "",
  ].join("\n");
}
