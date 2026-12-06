import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPresentation, slideDir } from "../build/project.ts";
import { writeTextTypes } from "../build/text-types.ts";
import { didYouMean } from "../schema/errors.ts";
import { isValidId, PRESENTATION_FILE } from "../schema/presentation.ts";
import { CliError } from "./errors.ts";

/** The base files of a new slide, shipped inside the package. */
export const SLIDE_TEMPLATE_DIR = fileURLToPath(new URL("../../templates/slide", import.meta.url));
/** Where new slide folders go (spec §7.1). */
const SLIDES_DIR = "slides";

export interface AddedSlide {
  /** The new folder, relative to the root: `slides/03-data`. */
  readonly dir: string;
  /** Its position in the presentation, from 1. */
  readonly position: number;
  readonly total: number;
}

/** `next-steps` → `Next steps`: the title the new slide starts with. */
export function titleFromId(id: string): string {
  const words = id.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The number of the next slide folder: one more than the highest `NN-` prefix in `slides/`, with two
 * digits at least. The order of the presentation is still the order of `presentation.json`.
 */
export function nextFolderNumber(root: string): string {
  const folder = resolve(root, SLIDES_DIR);
  const numbers = existsSync(folder)
    ? readdirSync(folder, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => /^(\d+)-/.exec(entry.name)?.[1])
        .filter((value) => value !== undefined)
        .map(Number)
    : [];
  return String(Math.max(0, ...numbers) + 1).padStart(2, "0");
}

/** Line width of the formatted manifest, as the repository's formatter uses. */
const LINE_WIDTH = 100;

/**
 * JSON with 2-space indentation, where an object of plain values that fits on its line stays on one
 * line, as people (and formatters) write slide entries: `{ "id": "intro", "dir": "slides/01-intro" }`.
 *
 * @param prefix Characters before the value on its line (indentation and key).
 */
export function formatJson(value: unknown, indent = "", prefix = 0): string {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const items = value.map((item, index) => {
      const comma = index < value.length - 1 ? 1 : 0;
      return `${inner}${formatJson(item, inner, inner.length + comma)}`;
    });
    return `[\n${items.join(",\n")}\n${indent}]`;
  }
  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value);
    if (entries.length === 0) return "{}";
    const flat = entries.every(([, item]) => item === null || typeof item !== "object");
    const line = `{ ${entries.map(([key, item]) => `${JSON.stringify(key)}: ${JSON.stringify(item)}`).join(", ")} }`;
    // `prefix` counts the indentation, the key and a comma after the value, if any.
    if (flat && prefix + line.length <= LINE_WIDTH) return line;
    const fields = entries.map(([key, item], index) => {
      const head = `${inner}${JSON.stringify(key)}: `;
      const comma = index < entries.length - 1 ? 1 : 0;
      return `${head}${formatJson(item, inner, head.length + comma)}`;
    });
    return `{\n${fields.join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value);
}

/** A YAML value for the title: plain when it starts with a letter, quoted otherwise. */
const yamlString = (value: string): string =>
  /^[A-Za-z][\w ]*$/.test(value) ? value : JSON.stringify(value);

/**
 * Adds a slide to a presentation (spec §14): creates `slides/NN-<id>/` with the base `slide.tsx` and
 * `text.yaml`, adds it to `presentation.json` at the end or after another slide, and writes its text
 * types. Every check runs before anything is written, so a refused slide changes nothing.
 */
export function addSlide(root: string, id: string, options: { after?: string } = {}): AddedSlide {
  if (!isValidId(id)) {
    throw new CliError(
      `"${id}" is not a valid slide id: use letters, digits, "-" and "_", starting with a letter or digit (like "next-steps").`,
    );
  }
  // The whole presentation must be valid: the same checks as dev and build.
  const presentation = loadPresentation(root);
  const ids = presentation.slides.map((slide) => slide.id);
  if (ids.includes(id)) {
    throw new CliError(`There is already a slide with the id "${id}": choose another one.`);
  }
  let index = ids.length;
  if (options.after !== undefined) {
    const after = ids.indexOf(options.after);
    if (after === -1) {
      const suggestion = didYouMean(options.after, ids);
      throw new CliError(
        `There is no slide "${options.after}" to place it after. ${
          suggestion ? `Did you mean \`${suggestion}\`?` : `The slides are: ${ids.join(", ")}.`
        }`,
      );
    }
    index = after + 1;
  }
  const dir = `${SLIDES_DIR}/${nextFolderNumber(root)}-${id}`;
  const folder = resolve(root, dir);
  if (existsSync(folder) || presentation.slides.some((slide) => slideDir(slide.dir) === dir)) {
    throw new CliError(`${dir} already exists: move it away or choose another id.`);
  }

  // The manifest is rewritten from its own text, so keys keep their order and defaults stay out.
  const manifestPath = resolve(root, PRESENTATION_FILE);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { slides: unknown[] };
  manifest.slides.splice(index, 0, { id, dir });

  // Files first and the manifest last: a running dev never sees a slide without its folder.
  mkdirSync(folder, { recursive: true });
  copyFileSync(resolve(SLIDE_TEMPLATE_DIR, "slide.tsx"), resolve(folder, "slide.tsx"));
  const text = readFileSync(resolve(SLIDE_TEMPLATE_DIR, "text.yaml"), "utf8").replace(
    /^title: .*$/m,
    `title: ${yamlString(titleFromId(id))}`,
  );
  writeFileSync(resolve(folder, "text.yaml"), text);
  writeFileSync(manifestPath, `${formatJson(manifest)}\n`);
  writeTextTypes(root, [dir]);
  return { dir, position: index + 1, total: manifest.slides.length };
}
