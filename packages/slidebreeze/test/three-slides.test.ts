// @vitest-environment node
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type BuildResult, buildHtml } from "../src/build/build-html.ts";
import { loadPresentation } from "../src/build/project.ts";
import { writeTextTypes } from "../src/build/text-types.ts";
import { entryCode } from "../src/build/vite-plugin.ts";

const root = fileURLToPath(new URL("./fixtures/three-slides", import.meta.url));
let result: BuildResult;

beforeAll(async () => {
  result = await buildHtml(root);
}, 60_000);

afterAll(() => {
  rmSync(join(root, "output"), { recursive: true, force: true });
});

const texts = ["First slide text", "Second slide text", "Third slide text"];

describe("a presentation with three slides and two sections", () => {
  it("imports every slide in the order of presentation.json, not of the folders", () => {
    const code = entryCode(loadPresentation(root), false);
    const order = ["c-intro", "a-data", "b-close"].map((dir) =>
      code.indexOf(`/slides/${dir}/slide.tsx`),
    );
    expect(order.every((position) => position > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(code).toContain('section: "Opening"');
    expect(code).toContain('section: "Context"');
    // The transition into each slide; only `dev` warns about values it cannot animate.
    expect(code).toContain(
      'startPlayer(deck, {"progress":true,"transitions":["fade","fade","fade"]})',
    );
  });

  it("changes the order when two entries of slides swap, without touching the folders", () => {
    const presentation = loadPresentation(root);
    const [intro, data, close] = presentation.slides;
    const swapped = { ...presentation, slides: [data, intro, close] as typeof presentation.slides };
    const code = entryCode(swapped, false);
    expect(code.indexOf("/slides/a-data/")).toBeLessThan(code.indexOf("/slides/c-intro/"));
  });

  it("puts every slide in the single HTML file, in order", () => {
    const positions = texts.map((text) => result.html.indexOf(text));
    expect(positions.every((position) => position > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(result.html).toContain('<html lang="es">');
    expect(result.html.match(/<script\b[^>]*>/g)).toEqual(['<script type="module">']);
  });

  it("leaves Zod out of the single HTML file (spec §13)", () => {
    expect(result.html).not.toMatch(/\bzod\b|ZodError|safeParse|toJSONSchema/i);
  });

  it("generates the text types of every slide", () => {
    writeTextTypes(root);
    for (const dir of ["a-data", "b-close", "c-intro"]) {
      const types = join(root, ".slidebreeze/types/slides", dir, "text.d.yaml.ts");
      expect(existsSync(types)).toBe(true);
      expect(readFileSync(types, "utf8")).toContain("readonly title: RichText;");
    }
  });

  it("fails the build on a section that comes back (A, B, A)", async () => {
    const manifest = join(root, "presentation.json");
    const original = readFileSync(manifest, "utf8");
    try {
      const broken = JSON.parse(original);
      broken.slides[2].section = "Opening";
      broken.slides[1].section = "Middle";
      writeFileSync(manifest, JSON.stringify(broken));
      await expect(buildHtml(root)).rejects.toThrow(
        'presentation.json: `slides[2].section` repeats the section "Opening" of slides[0]',
      );
    } finally {
      writeFileSync(manifest, original);
    }
  });
});
