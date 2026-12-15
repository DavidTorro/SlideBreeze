// @vitest-environment node
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { parseTextYaml } from "../src/build/yaml-module.ts";
import { formatJson } from "../src/cli/add-slide.ts";
import { copyFixture, runBin } from "./cli-helpers.ts";

const projects: string[] = [];

/** A project with two slides, `intro` (slides/01-intro) and `more` (slides/02-more). */
function twoSlides(): string {
  const root = copyFixture("deck");
  projects.push(root);
  cpSync(join(root, "slides/01-intro"), join(root, "slides/02-more"), { recursive: true });
  const manifest = join(root, "presentation.json");
  const data = JSON.parse(readFileSync(manifest, "utf8"));
  data.slides.push({ id: "more", dir: "slides/02-more" });
  writeFileSync(manifest, `${JSON.stringify(data, null, 2)}\n`);
  return root;
}

const manifestOf = (root: string) =>
  JSON.parse(readFileSync(join(root, "presentation.json"), "utf8"));
const slideIds = (root: string): string[] =>
  manifestOf(root).slides.map((slide: { id: string }) => slide.id);
/** Every file of the project, to check that a refused command changed nothing. */
const snapshot = (root: string) =>
  readdirSync(root, { recursive: true, encoding: "utf8" })
    .sort()
    .map((path) => [path, existsSync(join(root, path)) ? statLabel(root, path) : ""]);
const statLabel = (root: string, path: string): string => {
  try {
    return readFileSync(join(root, path), "utf8");
  } catch {
    return "(folder)";
  }
};

