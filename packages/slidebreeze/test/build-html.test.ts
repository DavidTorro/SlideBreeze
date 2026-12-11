// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type BuildResult, buildHtml } from "../src/build/build-html.ts";

const root = fileURLToPath(new URL("./fixtures/deck", import.meta.url));
const outDir = join(root, "output");
const slides = [{ id: "intro", dir: "slides/01-intro" }];
let result: BuildResult;

beforeAll(async () => {
  rmSync(outDir, { recursive: true, force: true });
  result = await buildHtml(root);
}, 60_000);

afterAll(() => {
  rmSync(outDir, { recursive: true, force: true });
});

describe("single HTML build", () => {
  it("writes output/<id>.html and nothing else", () => {
    expect(result.file).toBe(resolve(outDir, "fixture.html"));
    expect(readdirSync(outDir)).toEqual(["fixture.html"]);
  });

  it("inlines the bundled runtime and slide in one module script", () => {
    expect(result.html.match(/<script\b[^>]*>/g)).toEqual(['<script type="module">']);
    expect(result.html).not.toMatch(/<script[^>]+src=/);
    expect(result.html).toContain("data-slidebreeze-canvas");
  });

  it("inlines the slide image as a data URI", () => {
    // The fixture image is a tiny GIF: WebP weighs less (spec §13, step 4).
    expect(result.html).toContain("data:image/webp;base64,");
    expect(result.html).not.toContain("hero.jpg");
  });

  it("brings the YAML as data, without the YAML parser or HMR code", () => {
    expect(result.html).toContain("Hello **fixture**");
    expect(result.html).not.toContain("YAMLParseError");
    expect(result.html).not.toContain("import.meta.hot");
  });

  it("embeds the CSS of the Tailwind classes the slides use, and nothing else", () => {
    const css = result.html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "";
    expect(css).toMatch(/\.flex\{display:flex\}/);
    expect(css).toMatch(/\.p-4\{padding:/);
    expect(css).toMatch(/\.text-5xl\{/);
    // Classes no slide uses are not generated, and the slide's text is not read as classes.
    expect(css).not.toMatch(/\.grid\{/);
    expect(css).not.toMatch(/\.text-9xl\{/);
    expect(css).not.toMatch(/\.fixture\{/);
    expect(result.html).not.toMatch(/<link\b/);
  });

  it("embeds the bundled Inter when the theme sets no body font", () => {
    expect(result.html).toMatch(
      /@font-face\{font-family:"Inter";src:url\("data:font\/woff2;base64,/,
    );
    expect(result.html).toContain("unicode-range:U+0000-00FF,");
    expect(result.html).not.toContain("/@slidebreeze/fonts/");
  });

  it("brings only the icons the slides import", () => {
    expect(result.html).toContain("M5 12h14");
    // ArrowLeft and AArrowDown are not used: their drawings stay out.
    expect(result.html).not.toContain("M19 12H5");
    expect(result.html).not.toContain("M3.304 13h6.392");
  });

  it("embeds each slide's style.css, applied only to its own slide", () => {
    expect(result.html).toMatch(/\[data-slide="?intro"?\] \.photo\{border-radius:8px\}/);
  });

  it("refuses an id that cannot name a file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "slidebreeze-build-"));
    try {
      for (const id of [undefined, "../escape", "a b"]) {
        writeFileSync(join(dir, "presentation.json"), JSON.stringify({ id, title: "T", slides }));
        await expect(buildHtml(dir)).rejects.toThrow("presentation.json: `id`");
      }
      expect(existsSync(join(dir, "output"))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
