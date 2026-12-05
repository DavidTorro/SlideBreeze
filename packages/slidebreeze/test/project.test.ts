// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkSlideFolders, loadPresentation } from "../src/build/project.ts";
import { type Presentation, parsePresentation } from "../src/schema/presentation.ts";

let root: string;
let outside: string;

const addSlide = (dir: string, files = ["slide.tsx", "text.yaml"]): void => {
  mkdirSync(join(root, dir), { recursive: true });
  for (const file of files) writeFileSync(join(root, dir, file), "");
};

const presentation = (...dirs: string[]): Presentation =>
  parsePresentation({
    id: "talk",
    title: "Talk",
    slides: dirs.map((dir, index) => ({ id: `s${index}`, dir })),
  });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "slidebreeze-project-"));
  outside = mkdtempSync(join(tmpdir(), "slidebreeze-outside-"));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  rmSync(outside, { recursive: true, force: true });
});

describe("checkSlideFolders", () => {
  it("accepts folders with slide.tsx and text.yaml, written in any form", () => {
    addSlide("slides/01-intro");
    addSlide("slides/02-data");
    expect(checkSlideFolders(root, presentation("slides/01-intro", "./slides/02-data/"))).toEqual(
      [],
    );
  });

  it("says when a folder does not exist", () => {
    expect(checkSlideFolders(root, presentation("slides/missing"))).toEqual([
      {
        path: ["slides", 0, "dir"],
        message: 'points to "slides/missing", which does not exist: create it or fix the path',
      },
    ]);
  });

  it("says which file a slide folder lacks", () => {
    addSlide("slides/a", ["slide.tsx"]);
    addSlide("slides/b", ["text.yaml"]);
    addSlide("slides/c", []);
    const messages = checkSlideFolders(root, presentation("slides/a", "slides/b", "slides/c")).map(
      (issue) => issue.message,
    );
    expect(messages).toEqual([
      'points to "slides/a", which has no text.yaml: every slide folder needs slide.tsx and text.yaml',
      'points to "slides/b", which has no slide.tsx: every slide folder needs slide.tsx and text.yaml',
      'points to "slides/c", which has no slide.tsx and no text.yaml: every slide folder needs slide.tsx and text.yaml',
    ]);
  });

  it("rejects a file where a folder should be", () => {
    writeFileSync(join(root, "slides.tsx"), "");
    expect(checkSlideFolders(root, presentation("slides.tsx"))[0]?.message).toContain(
      "is a file, not a folder",
    );
  });

  it("rejects a folder that links outside the project (spec §19)", () => {
    writeFileSync(join(outside, "slide.tsx"), "");
    writeFileSync(join(outside, "text.yaml"), "");
    symlinkSync(outside, join(root, "linked"));
    expect(checkSlideFolders(root, presentation("linked"))[0]?.message).toBe(
      'points to "linked", which links outside the project',
    );
  });
});

describe("loadPresentation", () => {
  const write = (content: string): void => writeFileSync(join(root, "presentation.json"), content);
  const valid = { id: "talk", title: "Talk", slides: [{ id: "intro", dir: "slides/01-intro" }] };

  it("reads, checks and fills in defaults", () => {
    addSlide("slides/01-intro");
    write(JSON.stringify(valid));
    expect(loadPresentation(root)).toEqual({
      ...valid,
      lang: "en",
      transition: "fade",
      progress: false,
    });
  });

  it("says when presentation.json is missing", () => {
    expect(() => loadPresentation(root)).toThrow(`presentation.json was not found in ${root}`);
  });

  it("says when presentation.json is not valid JSON", () => {
    write("{ id: 1 ");
    expect(() => loadPresentation(root)).toThrow(/^presentation\.json is not valid JSON: /);
  });

  it("reports schema problems before looking at the disk", () => {
    write(JSON.stringify({ ...valid, transtion: "fade" }));
    expect(() => loadPresentation(root)).toThrow("Did you mean `transition`?");
  });

  it("reports missing slide files with the field path", () => {
    write(JSON.stringify(valid));
    expect(() => loadPresentation(root)).toThrow(
      'presentation.json: `slides[0].dir` points to "slides/01-intro", which does not exist',
    );
  });
});
