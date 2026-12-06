import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach } from "vitest";
import type { ReportIssue } from "../src/cli/report.ts";
import { type ValidateOptions, validateProject } from "../src/validate/validate.ts";

/** A slide that passes every rule: its text comes from the YAML and it uses every key. */
export const CLEAN_SLIDE = `import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section class="p-8">
    <h1 class="text-5xl">{text.title}</h1>
  </section>
));
`;

/** Files of a two-slide project, `intro` and `data`, both clean. */
export const BASE_FILES: Readonly<Record<string, string>> = {
  "presentation.json": `${JSON.stringify(
    {
      id: "talk",
      title: "Talk",
      lang: "es",
      theme: { colors: { bg: "#14141F", accent: "#5DCAA5" } },
      slides: [
        { id: "intro", dir: "slides/01-intro" },
        { id: "data", dir: "slides/02-data" },
      ],
    },
    null,
    2,
  )}\n`,
  "slides/01-intro/slide.tsx": CLEAN_SLIDE,
  "slides/01-intro/text.yaml": "title: Hello\nnotes: Say hello.\n",
  "slides/02-data/slide.tsx": CLEAN_SLIDE,
  "slides/02-data/text.yaml": "title: Data\n",
};

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/**
 * Writes a project in a temporary folder: the base files, then `files` on top (a `null` value
 * removes a base file). Removed after each test.
 */
export function makeProject(files: Readonly<Record<string, string | null>> = {}): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "slidebreeze-validate-")));
  roots.push(root);
  for (const [path, content] of Object.entries({ ...BASE_FILES, ...files })) {
    if (content === null) continue;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

/** The issues `validate` finds in a project made of the base files and `files`. */
export function issuesOf(
  files: Readonly<Record<string, string | null>> = {},
  options: ValidateOptions = {},
): readonly ReportIssue[] {
  return validateProject(makeProject(files), options).issues;
}

/** The manifest of the base project with changes. */
export function manifest(change: (data: Record<string, unknown>) => void): string {
  const data = JSON.parse(BASE_FILES["presentation.json"] ?? "{}");
  change(data);
  return `${JSON.stringify(data, null, 2)}\n`;
}
