// @vitest-environment node
import { copyFileSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildHtml } from "../src/build/build-html.ts";
import { formatBuildError } from "../src/build/errors.ts";
import { videoSeconds, videoWarning } from "../src/build/video.ts";
import { yamlToModule } from "../src/build/yaml-module.ts";
import { copyFixture } from "./cli-helpers.ts";

/** Solid-color clips made with ffmpeg: 64×36 px, a few KB each. */
const VIDEOS = fileURLToPath(new URL("./fixtures/videos/", import.meta.url));
const video = (name: string): Buffer => readFileSync(join(VIDEOS, name));

describe("video length, from the file's header", () => {
  it("reads MP4 and WebM", () => {
    expect(videoSeconds(video("clip-5s.mp4"))).toBeCloseTo(5, 1);
    expect(videoSeconds(video("clip-60s.mp4"))).toBeCloseTo(60, 1);
    expect(videoSeconds(video("clip-5s.webm"))).toBeCloseTo(5, 1);
  });

  it("gives up on a file it cannot read", () => {
    expect(videoSeconds(Buffer.from("not a video"))).toBeUndefined();
  });

  it("warns past 30 s, or past 5 MB when the length cannot be read", () => {
    expect(videoWarning(video("clip-5s.mp4"), "a.mp4")).toBeUndefined();
    expect(videoWarning(video("clip-60s.mp4"), "slides/01-intro/long.mp4")).toBe(
      "slides/01-intro/long.mp4 lasts 60 s, more than 30 s: the whole video goes into the final HTML. Use a short looping clip (spec §13).",
    );
    expect(videoWarning(Buffer.alloc(1024), "small.webm")).toBeUndefined();
    expect(videoWarning(Buffer.alloc(6 * 1024 * 1024), "big.webm")).toMatch(
      /^big\.webm weighs 6\.0 MB and its length cannot be read: /,
    );
  });
});

describe("video in a slide (spec §8.3, §13)", () => {
  /** The deck fixture with videos next to its slide and this text.yaml. */
  function project(yaml: string, tsx?: string): string {
    const root = copyFixture("deck");
    const slide = join(root, "slides/01-intro");
    for (const name of ["clip-5s.mp4", "clip-60s.mp4", "clip-5s.webm"]) {
      copyFileSync(join(VIDEOS, name), join(slide, name));
    }
    writeFileSync(join(slide, "text.yaml"), yaml);
    writeFileSync(
      join(slide, "slide.tsx"),
      tsx ??
        `import { defineSlide } from "slidebreeze";
export default defineSlide(({ text }) => <video src={text.clip} autoplay muted loop />);
`,
    );
    return root;
  }

  it("is a path in text.yaml, resolved from the slide folder", () => {
    const root = project("clip: clip-5s.webm\n");
    try {
      const yaml = join(root, "slides/01-intro/text.yaml");
      expect(yamlToModule(readFileSync(yaml, "utf8"), yaml, root)).toContain(
        'from "./clip-5s.webm"',
      );
      expect(() => yamlToModule("clip: missing.mp4\n", yaml, root)).toThrow(
        "Video not found: `missing.mp4` (key `clip`). Check the path, which starts at the slide folder, or add the video.",
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("inlines a short clip without a warning", async () => {
    const root = project("clip: clip-5s.mp4\n");
    try {
      const { html, warnings } = await buildHtml(root);
      expect(html).toContain(`data:video/mp4;base64,${video("clip-5s.mp4").toString("base64")}`);
      expect(html).not.toContain("clip-5s.mp4");
      expect(warnings).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);

  it("inlines a video imported in slide.tsx, and warns when it is long", async () => {
    const root = project(
      "title: Hi\n",
      `import { defineSlide } from "slidebreeze";
import clip from "./clip-60s.mp4";
export default defineSlide(() => <video src={clip} autoplay muted loop />);
`,
    );
    try {
      const { html, warnings } = await buildHtml(root);
      expect(html).toContain("data:video/mp4;base64,");
      expect(warnings).toEqual([
        "slides/01-intro/clip-60s.mp4 lasts 60 s, more than 30 s: the whole video goes into the final HTML. Use a short looping clip (spec §13).",
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);

  it("fails the build when the video of text.yaml does not exist", async () => {
    const root = project("clip: gone.webm\n");
    try {
      const message = await buildHtml(root).then(
        () => "",
        (error: unknown) => formatBuildError(error, root),
      );
      expect(message).toContain("slides/01-intro/text.yaml:1:7: Video not found: `gone.webm`");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});

describe("a video on the internet", () => {
  it("is an error in text.yaml, with its key", async () => {
    const root = copyFixture("deck");
    try {
      writeFileSync(
        join(root, "slides/01-intro/text.yaml"),
        "title: Hi\nclip: https://example.com/clip.mp4\n",
      );
      const message = await buildHtml(root).then(
        () => "",
        (error: unknown) => formatBuildError(error, root),
      );
      expect(message).toContain(
        "slides/01-intro/text.yaml:2:7: `https://example.com/clip.mp4` (key `clip`) is a video on the internet",
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
