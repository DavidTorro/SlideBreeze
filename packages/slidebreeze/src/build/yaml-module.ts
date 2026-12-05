import { existsSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { parse, YAMLParseError } from "yaml";

/** File extensions treated as images when a YAML value is a relative path. */
const IMAGE_PATH = /\.(?:png|jpe?g|gif|webp|avif|svg)$/i;
/** URLs, absolute paths and data URIs are not files of the slide folder. */
const NOT_LOCAL = /^(?:[a-z][a-z\d+.-]*:|\/)/i;

export const toPosix = (path: string): string => path.split(sep).join("/");

/**
 * Parses a slide's `text.yaml`. An empty file means no keys.
 *
 * @param file Path relative to the presentation root, used in error messages.
 */
export function parseTextYaml(source: string, file: string): Record<string, unknown> {
  let data: unknown;
  try {
    data = parse(source, { prettyErrors: true });
  } catch (error) {
    const detail = error instanceof YAMLParseError ? error.message : String(error);
    throw new Error(`Invalid YAML in ${file}:\n${detail}`);
  }
  data ??= {};
  if (typeof data !== "object" || Array.isArray(data)) {
    throw new Error(
      `${file} must contain keys (for example \`title: Hello\`), not a list or a value.`,
    );
  }
  return data as Record<string, unknown>;
}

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
 */
export function yamlToModule(source: string, id: string, root: string): string {
  const file = toPosix(relative(root, id));
  const folder = dirname(id);

  const data = parseTextYaml(source, file);

  const imports: string[] = [];

  const toCode = (value: unknown, path: string): string => {
    if (typeof value === "string" && IMAGE_PATH.test(value) && !NOT_LOCAL.test(value)) {
      if (!existsSync(resolve(folder, value))) {
        throw new Error(`Image not found: \`${value}\` (key \`${path}\` in ${file})`);
      }
      const name = `__sb_asset_${imports.length}`;
      const specifier = value.startsWith(".") ? value : `./${value}`;
      imports.push(`import ${name} from ${JSON.stringify(specifier)};`);
      return name;
    }
    if (Array.isArray(value)) {
      return `[${value.map((item, index) => toCode(item, `${path}.${index}`)).join(", ")}]`;
    }
    if (typeof value === "object" && value !== null) {
      const entries = Object.entries(value).map(
        ([key, item]) =>
          `${JSON.stringify(key)}: ${toCode(item, path === "" ? key : `${path}.${key}`)}`,
      );
      return `{ ${entries.join(", ")} }`;
    }
    return JSON.stringify(value) ?? "null";
  };

  const dataCode = toCode(data, "");
  return `${imports.join("\n")}\nexport default { file: ${JSON.stringify(file)}, data: ${dataCode} };\n`;
}
