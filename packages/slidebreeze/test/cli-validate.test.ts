// @vitest-environment node
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { copyFixture, runBin } from "./cli-helpers.ts";

const projects: string[] = [];
/** A fresh copy of a framework fixture outside the repository, removed after each test. */
const project = (name = "deck"): string => {
  const root = copyFixture(name);
  projects.push(root);
  return root;
};

afterEach(() => {
  for (const root of projects.splice(0)) rmSync(root, { recursive: true, force: true });
});

const breakManifest = (root: string): void => {
  const manifest = join(root, "presentation.json");
  const data = JSON.parse(readFileSync(manifest, "utf8"));
  writeFileSync(manifest, JSON.stringify({ ...data, transtion: "fade" }, null, 2));
};

describe("slidebreeze validate (validate.md S1, S2)", () => {
  it("passes a clean project with exit code 0", () => {
    const root = project();
    const result = runBin(["validate"], { cwd: root });
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("No problems found.");
    expect(result.status).toBe(0);
  });

  it("checks the folder given on the command line", () => {
    const root = project();
    breakManifest(root);
    const result = runBin(["validate", root], { cwd: join(root, "slides") });
    expect(result.status).toBe(1);
  });

  it("prints a report and exits with 1 when there are errors, without `Error:`", () => {
    const root = project();
    breakManifest(root);
    const result = runBin(["validate"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/^error presentation\.json/m);
    expect(result.stdout).toContain("[manifest]");
    expect(result.stdout).toContain("1 error, 0 warnings.");
    expect(result.stderr).toBe("");
  });

  it("gives one JSON object with --json", () => {
    const root = project();
    breakManifest(root);
    const result = runBin(["validate", "--json"], { cwd: root });
    expect(result.status).toBe(1);
    const report = JSON.parse(result.stdout);
    expect(report).toMatchObject({ ok: false, errors: 1, warnings: 0 });
    expect(report.issues[0]).toMatchObject({
      severity: "error",
      rule: "manifest",
      file: "presentation.json",
    });
  });

  it("reports an error and a warning with every field, in text and JSON", () => {
    const root = project();
    writeFileSync(
      join(root, "slides/01-intro/text.yaml"),
      "title: Hello\nphoto: images/hero.jpg\nextra: Unused\n",
    );
    writeFileSync(
      join(root, "slides/01-intro/slide.tsx"),
      readFileSync(join(root, "slides/01-intro/slide.tsx"), "utf8").replace(
        "{text.title}",
        "{text.title}{text.subtitle}",
      ),
    );
    const text = runBin(["validate"], { cwd: root });
    expect(text.status).toBe(1);
    expect(text.stdout).toContain("error slides/01-intro/slide.tsx:6:39 [missing-key]");
    expect(text.stdout).toContain("warning slides/01-intro/text.yaml:3:8 [unused-key]");
    expect(text.stdout).toContain("1 error, 1 warning.");

    const json = runBin(["validate", "--json"], { cwd: root });
    expect(json.status).toBe(1);
    expect(JSON.parse(json.stdout)).toEqual({
      ok: false,
      errors: 1,
      warnings: 1,
      issues: [
        {
          severity: "error",
          rule: "missing-key",
          file: "slides/01-intro/slide.tsx",
          line: 6,
          column: 39,
          key: "subtitle",
          slide: "intro",
          message: "Missing text `subtitle` in slides/01-intro/text.yaml.",
          hint: "Add it to the YAML or remove it from slide.tsx.",
        },
        {
          severity: "warning",
          rule: "unused-key",
          file: "slides/01-intro/text.yaml",
          line: 3,
          column: 8,
          key: "extra",
          slide: "intro",
          message: "`extra` is in slides/01-intro/text.yaml but slide.tsx does not use it.",
          hint: "Use it in the design or remove it from the YAML (`notes` is the place for speaker notes).",
        },
      ],
    });
  });

  it("exits with 0 when there are only warnings", () => {
    const root = project();
    writeFileSync(
      join(root, "slides/01-intro/text.yaml"),
      "title: Hello\nphoto: images/hero.jpg\nextra: Unused\n",
    );
    const result = runBin(["validate"], { cwd: root });
    expect(result.stdout).toContain("0 errors, 1 warning.");
    expect(result.status).toBe(0);
  });

  it("writes the types of text.yaml, also when it finds errors (spec §8.3)", () => {
    const root = project();
    breakManifest(root);
    const types = join(root, ".slidebreeze/types/slides/01-intro/text.d.yaml.ts");
    expect(existsSync(types)).toBe(false);
    const result = runBin(["validate"], { cwd: root });
    expect(result.status).toBe(1);
    expect(readFileSync(types, "utf8")).toContain("export type Text = {");
  });

  it("rejects an unknown --slide id with a suggestion", () => {
    const root = project();
    const result = runBin(["validate", "--slide", "intor"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Did you mean `intro`?");
  });

  it("fails outside a project like the other commands", () => {
    const root = project();
    const result = runBin(["validate"], { cwd: join(root, "slides") });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("No presentation.json in");
  });
});
