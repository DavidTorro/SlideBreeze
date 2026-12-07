import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The showcase deck, which `check` must pass (spec §20). */
export const SHOWCASE = fileURLToPath(new URL("../../../examples/showcase", import.meta.url));

/** One slide of a test project: its id and the files of its folder. */
export interface TestSlide {
  readonly id: string;
  readonly files: Readonly<Record<string, string | Buffer>>;
}

/**
 * Writes a presentation to a new temporary folder outside the repository, with one folder per
 * slide (`slides/<id>`) and the given theme colors.
 *
 * @returns The real path of the project root.
 */
export function writeProject(
  slides: readonly TestSlide[],
  options: { colors?: Record<string, string>; files?: Record<string, string> } = {},
): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "slidebreeze-check-")));
  const presentation = {
    id: "check-fixture",
    title: "Check fixture",
    lang: "en",
    ...(options.colors ? { theme: { colors: options.colors } } : {}),
    slides: slides.map((slide) => ({ id: slide.id, dir: `slides/${slide.id}` })),
  };
  const files: Record<string, string | Buffer> = {
    "presentation.json": JSON.stringify(presentation, null, 2),
    ...options.files,
  };
  for (const slide of slides) {
    for (const [name, content] of Object.entries(slide.files)) {
      files[`slides/${slide.id}/${name}`] = content;
    }
  }
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

/** A slide whose design is `body` (JSX inside `defineSlide`) and whose text is `yaml`. */
export const slide = (id: string, body: string, yaml = ""): TestSlide => ({
  id,
  files: {
    "slide.tsx": `import { defineSlide } from "slidebreeze";\n\nexport default defineSlide(({ text }) => (\n${body}\n));\n`,
    "text.yaml": yaml,
  },
});
