// @vitest-environment node
import { readFileSync, rmSync, writeFileSync } from "node:fs";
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
