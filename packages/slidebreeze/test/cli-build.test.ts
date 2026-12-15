// @vitest-environment node
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildHtml } from "../src/build/build-html.ts";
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

describe("slidebreeze build", () => {
  it("accepts --no-index and --no-toggle and documents both flags in help", () => {
    const root = project();
    const result = runBin(["build", "--no-index", "--no-toggle"], { cwd: root });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/^slidebreeze: wrote output\/fixture\.html \(\d+\.\d KB\)$/m);
    const help = runBin(["build", "--help"], { cwd: root });
    expect(help.status).toBe(0);
    expect(help.stderr).toBe("");
    expect(help.stdout).toContain("--no-index");
    expect(help.stdout).toContain("--no-toggle");
  }, 60_000);

  it("writes output/<id>.html and prints its path and size", async () => {
    const root = project();
    const result = runBin(["build"], { cwd: root });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/^slidebreeze: wrote output\/fixture\.html \(\d+\.\d KB\)$/m);
    const html = readFileSync(join(root, "output/fixture.html"), "utf8");
    // The same file the build function writes on its own.
    expect(html).toBe((await buildHtml(root)).html);
  }, 60_000);

  it("builds the folder given on the command line", () => {
    const root = project();
    const result = runBin(["build", root], { cwd: join(root, "slides") });
    expect(result.status).toBe(0);
    expect(existsSync(join(root, "output/fixture.html"))).toBe(true);
  }, 60_000);

  it("fails on a broken presentation.json with the message of §7.2", () => {
    const root = project();
    const manifest = join(root, "presentation.json");
    const data = JSON.parse(readFileSync(manifest, "utf8"));
    writeFileSync(manifest, JSON.stringify({ ...data, transtion: "fade" }));
    const result = runBin(["build"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "presentation.json: `transtion` is not a known key. Did you mean `transition`?",
    );
    expect(result.stderr).not.toMatch(/^\s+at /m);
    expect(existsSync(join(root, "output"))).toBe(false);
  }, 60_000);

  it("fails when a slide does not compile, naming the file", () => {
    const root = project();
    writeFileSync(join(root, "slides/01-intro/slide.tsx"), "export default <div>;\n");
    const result = runBin(["build"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("slides/01-intro/slide.tsx:1:21: Unexpected token");
    expect(result.stderr).toContain("> 1 | export default <div>;");
    expect(result.stderr).not.toMatch(/^\s+at /m);
    expect(existsSync(join(root, "output"))).toBe(false);
  }, 60_000);
});
