import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type Browser, expect, test } from "@playwright/test";
import {
  pageDifference,
  pdfPageImages,
  readPdf,
  squash,
} from "../../showcase/tests/pdf-helpers.ts";
import { CLI, hashOf, ROOT, SLIDES, settle } from "./deck.ts";

/**
 * `slidebreeze pdf` on the Radar example (odd/tasks/reference-quality-mvp.md, S5): one page per
 * slide in its final state, a page per step, and the speaker notes. Every page, drawn by poppler, is
 * compared with a screenshot of the same position of the final HTML.
 */

/** Share of pixels with no match within 2 px, as in the showcase's PDF milestone. */
const SAME_PAGE = 0.002;

let DECK = "";
function copyDeck(): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "slidebreeze-radar-pdf-")));
  cpSync(ROOT, root, {
    recursive: true,
    filter: (path) =>
      !/[\\/](?:\.slidebreeze|output|node_modules|tests|test-results|tsconfig\.json)(?:[\\/]|$)/.test(
        `/${path.slice(ROOT.length)}`,
      ),
  });
  return root;
}

/** Runs the public command and keeps its last line: the file, the pages, the size and the time. */
function pdf(...options: string[]): string {
  const output = execFileSync(process.execPath, [CLI, "pdf", DECK, ...options], {
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
  return output.trim().split("\n").at(-1) ?? "";
}
const pdfOf = (name: string): Buffer => readFileSync(join(DECK, "output/pdf", name));

/** Screenshots of the deck's own final HTML at 1920×1080, one per position. */
async function screenshots(browser: Browser, positions: [number, number][]): Promise<Buffer[]> {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const url = pathToFileURL(join(DECK, "output/radar.html")).href;
  const shots: Buffer[] = [];
  try {
    for (const position of positions) {
      await page.goto(url + hashOf(position));
      await page.reload();
      await expect(page.locator("[data-slide-index]")).toHaveCount(SLIDES.length);
      await settle(page);
      shots.push(await page.screenshot());
    }
  } finally {
    await page.close();
  }
  return shots;
}

async function expectSamePages(browser: Browser, pages: Buffer[], shots: Buffer[], label: string) {
  expect(pages).toHaveLength(shots.length);
  for (const [index, image] of pages.entries()) {
    const difference = await pageDifference(browser, image, shots[index] as Buffer);
    console.log(`${label} page ${index + 1}: ${(difference * 100).toFixed(3)} % of pixels differ`);
    expect(difference, `${label} page ${index + 1}`).toBeLessThanOrEqual(SAME_PAGE);
  }
}

test.describe.configure({ mode: "serial", timeout: 300_000 });

test.describe("slidebreeze pdf on Radar", () => {
  test.beforeAll(() => {
    DECK = copyDeck();
  });
  test.afterAll(() => {
    rmSync(DECK, { recursive: true, force: true });
  });

  test("prints 9 pages, each its slide in its final state, with its title and fonts", async ({
    browser,
  }) => {
    expect(pdf()).toMatch(/radar\.pdf \(9 pages, /);
    const file = pdfOf("radar.pdf");
    const document = readPdf(file);
    expect(document.pages.map(({ width, height }) => [width, height])).toEqual(
      SLIDES.map(() => [1440, 810]),
    );
    for (const [index, [id, title]] of SLIDES.entries()) {
      expect(squash(document.pages[index]?.text ?? ""), id).toContain(squash(title));
    }
    expect(document.fonts).toEqual(expect.arrayContaining(["Inter-Bold", "Inter-Regular"]));
    const images = pdfPageImages(file);
    const finals = SLIDES.map(([, , steps], index): [number, number] => [index + 1, steps]);
    const shots = await screenshots(browser, finals);
    await expectSamePages(browser, images, shots, "radar.pdf");
    // Controls: the comparison notices a page in the wrong step. The limits page without its four
    // limits differs a lot; the focus page without its veil and frame still fails the threshold.
    const [limits, overview] = await screenshots(browser, [
      [8, 0],
      [4, 0],
    ]);
    const control = await pageDifference(browser, images[7] as Buffer, limits as Buffer);
    console.log(`control: limits page against limits@0: ${(control * 100).toFixed(3)} %`);
    expect(control).toBeGreaterThan(SAME_PAGE * 10);
    const focus = await pageDifference(browser, images[3] as Buffer, overview as Buffer);
    console.log(`control: focus page against focus@0: ${(focus * 100).toFixed(3)} %`);
    expect(focus).toBeGreaterThan(SAME_PAGE);
  });

  test("prints one page per step with --steps", async ({ browser }) => {
    const total = SLIDES.reduce((sum, [, , steps]) => sum + steps + 1, 0);
    expect(pdf("--steps")).toMatch(new RegExp(`radar-steps\\.pdf \\(${total} pages, `));
    const positions = SLIDES.flatMap(([, , steps], index) =>
      Array.from({ length: steps + 1 }, (_, step): [number, number] => [index + 1, step]),
    );
    await expectSamePages(
      browser,
      pdfPageImages(pdfOf("radar-steps.pdf")),
      await screenshots(browser, positions),
      "steps",
    );
  });

  test("prints the speaker notes of every slide with --notes", () => {
    expect(pdf("--notes")).toMatch(/radar-notes\.pdf \(9 pages, /);
    const document = readPdf(pdfOf("radar-notes.pdf"));
    expect(document.pages).toHaveLength(SLIDES.length);
    const manifest = JSON.parse(readFileSync(join(ROOT, "presentation.json"), "utf8")) as {
      slides: { dir: string }[];
    };
    for (const [index, slide] of manifest.slides.entries()) {
      const yaml = readFileSync(join(ROOT, slide.dir, "text.yaml"), "utf8");
      const first = /notes: \|\n\s+(.+)/.exec(yaml)?.[1] ?? "";
      expect(first.length, slide.dir).toBeGreaterThan(20);
      expect(squash(document.pages[index]?.text ?? ""), slide.dir).toContain(squash(first));
    }
  });
});
