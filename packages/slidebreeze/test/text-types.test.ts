// @vitest-environment node
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { writeTextTypes, yamlToTypes } from "../src/build/text-types.ts";

const fixture = fileURLToPath(new URL("./fixtures/deck", import.meta.url));
const src = fileURLToPath(new URL("../src/", import.meta.url));
const file = "slides/01-intro/text.yaml";

const temps: string[] = [];
const copyFixture = (): string => {
  const dir = mkdtempSync(join(tmpdir(), "slidebreeze-types-"));
  temps.push(dir);
  // Skip types that other tests generated inside the fixture.
  cpSync(fixture, dir, { recursive: true, filter: (path) => !path.includes(".slidebreeze") });
  return dir;
};
afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("text.yaml → types", () => {
  it("types strings as RichText, plus numbers, booleans and null", () => {
    const code = yamlToTypes("title: Hi\nyear: 2026\nlive: true\nnothing: null\n", file);
    expect(code).toContain('import type { RichText } from "slidebreeze";');
    expect(code).toContain("export type Text = {");
    expect(code).toContain("  readonly title: RichText;");
    expect(code).toContain("  readonly year: number;");
    expect(code).toContain("  readonly live: boolean;");
    expect(code).toContain("  readonly nothing: null;");
    expect(code).toContain(`from ${file}`);
  });

  it("types lists and nested groups", () => {
    const code = yamlToTypes("points:\n  - a\n  - b\nstats:\n  users: 3\n  label: Users\n", file);
    expect(code).toContain("  readonly points: readonly RichText[];");
    expect(code).toContain(
      "  readonly stats: {\n    readonly users: number;\n    readonly label: RichText;\n  };",
    );
  });

  it("merges list items with different keys, marking missing ones optional", () => {
    const code = yamlToTypes("cards:\n  - title: A\n    icon: x.svg\n  - title: B\n", file);
    expect(code).toContain(
      "  readonly cards: readonly {\n    readonly title: RichText;\n    readonly icon?: RichText;\n  }[];",
    );
  });

  it("uses a union for mixed lists and quotes keys that are not identifiers", () => {
    const code = yamlToTypes('mixed:\n  - a\n  - 1\n"two words": x\nempty: []\n', file);
    expect(code).toContain("  readonly mixed: readonly (RichText | number)[];");
    expect(code).toContain('  readonly "two words": RichText;');
    expect(code).toContain("  readonly empty: readonly never[];");
  });

  it("gives an empty type for an empty file", () => {
    expect(yamlToTypes("", file)).toContain("export type Text = {};");
  });
});

describe("writeTextTypes", () => {
  it("writes one declaration per slide into .slidebreeze/types", () => {
    const root = copyFixture();
    const written = writeTextTypes(root);
    const target = join(root, ".slidebreeze/types/slides/01-intro/text.d.yaml.ts");
    expect(written).toEqual([target]);
    expect(readFileSync(target, "utf8")).toContain("readonly title: RichText;");
  });

  it("does not rewrite files whose content did not change", () => {
    const root = copyFixture();
    writeTextTypes(root);
    expect(writeTextTypes(root)).toEqual([]);
  });

  it("lets the editor know the keys: unknown keys are type errors", () => {
    const root = copyFixture();
    writeTextTypes(root);
    const typescript = dirname(createRequire(import.meta.url).resolve("typescript/package.json"));
    writeFileSync(
      join(root, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          target: "ES2022",
          lib: ["ES2022", "DOM"],
          module: "ESNext",
          moduleResolution: "Bundler",
          verbatimModuleSyntax: true,
          allowImportingTsExtensions: true,
          jsx: "react-jsx",
          jsxImportSource: "slidebreeze",
          allowArbitraryExtensions: true,
          rootDirs: [".", ".slidebreeze/types"],
          paths: {
            slidebreeze: [join(src, "index.ts")],
            "slidebreeze/jsx-runtime": [join(src, "runtime/jsx-runtime.ts")],
            "slidebreeze/icons": [join(src, "runtime/icons.ts")],
          },
        },
        include: ["slides", ".slidebreeze/types"],
      }),
    );
    writeFileSync(
      join(root, "slides/01-intro/check.tsx"),
      `import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

export default defineSlide<Text>(({ text }) => (
  <section>
    <h1>{text.title}</h1>
    {/* @ts-expect-error: not a key of text.yaml */}
    <p>{text.subtitle}</p>
  </section>
));
`,
    );
    const tsc = join(typescript, "bin/tsc");
    const run = () => execFileSync(process.execPath, [tsc, "-p", root], { encoding: "utf8" });
    expect(run).not.toThrow();

    // Without the expectation comment the same file must fail, naming the key.
    const check = join(root, "slides/01-intro/check.tsx");
    writeFileSync(
      check,
      readFileSync(check, "utf8").replace(/\s*\{\/\* @ts-expect-error.*\*\/\}/, ""),
    );
    let output = "";
    try {
      run();
    } catch (error) {
      output = String((error as { stdout?: string }).stdout);
    }
    expect(output).toContain("subtitle");
    expect(existsSync(join(root, ".slidebreeze/types/slides/01-intro/text.d.yaml.ts"))).toBe(true);
  });
});
