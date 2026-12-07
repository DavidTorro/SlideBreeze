import { existsSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { type Document, LineCounter, parseDocument } from "yaml";

/** File extensions treated as images when a YAML value is a relative path. */
export const IMAGE_PATH = /\.(?:png|jpe?g|gif|webp|avif|svg)$/i;
/** File extensions treated as videos when a YAML value is a relative path (spec §8.3). */
const VIDEO_PATH = /\.(?:mp4|webm)$/i;
/** URLs, absolute paths and data URIs are not files of the slide folder. */
export const NOT_LOCAL = /^(?:[a-z][a-z\d+.-]*:|\/)/i;

export const toPosix = (path: string): string => path.split(sep).join("/");

/**
 * A problem in a slide's `text.yaml`. When it points at a place in the file, `line` (1-based) and
 * `column` (0-based) say where, and the message leaves the file out: whoever shows it puts
 * `file:line:column` in front.
 */
export class TextYamlError extends Error {
  /** Path of the YAML file relative to the presentation root. */
  readonly file: string;
  readonly line: number | undefined;
  readonly column: number | undefined;

  constructor(message: string, file: string, position?: { line: number; col: number }) {
    super(message);
    this.name = "TextYamlError";
    this.file = file;
    this.line = position?.line;
    // The yaml package counts columns from 1; tools and code frames count them from 0.
    this.column = position === undefined ? undefined : position.col - 1;
  }
}

export interface ParsedYaml {
  readonly data: Record<string, unknown>;
  /** Where the value at a key path starts in the file. */
  readonly positionOf: (
    path: readonly (string | number)[],
  ) => { line: number; col: number } | undefined;
}

/**
 * Parses a slide's `text.yaml` and keeps where each value is, for messages that point at a key.
 *
 * @throws TextYamlError with the line and column of a syntax error.
 */
export function parseYaml(source: string, file: string): ParsedYaml {
  const lineCounter = new LineCounter();
  const doc: Document = parseDocument(source, { lineCounter, prettyErrors: false });
  const [error] = doc.errors;
  if (error) {
    throw new TextYamlError(
      `Invalid YAML: ${error.message}`,
      file,
      lineCounter.linePos(error.pos[0]),
    );
  }
  const data = (doc.toJS() as unknown) ?? {};
  if (typeof data !== "object" || Array.isArray(data)) {
    throw new TextYamlError(
      `${file} must contain keys (for example \`title: Hello\`), not a list or a value.`,
      file,
    );
  }
  const positionOf: ParsedYaml["positionOf"] = (path) => {
    const node = doc.getIn(path, true) as { range?: [number, number, number] } | undefined;
    return node?.range ? lineCounter.linePos(node.range[0]) : undefined;
  };
  return { data: data as Record<string, unknown>, positionOf };
}

/**
 * Parses a slide's `text.yaml`. An empty file means no keys.
 *
 * @param file Path relative to the presentation root, used in error messages.
 * @throws TextYamlError with the line and column of a syntax error.
 */
export function parseTextYaml(source: string, file: string): Record<string, unknown> {
  return parseYaml(source, file).data;
}

/** A value of a `text.yaml` with where it is: its key path and its place in the file. */
export interface YamlValue {
  readonly value: string;
  readonly path: readonly (string | number)[];
  readonly position: { line: number; col: number } | undefined;
}

/**
 * Every string value of a slide's `text.yaml` that `test` accepts, with its key and place, so the
 * build can report a problem with one of them where it is (a remote image it cannot download).
 *
 * @param file Path relative to the presentation root, used in error messages.
 */
export function findYamlValues(
  source: string,
  file: string,
  test: (value: string) => boolean,
): YamlValue[] {
  const { data, positionOf } = parseYaml(source, file);
  const found: YamlValue[] = [];
  const walk = (value: unknown, path: (string | number)[]): void => {
    if (typeof value === "string" && test(value)) {
      found.push({ value, path, position: positionOf(path) });
    } else if (Array.isArray(value)) {
      for (const [index, item] of value.entries()) walk(item, [...path, index]);
    } else if (typeof value === "object" && value !== null) {
      for (const [key, item] of Object.entries(value)) walk(item, [...path, key]);
    }
  };
  walk(data, []);
  return found;
}

/** The key path of a YAML value as people write it: `gallery.0.src`. */
export const keyPath = (path: readonly (string | number)[]): string => path.join(".");

/**
 * Converts a slide's `text.yaml` into an ES module:
 *
 *     import __sb_asset_0 from "./images/hero.jpg";
 *     export default { file: "slides/01-intro/text.yaml", data: { photo: __sb_asset_0 } };
 *
 * Values that look like relative image paths become asset imports resolved from the slide folder,
 * so the bundler serves them in `dev` and can inline them in the final HTML.
 *
 * @param source YAML text.
 * @param id Absolute path of the YAML file.
 * @param root Absolute path of the presentation root (the folder with `presentation.json`).
 * @param inline Values to replace as they are, such as remote image addresses the build already
 *   downloaded, with their data URI.
 */
export function yamlToModule(
  source: string,
  id: string,
  root: string,
  inline: ReadonlyMap<string, string> = new Map(),
): string {
  const file = toPosix(relative(root, id));
  const folder = dirname(id);

  const { data, positionOf } = parseYaml(source, file);

  const imports: string[] = [];

  const toCode = (value: unknown, path: readonly (string | number)[]): string => {
    if (typeof value === "string" && inline.has(value)) return JSON.stringify(inline.get(value));
    const media =
      typeof value === "string" && !NOT_LOCAL.test(value)
        ? IMAGE_PATH.test(value)
          ? "image"
          : VIDEO_PATH.test(value)
            ? "video"
            : undefined
        : undefined;
    if (typeof value === "string" && media) {
      if (!existsSync(resolve(folder, value))) {
        const noun = media === "image" ? "Image" : "Video";
        throw new TextYamlError(
          `${noun} not found: \`${value}\` (key \`${keyPath(path)}\`). Check the path, which starts at the slide folder, or add the ${media}.`,
          file,
          positionOf(path),
        );
      }
      const name = `__sb_asset_${imports.length}`;
      const specifier = value.startsWith(".") ? value : `./${value}`;
      imports.push(`import ${name} from ${JSON.stringify(specifier)};`);
      return name;
    }
    if (Array.isArray(value)) {
      return `[${value.map((item, index) => toCode(item, [...path, index])).join(", ")}]`;
    }
    if (typeof value === "object" && value !== null) {
      const entries = Object.entries(value).map(
        ([key, item]) => `${JSON.stringify(key)}: ${toCode(item, [...path, key])}`,
      );
      return `{ ${entries.join(", ")} }`;
    }
    return JSON.stringify(value) ?? "null";
  };

  const dataCode = toCode(data, []);
  return `${imports.join("\n")}\nexport default { file: ${JSON.stringify(file)}, data: ${dataCode} };\n`;
}
