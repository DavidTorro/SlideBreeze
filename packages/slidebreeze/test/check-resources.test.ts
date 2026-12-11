// @vitest-environment node
import { rmSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCheck } from "../src/check/run.ts";
import type { Issue } from "../src/cli/report.ts";
import { slide, writeProject } from "./check-helpers.ts";

const GIF = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

describe("check: images, errors and remote resources (spec §14.2)", () => {
  let root: string;
  let issues: readonly Issue[];

  beforeAll(async () => {
    root = writeProject([
      {
        id: "broken",
        files: {
          "slide.tsx": `import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section class="p-20">
    <h1>Resource fixture</h1>
    <img src={text.photo} alt="" class="size-40" />
    <div class="hero size-40" />
  </section>
));
`,
          "text.yaml": "photo: images/broken.png\n",
          "images/broken.png": "this is not a picture",
          "style.css": '.hero { background-image: url("/images/missing.png"); }\n',
        },
      },
      slide("missing", "  <h1>{text.nope}</h1>", "title: Here\n"),
      slide(
        "remote",
        '  <section><h1>Remote image</h1><img src="https://example.com/photo.png" alt="" class="size-40" /></section>',
      ),
      slide(
        "throws",
        `  <section><h1>Throwing image</h1><img src="${GIF}" alt="" onLoad={() => setTimeout(() => { throw new Error("boom"); })} /></section>`,
      ),
    ]);
    ({ issues } = await runCheck(root));
  }, 60_000);

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const of = (slide: string) => issues.filter((issue) => issue.slide === slide);

  it("an image that does not load is an error with its file and key", () => {
    expect(of("broken")).toContainEqual(
      expect.objectContaining({
        severity: "error",
        rule: "image-not-loaded",
        file: "slides/broken/text.yaml",
        key: "photo",
        line: 1,
      }),
    );
  });

  it("so is a CSS url() that does not load, in the CSS file that has it", () => {
    expect(of("broken")).toContainEqual(
      expect.objectContaining({
        severity: "error",
        rule: "image-not-loaded",
        file: "slides/broken/style.css",
        message: expect.stringContaining("/images/missing.png"),
      }),
    );
    expect(of("broken")).toHaveLength(2);
  });

  it("a slide that shows its error box is an error with its message, once", () => {
    expect(of("missing")).toEqual([
      expect.objectContaining({
        severity: "error",
        rule: "slide-error",
        file: "slides/missing/text.yaml",
        message: expect.stringContaining("Missing text `nope`"),
      }),
    ]);
  });

  it("a blocked remote resource is a warning", () => {
    expect(of("remote")).toEqual([
      expect.objectContaining({
        severity: "warning",
        rule: "remote-resource",
        file: "slides/remote/slide.tsx",
        message: expect.stringContaining("https://example.com/photo.png"),
      }),
    ]);
  });

  it("with --slide, reports nothing of the other slides", async () => {
    const only = await runCheck(root, { slide: "remote" });
    expect(only.issues).toEqual([expect.objectContaining({ rule: "remote-resource" })]);
  }, 60_000);

  it("an uncaught exception is an error", () => {
    expect(of("throws")).toEqual([
      expect.objectContaining({
        severity: "error",
        rule: "uncaught-error",
        file: "slides/throws/slide.tsx",
        message: "Uncaught Error: boom",
      }),
    ]);
  });
});

describe("check: an error of the whole presentation", () => {
  let root: string;

  beforeAll(() => {
    root = writeProject([slide("intro", "  <h1>{text.title}</h1>", "title: Hi\n")], {
      files: { "styles/global.css": "body { color: red; }\n" },
    });
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("is one error with its file, and no position is checked", async () => {
    const { issues, positions } = await runCheck(root);
    expect(positions).toEqual([]);
    expect(issues).toEqual([
      expect.objectContaining({
        severity: "error",
        rule: "presentation-error",
        file: "styles/global.css",
        line: 1,
      }),
    ]);
  }, 60_000);
});
