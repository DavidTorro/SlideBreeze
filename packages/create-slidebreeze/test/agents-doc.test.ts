import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { PRESETS } from "../../slidebreeze/src/runtime/presets.ts";
import { TRANSITIONS } from "../../slidebreeze/src/schema/presentation.ts";
import { createProject } from "../src/create.ts";
import { templateDir } from "../src/source.ts";

/**
 * The template's AGENTS.md is the only documentation the AI that makes a deck reads (spec §16): it
 * must name everything that exists, and nothing that does not.
 */
const TEMPLATE = templateDir();
const DOC = readFileSync(join(TEMPLATE, "AGENTS.md"), "utf8");
const SCRIPTS = Object.keys(
  (JSON.parse(readFileSync(join(TEMPLATE, "package.json"), "utf8")) as { scripts: object }).scripts,
);
const SLIDEBREEZE = realpathSync(fileURLToPath(new URL("../../slidebreeze", import.meta.url)));
/** The commands `slidebreeze --help` lists (its "Commands:" block). */
const COMMAND_NAMES = (() => {
  const help = spawnSync(process.execPath, [`${SLIDEBREEZE}/src/cli/bin.ts`, "--help"], {
    encoding: "utf8",
  }).stdout;
  const list = help.slice(
    help.indexOf("Commands:"),
    help.indexOf("\n\n", help.indexOf("Commands:")),
  );
  return [...list.matchAll(/^ {2}(\w+)/gm)].map((match) => match[1] ?? "");
})();
const TSC = fileURLToPath(new URL("../../../node_modules/typescript/bin/tsc", import.meta.url));

const unique = (values: Iterable<string>): string[] => [...new Set(values)].sort();
const all = (pattern: RegExp, text = DOC): string[] =>
  unique([...text.matchAll(pattern)].map((match) => match[1] ?? ""));

/** The lines of the section that starts with `heading`, up to the next heading. */
function section(heading: string): string {
  const start = DOC.indexOf(`\n${heading}\n`);
  expect(start, heading).toBeGreaterThan(-1);
  const rest = DOC.slice(start + heading.length + 2);
  return rest.slice(0, rest.search(/\n#{1,3} /));
}

/** Fenced code blocks of a language, with the block of any language right before each. */
function blocks(): { lang: string; code: string }[] {
  return [...DOC.matchAll(/```(\w+)\n([\s\S]*?)```/g)].map((match) => ({
    lang: match[1] ?? "",
    code: match[2] ?? "",
  }));
}

describe("AGENTS.md of the template names every preset, transition and command", () => {
  it("has every preset in its table, and no other", () => {
    expect(all(/^\| `([\w-]+)` +\|/gm, section("### Presets"))).toEqual(unique(PRESETS));
  });

  it("only uses presets that exist", () => {
    for (const name of all(/animate="([^"]*)"/g)) expect(PRESETS).toContain(name);
  });

  it("lists every transition, and no other", () => {
    const line = DOC.split("\n").find((text) => text.startsWith("- Transitions")) ?? "";
    expect(all(/`([\w-]+)`/g, line)).toEqual(unique(TRANSITIONS));
    for (const name of all(/"transition": "([^"]*)"/g)) expect(TRANSITIONS).toContain(name);
  });

  it("has every command in its table, and no other", () => {
    expect(COMMAND_NAMES).toEqual(expect.arrayContaining(["dev", "validate", "check"]));
    expect(all(/`pnpm slidebreeze (\w+)/g, section("## Commands"))).toEqual(unique(COMMAND_NAMES));
  });

  it("only names commands that exist (no pdf in this phase)", () => {
    for (const name of all(/slidebreeze (\w+)/g)) expect(COMMAND_NAMES).toContain(name);
    for (const name of all(/(?:`| )(?:validate|check|build|dev) --([\w-]+)/g)) {
      expect(["slide", "json", "port", "open"]).toContain(name);
    }
  });

  it("only runs pnpm scripts the project has", () => {
    for (const name of all(/`pnpm (\w+)/g)) {
      expect([...SCRIPTS, "slidebreeze", "install"]).toContain(name);
    }
  });
});

describe("the TSX examples of AGENTS.md compile with SlideBreeze's types", () => {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "create-slidebreeze-doc-")));
  afterAll(() => rmSync(cwd, { recursive: true, force: true }));

  it("type-checks every example, and validate finds no error in those with their YAML", () => {
    const root = createProject({ name: "doc", cwd, templateDir: TEMPLATE, dependency: "unused" });
    mkdirSync(join(root, "node_modules"));
    symlinkSync(SLIDEBREEZE, join(root, "node_modules/slidebreeze"), "dir");

    const manifestFile = join(root, "presentation.json");
    const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
    const whole: string[] = [];
    const list = blocks();
    list.forEach(({ lang, code }, index) => {
      if (lang !== "tsx") return;
      const id = `doc-${index}`;
      const dir = join(root, "slides", id);
      mkdirSync(dir, { recursive: true });
      const previous = list[index - 1];
      const yaml = previous?.lang === "yaml" ? previous.code : "notes: An example.\n";
      writeFileSync(join(dir, "text.yaml"), yaml);
      if (code.includes("defineSlide")) {
        writeFileSync(join(dir, "slide.tsx"), code);
      } else {
        // A piece of JSX (the formatter ends it with `;`), inside a slide that reads the YAML block
        // right before it, or a loose `text` without one.
        const typed = previous?.lang === "yaml";
        writeFileSync(
          join(dir, "slide.tsx"),
          [
            'import { defineSlide } from "slidebreeze";',
            typed ? 'import type { Text } from "./text.yaml";' : "",
            `export default defineSlide${typed ? "<Text>" : ""}(({ text }) => (`,
            code.trim().replace(/;$/, ""),
            "));",
            "",
          ].join("\n"),
        );
      }
      // Validate reviews the examples that come with their YAML.
      if (previous?.lang === "yaml") whole.push(id);
      manifest.slides.push({ id, dir: `slides/${id}` });
    });
    expect(manifest.slides.length).toBeGreaterThan(2);
    writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));

    // validate writes the text types that `import type { Text } from "./text.yaml"` needs.
    const validate = spawnSync(
      process.execPath,
      [`${SLIDEBREEZE}/src/cli/bin.ts`, "validate", "--json"],
      {
        cwd: root,
        encoding: "utf8",
      },
    );
    const report = JSON.parse(validate.stdout) as {
      issues: { severity: string; slide?: string; message: string }[];
    };
    const wholeErrors = report.issues.filter(
      (issue) => issue.severity === "error" && whole.includes(issue.slide ?? ""),
    );
    expect(wholeErrors).toEqual([]);

    const tsc = spawnSync(process.execPath, [TSC, "--noEmit", "-p", root], { encoding: "utf8" });
    expect(tsc.stdout + tsc.stderr).toBe("");
    expect(tsc.status).toBe(0);
  }, 60_000);
});
