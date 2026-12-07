import { cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

/** The id, title and lang the template is written with; `create` replaces them. */
export const TEMPLATE_ID = "my-talk";
export const TEMPLATE_TITLE = "My Talk";
const TEMPLATE_LANG = "en";

/** Folders of a template that a tool generated there (install, validate, build): never copied. */
const GENERATED = new Set(["node_modules", ".slidebreeze", "output"]);

/** A problem the person can fix: printed as its message alone, with exit code 1. */
export class CreateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CreateError";
  }
}

/** Presentation ids: letters, digits, `-` and `_`, starting with a letter or a digit (spec §7.2). */
const ID = /^[A-Za-z0-9][\w-]*$/;

/** Whether a value can be the `lang` of `presentation.json` (spec §7.2). */
export function isLanguageTag(value: string): boolean {
  try {
    return Intl.getCanonicalLocales(value).length === 1;
  } catch {
    return false;
  }
}

/** `my-talk` → `My Talk`: the title a new presentation starts with. */
export function titleFromName(name: string): string {
  return name
    .split(/[-_]+/)
    .filter((word) => word !== "")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export interface CreateOptions {
  /** The project name: the folder and the `id` of the presentation. */
  readonly name: string;
  /** `lang` of `presentation.json`; the template's (`en`) when absent. */
  readonly lang?: string | undefined;
  /** Where the project folder is created. */
  readonly cwd: string;
  /** The template folder to copy. */
  readonly templateDir: string;
  /** The version of `slidebreeze` the project depends on (`link:…` or a version). */
  readonly dependency: string;
}

/**
 * Creates the project folder from the template (spec §14): checks everything first, so a wrong
 * name, lang or a folder in use writes nothing.
 *
 * @returns The project folder.
 */
export function createProject(options: CreateOptions): string {
  const { name, lang = TEMPLATE_LANG } = options;
  if (!ID.test(name)) {
    throw new CreateError(
      `\`${name}\` cannot be a project name: use letters, digits, \`-\` and \`_\`, starting with a letter or a digit (like \`my-talk\`). It becomes the folder and the id of the presentation.`,
    );
  }
  if (!isLanguageTag(lang)) {
    throw new CreateError(
      `--lang must be a language tag like "en" or "es-ES", not \`${lang}\`. It sets \`lang\` in presentation.json.`,
    );
  }
  const root = resolve(options.cwd, name);
  if (existsSync(root) && (!statSync(root).isDirectory() || readdirSync(root).length > 0)) {
    throw new CreateError(
      `The folder \`${name}\` already exists and is not empty. Choose another name, or remove the folder.`,
    );
  }
  if (!existsSync(join(options.templateDir, "presentation.json"))) {
    throw new CreateError(`The template was not found in ${options.templateDir}.`);
  }

  cpSync(options.templateDir, root, {
    recursive: true,
    filter: (path) => {
      const [top] = relative(options.templateDir, path).split(sep);
      return top === undefined || !GENERATED.has(top);
    },
  });
  const title = titleFromName(name);
  edit(join(root, "presentation.json"), (text) => fillManifest(text, name, title, lang));
  edit(join(root, "slides/01-intro/text.yaml"), (text) =>
    text.replace(`title: ${TEMPLATE_TITLE}\n`, `title: ${yamlString(title)}\n`),
  );
  edit(join(root, "README.md"), (text) => text.replace(`# ${TEMPLATE_TITLE}\n`, `# ${title}\n`));
  edit(join(root, "package.json"), (text) => {
    const pkg = JSON.parse(text) as {
      name?: string;
      dependencies?: Record<string, string>;
    };
    pkg.name = name;
    pkg.dependencies = { ...pkg.dependencies, slidebreeze: options.dependency };
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });
  return root;
}

function edit(path: string, change: (text: string) => string): void {
  if (existsSync(path)) writeFileSync(path, change(readFileSync(path, "utf8")));
}

/**
 * Replaces the id, title and lang the template is written with, keeping the layout of the file
 * (one line per slide), which `JSON.stringify` would lose.
 */
function fillManifest(text: string, id: string, title: string, lang: string): string {
  const filled = text
    .replace(`"id": ${JSON.stringify(TEMPLATE_ID)}`, `"id": ${JSON.stringify(id)}`)
    .replace(`"title": ${JSON.stringify(TEMPLATE_TITLE)}`, `"title": ${JSON.stringify(title)}`)
    .replace(`"lang": ${JSON.stringify(TEMPLATE_LANG)}`, `"lang": ${JSON.stringify(lang)}`);
  const manifest = JSON.parse(filled) as { id?: unknown; title?: unknown; lang?: unknown };
  if (manifest.id !== id || manifest.title !== title || manifest.lang !== lang) {
    throw new Error("The template's presentation.json does not start with the expected fields.");
  }
  return filled;
}

/** A title as a YAML value: plain when it reads as text, quoted when YAML would read a number. */
function yamlString(value: string): string {
  return /^[A-Za-z][\w ]*$/.test(value) ? value : JSON.stringify(value);
}