afterEach(() => {
  for (const root of projects.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("slidebreeze add slide", () => {
  it("creates the next numbered folder, adds it at the end and the project builds", () => {
    const root = twoSlides();
    const result = runBin(["add", "slide", "data"], { cwd: root });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Added slide "data" in slides/03-data (3 of 3)');
    expect(readdirSync(join(root, "slides/03-data")).sort()).toEqual(["slide.tsx", "text.yaml"]);
    expect(manifestOf(root).slides.at(-1)).toEqual({ id: "data", dir: "slides/03-data" });
    expect(existsSync(join(root, ".slidebreeze/types/slides/03-data/text.d.yaml.ts"))).toBe(true);
    expect(runBin(["build"], { cwd: root }).status).toBe(0);
    expect(readFileSync(join(root, "output/fixture.html"), "utf8")).toContain("Data");
  }, 60_000);

  it("writes a slide with its title from the YAML, no text in the code, and notes", () => {
    const root = twoSlides();
    runBin(["add", "slide", "next-steps"], { cwd: root });
    const dir = join(root, "slides/03-next-steps");
    const code = readFileSync(join(dir, "slide.tsx"), "utf8");
    const yaml = readFileSync(join(dir, "text.yaml"), "utf8");
    expect(code).toContain("defineSlide<Text>");
    expect(code).toContain("{text.title}");
    const data = parseTextYaml(yaml, "slides/03-next-steps/text.yaml");
    expect(data.title).toBe("Next steps");
    expect(typeof data.notes).toBe("string");
  });

  it("copies the base slide.tsx of the package as it is", () => {
    const root = twoSlides();
    runBin(["add", "slide", "data"], { cwd: root });
    // The base slide is rendered on its own in slide-template.test.tsx.
    const template = fileURLToPath(new URL("../templates/slide/slide.tsx", import.meta.url));
    expect(readFileSync(join(root, "slides/03-data/slide.tsx"), "utf8")).toBe(
      readFileSync(template, "utf8"),
    );
  });

  it("places the slide after another one with --after, leaving the others alone", () => {
    const root = twoSlides();
    const before = manifestOf(root).slides;
    const result = runBin(["add", "slide", "extra", "--after", "intro"], { cwd: root });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Added slide "extra" in slides/03-extra (2 of 3)');
    expect(manifestOf(root).slides).toEqual([
      before[0],
      { id: "extra", dir: "slides/03-extra" },
      before[1],
    ]);
  });

  it("keeps the order of the keys and writes 2-space indentation, one line per slide", () => {
    const root = twoSlides();
    runBin(["add", "slide", "data"], { cwd: root });
    const text = readFileSync(join(root, "presentation.json"), "utf8");
    expect(Object.keys(JSON.parse(text))).toEqual(["id", "title", "lang", "slides"]);
    expect(text).toBe(`{
  "id": "fixture",
  "title": "Fixture <deck>",
  "lang": "es",
  "slides": [
    { "id": "intro", "dir": "slides/01-intro" },
    { "id": "more", "dir": "slides/02-more" },
    { "id": "data", "dir": "slides/03-data" }
  ]
}
`);
  });

  it("rewrites the showcase manifest exactly as it is written", () => {
    const showcase = fileURLToPath(
      new URL("../../../examples/showcase/presentation.json", import.meta.url),
    );
    const text = readFileSync(showcase, "utf8");
    expect(`${formatJson(JSON.parse(text))}\n`).toBe(text);
  });

  it("breaks an object that does not fit in 100 columns", () => {
    const long = { id: "a", dir: `slides/${"x".repeat(80)}` };
    expect(formatJson({ slides: [long] })).toBe(
      `{\n  "slides": [\n    {\n      "id": "a",\n      "dir": "${long.dir}"\n    }\n  ]\n}`,
    );
  });

  it("refuses an id that is already used and changes nothing", () => {
    const root = twoSlides();
    const before = snapshot(root);
    const result = runBin(["add", "slide", "more"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('There is already a slide with the id "more"');
    expect(snapshot(root)).toEqual(before);
  });

  it.each(["2 words", "_under", "ñandú", "a/b"])("refuses the id %j and changes nothing", (id) => {
    const root = twoSlides();
    const before = snapshot(root);
    const result = runBin(["add", "slide", id], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("is not a valid slide id");
    expect(snapshot(root)).toEqual(before);
  });

  it("refuses --after with an id that does not exist, suggesting the right one", () => {
    const root = twoSlides();
    const before = snapshot(root);
    const result = runBin(["add", "slide", "extra", "--after", "intor"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('There is no slide "intor" to place it after');
    expect(result.stderr).toContain("Did you mean `intro`?");
    expect(snapshot(root)).toEqual(before);
  });

  it("does not accept image arguments or options for add slide", () => {
    const root = twoSlides();
    const before = snapshot(root);
    expect(runBin(["add", "slide", "extra", "--key", "image"], { cwd: root })).toEqual({
      status: 1,
      stdout: "",
      stderr: "Error: Unknown option `--key`\n",
    });
    expect(runBin(["add", "slide", "extra", "capture.png"], { cwd: root })).toEqual({
      status: 1,
      stdout: "",
      stderr: "Error: Unused args: `capture.png`\n",
    });
    expect(snapshot(root)).toEqual(before);
  });

  it("suggests add slide for an unknown kind", () => {
    const root = twoSlides();
    const result = runBin(["add", "slid", "extra"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Did you mean `slidebreeze add slide extra`?");
  });

  it("refuses to add to a broken presentation.json", () => {
    const root = twoSlides();
    const manifest = join(root, "presentation.json");
    writeFileSync(manifest, readFileSync(manifest, "utf8").replace('"lang"', '"lnag"'));
    const before = snapshot(root);
    const result = runBin(["add", "slide", "extra"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("`lnag` is not a known key");
    expect(snapshot(root)).toEqual(before);
  });

  it("starts at 01 in a project whose folders have no number", () => {
    const root = copyFixture("three-slides");
    projects.push(root);
    runBin(["add", "slide", "extra"], { cwd: root });
    expect(slideIds(root)).toEqual(["intro", "data", "close", "extra"]);
    expect(existsSync(join(root, "slides/01-extra/slide.tsx"))).toBe(true);
  });
});
