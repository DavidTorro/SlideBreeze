import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { pdfPageImages, readPdf, squash } from "../../showcase/tests/pdf-helpers.ts";
import { CLI, DECK } from "./build-html.ts";
import { pixelStats, SLIDES } from "./lab.ts";

/**
 * `slidebreeze pdf` on the Adapter Lab: one page per slide (and per step with --steps), with real
 * text and, where the slide has a 3D scene, its still drawn on the page instead of a blank canvas.
 */

/** Where the scene sits on its slides, in CSS px of the 1920×1080 page. */
const SCENE = { x: 948, y: 150, width: 860, height: 700 };

const pdf = (args: readonly string[], file: string): Buffer => {
  const { FORCE_COLOR: _color, ...env } = process.env;
  execFileSync(process.execPath, [CLI, "pdf", DECK, ...args], {
    encoding: "utf8",
    env: { ...env, NO_COLOR: "1" },
  });
  return readFileSync(join(DECK, "output/pdf", file));
};

const pngUrl = (png: Buffer): string => `data:image/png;base64,${png.toString("base64")}`;

test("the PDF has one page per slide, real text and the scene's still", async ({ page }) => {
  test.setTimeout(120_000);
  const file = pdf([], "adapter-lab.pdf");
  const document = readPdf(file);
  expect(document.pages).toHaveLength(SLIDES.length);
  for (const pdfPage of document.pages) expect(pdfPage).toMatchObject({ width: 1440, height: 810 });
  const text = document.pages.map((pdfPage) => squash(pdfPage.text));
  expect(text[0]).toContain(squash("a small new habit."));
  expect(text[1]).toContain(squash("16,777,216"));
  expect(text[4]).toContain(squash("65,536"));
  expect(text[5]).toContain(squash("self.B = nn.Parameter(torch.zeros(d, r))"));
  expect(text[7]).toContain(squash("Then measure."));

  const images = pdfPageImages(file);
  expect(images).toHaveLength(SLIDES.length);
  for (const index of [0, 2]) {
    const stats = await pixelStats(page, pngUrl(images[index] as Buffer), SCENE);
    // The still: layers and the cobalt adapter, never an empty box.
    expect(stats.drawn, `page ${index + 1}`).toBeGreaterThan(60_000);
    expect(stats.cobalt, `page ${index + 1}`).toBeGreaterThan(3_000);
  }
});

test("the steps PDF shows slide 3's adapter only from its step", async ({ page }) => {
  test.setTimeout(120_000);
  const file = pdf(["--steps", "--slides", "3"], "adapter-lab-steps.pdf");
  expect(readPdf(file).pages).toHaveLength(3);
  const [step0, step1] = pdfPageImages(file);
  const before = await pixelStats(page, pngUrl(step0 as Buffer), SCENE);
  const after = await pixelStats(page, pngUrl(step1 as Buffer), SCENE);
  expect(before.drawn).toBeGreaterThan(50_000);
  expect(before.cobalt).toBeLessThan(200);
  expect(after.cobalt).toBeGreaterThan(3_000);
});
