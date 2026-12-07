import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Browser, expect, test } from "@playwright/test";
import { pageDifference, pdfPageImages, readPdf, squash } from "./pdf-helpers.ts";

/**
 * The milestone of phase 3 (spec §20, §23, odd/tasks/pdf-export.md S9): `pnpm showcase:pdf` prints
 * the demo without errors, and every page, drawn as an image, is the screenshot `check` takes of
 * that slide (or step) in its final state. Text, fonts and links as in S2.
 */

const SHOWCASE = fileURLToPath(new URL("..", import.meta.url));
const REPOSITORY = fileURLToPath(new URL("../../..", import.meta.url));
const CLI = fileURLToPath(new URL("../../../packages/slidebreeze/src/cli/bin.ts", import.meta.url));
const LINK_FIXTURE = fileURLToPath(new URL("./fixtures/pdf", import.meta.url));

/**
 * A copy of a deck in a new temporary folder: the PDF build rewrites `output/<id>.html`, which other
 * tests read while they run, so the decks of the repository are left alone.
 */
const temporary: string[] = [];
function copy(source: string): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "slidebreeze-pdf-spec-")));
  temporary.push(root);
  cpSync(source, root, {
    recursive: true,
    filter: (path) =>
      !/[\\/](?:\.slidebreeze|output|node_modules|tests|test-results|tsconfig\.json)(?:[\\/]|$)/.test(
        `/${path.slice(source.length)}`,
      ),
  });
  return root;
}
let DECK = "";

/** Slide ids, their titles and how many steps each one has. */
const SLIDES = [
  ["intro", "Slides that breathe.", 0],
  ["problem", "Great talks, tired slides.", 3],
  ["data", "Every move runs on one clock.", 2],
  ["demo", "From a folder to one file.", 3],
  ["closing", "Make your next talk breathe.", 0],
] as const;
/**
 * Share of pixels of a page with no match within 2 px in the screenshot of `check` (or the other way
 * round), without the progress bar the print leaves out: text drawn by poppler instead of Chromium
 * matches, a missing or moved element does not (see the control in the first test).
 */
const SAME_PAGE = 0.002;

/** Runs a command and keeps its last line, which tells the size, the pages and the time. */
function run(command: string, args: readonly string[], cwd: string): string {
  const output = execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
  const line = output.trim().split("\n").at(-1) ?? "";
  console.log(`${[command, ...args].join(" ")} → ${line}`);
  return line;
}

const pdfOf = (name: string): Buffer => readFileSync(join(DECK, "output/pdf", name));
const capture = (slide: string, step: number): Buffer =>
  readFileSync(join(DECK, ".slidebreeze/check", `${slide}@${step}.png`));

async function expectSamePages(
  browser: Browser,
  pages: Buffer[],
  captures: Buffer[],
  label: string,
) {
  expect(pages).toHaveLength(captures.length);
  for (const [index, page] of pages.entries()) {
    const difference = await pageDifference(browser, page, captures[index] as Buffer);
    console.log(`${label} page ${index + 1}: ${(difference * 100).toFixed(3)} % of pixels differ`);
    expect(difference, `${label} page ${index + 1}`).toBeLessThanOrEqual(SAME_PAGE);
  }
}

test.describe.configure({ mode: "serial", timeout: 300_000 });

test.describe("pnpm showcase:pdf (S9)", () => {
  test.beforeAll(() => {
    DECK = copy(SHOWCASE);
    // The screenshots to compare with: every slide in every step, and no problem in the deck.
    execFileSync(process.execPath, [CLI, "check", DECK], { stdio: "inherit" });
  });

  test.afterAll(() => {
    for (const root of temporary.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  test("prints 5 pages, each its slide's check screenshot in its final state, with text and fonts", async ({
    browser,
  }) => {
    expect(run("pnpm", ["showcase:pdf", DECK], REPOSITORY)).toMatch(/showcase\.pdf \(5 pages, /);
    const pdf = pdfOf("showcase.pdf");
    const document = readPdf(pdf);
    expect(document.pages.map(({ width, height }) => [width, height])).toEqual(
      SLIDES.map(() => [1440, 810]),
    );
    for (const [index, [id, title]] of SLIDES.entries()) {
      expect(squash(document.pages[index]?.text ?? ""), id).toContain(squash(title));
    }
    expect(document.fonts).toEqual(
      expect.arrayContaining(["Fraunces-SemiBold", "Inter-Regular", "Inter-SemiBold"]),
    );
    const images = pdfPageImages(pdf);
    await expectSamePages(
      browser,
      images,
      SLIDES.map(([id, , steps]) => capture(id, steps)),
      "showcase.pdf",
    );
    // Control: the final page of `problem` is not its step 0, which lacks the three pains.
    const control = await pageDifference(browser, images[1] as Buffer, capture("problem", 0));
    console.log(`control: problem page against problem@0: ${(control * 100).toFixed(3)} %`);
    expect(control).toBeGreaterThan(SAME_PAGE * 10);
  });

  test("prints 13 pages with --steps, each the check screenshot of its step", async ({
    browser,
  }) => {
    expect(run(process.execPath, [CLI, "pdf", DECK, "--steps"], REPOSITORY)).toMatch(
      /showcase-steps\.pdf \(13 pages, /,
    );
    const captures = SLIDES.flatMap(([id, , steps]) =>
      Array.from({ length: steps + 1 }, (_, step) => capture(id, step)),
    );
    await expectSamePages(browser, pdfPageImages(pdfOf("showcase-steps.pdf")), captures, "steps");
  });

  test("prints 5 A4 portrait pages with --notes, each with its notes", () => {
    expect(run(process.execPath, [CLI, "pdf", DECK, "--notes"], REPOSITORY)).toMatch(
      /showcase-notes\.pdf \(5 pages, /,
    );
    const document = readPdf(pdfOf("showcase-notes.pdf"));
    expect(document.pages).toHaveLength(5);
    for (const page of document.pages) {
      expect(page.width).toBeCloseTo(594.96, 1);
      expect(page.height).toBeCloseTo(841.92, 1);
    }
    for (const [index, slide] of SLIDES.entries()) {
      const notes = readFileSync(
        join(SHOWCASE, `slides/0${index + 1}-${slide[0]}/text.yaml`),
        "utf8",
      );
      const first = /notes: \|\n\s+(.+)/.exec(notes)?.[1] ?? "";
      expect(squash(document.pages[index]?.text ?? "")).toContain(squash(first));
    }
  });

  test("prints screenshots with --raster: no text, each page its check screenshot", async ({
    browser,
  }) => {
    expect(run(process.execPath, [CLI, "pdf", DECK, "--raster"], REPOSITORY)).toMatch(
      /showcase\.pdf \(5 pages, /,
    );
    const pdf = pdfOf("showcase.pdf");
    const document = readPdf(pdf);
    expect(document.pages.map((page) => page.text)).toEqual(SLIDES.map(() => ""));
    expect(document.pages.map((page) => page.images)).toEqual(
      SLIDES.map(() => [{ width: 3840, height: 2160 }]),
    );
    await expectSamePages(
      browser,
      pdfPageImages(pdf),
      SLIDES.map(([id, , steps]) => capture(id, steps)),
      "raster",
    );
  });

  test("keeps a link with its address (S2)", () => {
    const fixture = copy(LINK_FIXTURE);
    run(process.execPath, [CLI, "pdf", fixture], REPOSITORY);
    const document = readPdf(readFileSync(join(fixture, "output/pdf/pdf.pdf")));
    expect(document.pages[0]?.links).toEqual(["https://slidebreeze.com/docs"]);
  });
});
