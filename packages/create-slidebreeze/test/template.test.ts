import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createProject } from "../src/create.ts";
import { templateDir } from "../src/source.ts";

/** The `slidebreeze` command of the repository, run directly (spec §21). */
const SLIDEBREEZE = fileURLToPath(new URL("../../slidebreeze/src/cli/bin.ts", import.meta.url));

function slidebreeze(args: readonly string[], cwd: string) {
  return spawnSync(process.execPath, [SLIDEBREEZE, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
    timeout: 120_000,
  });
}

let cwd = "";
let root = "";

beforeAll(() => {
  cwd = realpathSync(mkdtempSync(join(tmpdir(), "create-slidebreeze-template-")));
  root = createProject({
    name: "first-deck",
    cwd,
    templateDir: templateDir(),
    dependency: "link:../unused",
  });
});

afterAll(() => {
  rmSync(cwd, { recursive: true, force: true });
});

describe("the default template (spec §7.1, §16)", () => {
  it("has every file a new project needs", () => {
    for (const file of [
      "presentation.json",
      "slides/01-intro/slide.tsx",
      "slides/01-intro/text.yaml",
      "package.json",
      "tsconfig.json",
      ".gitignore",
      "README.md",
      "AGENTS.md",
      "CLAUDE.md",
      "assets/fonts/OFL-Fraunces.txt",
    ]) {
      expect(existsSync(join(root, file)), file).toBe(true);
    }
    expect(existsSync(join(root, "vite.config.ts"))).toBe(false);
  });

  it("has the scripts of a project and depends on slidebreeze", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    expect(Object.keys(pkg.scripts)).toEqual(
      expect.arrayContaining(["dev", "build", "validate", "check"]),
    );
    expect(pkg.dependencies).toEqual({ slidebreeze: "link:../unused" });
  });

  it("ignores what tools generate", () => {
    const ignored = readFileSync(join(root, ".gitignore"), "utf8").split("\n");
    expect(ignored).toEqual(expect.arrayContaining(["node_modules/", "output/", ".slidebreeze/"]));
  });

  it("has an AGENTS.md short enough to read at once, which CLAUDE.md imports", () => {
    const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
    expect(agents.split("\n").length).toBeLessThanOrEqual(250);
    expect(readFileSync(join(root, "CLAUDE.md"), "utf8")).toMatch(/^@AGENTS\.md$/m);
  });

  it("puts the title in the README", () => {
    expect(readFileSync(join(root, "README.md"), "utf8")).toMatch(/^# First Deck\n/);
  });

  it("passes validate with no errors and no warnings", () => {
    const result = slidebreeze(["validate", "--json"], root);
    expect(result.stderr).toBe("");
    expect(JSON.parse(result.stdout)).toMatchObject({ ok: true, errors: 0, warnings: 0 });
    expect(result.status).toBe(0);
  });

  it("passes check with no errors and no warnings", () => {
    const result = slidebreeze(["check", "--json"], root);
    const report = JSON.parse(result.stdout);
    expect(report.issues).toEqual([]);
    expect(report).toMatchObject({ ok: true, errors: 0, warnings: 0 });
    expect(report.screenshots).toEqual([
      ".slidebreeze/check/intro@0.png",
      ".slidebreeze/check/intro@1.png",
      ".slidebreeze/check/intro@2.png",
    ]);
    expect(result.status).toBe(0);
  }, 120_000);

  it("builds its HTML, offline, with the title of the project", () => {
    const result = slidebreeze(["build"], root);
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    const html = readFileSync(join(root, "output/first-deck.html"), "utf8");
    expect(html).toContain("<title>First Deck</title>");
    expect(html).toContain("First Deck");
  }, 120_000);
});
