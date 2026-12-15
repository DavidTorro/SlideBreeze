import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser, BrowserContext, Page } from "playwright-core";
import { type BuildLog, buildHtml } from "../build/build-html.ts";
import { formatBuildError } from "../build/errors.ts";
import { loadPresentation, playbackSlides, slideDir } from "../build/project.ts";
import { parseTextYaml } from "../build/yaml-module.ts";
import { readDeck } from "../check/page.ts";
import { CANVAS } from "../check/run.ts";
import { slideFile } from "../check/sources.ts";
import { CliError } from "../cli/errors.ts";
import { PRINT_BRIDGE } from "../runtime/print.ts";
import type { Presentation } from "../schema/presentation.ts";
import { notesOf, type PdfKind, pdfFileName } from "./options.ts";
import { enterPrint, layoutNotes, NOTES_CSS, shownErrors, showRaster } from "./page.ts";
import { countPdfPages } from "./pages.ts";

/** Where the PDF files go, relative to the presentation root (spec §7.1, §15). */
export const PDF_DIR = "output/pdf";

export interface PdfOptions {
  /** Each slide in its final state, one page per step, or speaker notes on A4 (S7). */
  readonly kind: PdfKind;
  /** Only these slides, counted from 1 (`--slides`); every slide when missing. */
  readonly slides?: readonly number[];
  /** Each page as a screenshot at twice the canvas size instead of vector (`--raster`). */
  readonly raster?: boolean;
  /** Where the build tells what it does and warns. */
  readonly log?: BuildLog;
  /** Starts the browser; `launchChromium` unless a test passes its own. */
  readonly launch?: () => Promise<Browser>;
  /** Told once the final HTML is written, before it is printed. */
  readonly onBuilt?: (html: { readonly file: string; readonly bytes: number }) => void;
}

export interface PdfResult {
  /** Absolute path of the written PDF. */
  readonly file: string;
  readonly pages: number;
  readonly bytes: number;
  /** The slides it has, counted from 1. */
  readonly slides: readonly number[];
}

/**
 * Exports a presentation to PDF (spec §15): builds the final HTML as `build` does, opens that file
 * in headless Chromium with every other request blocked, lays out the print pages of the runtime and
 * prints them. Nothing is written to `output/pdf/` unless the whole print succeeds.
 *
 * @param root Absolute path of the presentation root.
 */
export async function runPdf(root: string, options: PdfOptions): Promise<PdfResult> {
  const presentation = loadPresentation(root);
  const slides = options.slides ?? playbackSlides(presentation).map((_, index) => index + 1);
  const built = await buildHtml(root, options.log ? { log: options.log } : {}).catch(
    (error: unknown) => {
      throw new CliError(formatBuildError(error, root));
    },
  );
  options.onBuilt?.({ file: built.file, bytes: Buffer.byteLength(built.html) });
  const notes =
    options.kind === "notes" ? slides.map((slide) => readNotes(root, presentation, slide)) : [];

  // Loaded only here: dev and build never load Playwright (spec §14.2).
  const launch =
    options.launch ??
    (async () => (await import("../check/chromium.ts")).launchChromium({ command: "pdf" }));
  const browser = await launch();
  try {
    const context = await browser.newContext({
      viewport: CANVAS,
      deviceScaleFactor: options.raster ? 2 : 1,
    });
    const url = pathToFileURL(built.file).href;
    const problems = watchPage(context, url);
    await context.route("**/*", (route) =>
      route.request().url().split("#")[0] === url
        ? route.continue()
        : route.abort("blockedbyclient"),
    );
    const page = await context.newPage();
    problems.follow(page);
    // A module may throw before mounting the deck. Do not wait forever for a DOM that cannot exist.
    await Promise.race([
      page.goto(url).then(() => page.evaluate(readDeck)),
      problems.fatal.then((message) => {
        throw printingError([message]);
      }),
    ]);
    const count = await page.evaluate(enterPrint, {
      name: PRINT_BRIDGE,
      options: { slides: [...slides], steps: options.kind === "steps" },
    });
    if (options.raster) await rasterize(page, count);
    if (options.kind === "notes") await page.evaluate(layoutNotes, { notes, css: NOTES_CSS });
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    const failures = problems.messages(presentation, await page.evaluate(shownErrors));
    if (failures.length > 0) {
      throw printingError(failures);
    }
    const file = resolve(root, PDF_DIR, pdfFileName(presentation.id, options.kind));
    writeWhole(file, pdf);
    return {
      file,
      pages: countPdfPages(pdf),
      bytes: pdf.length,
      slides,
    };
  } finally {
    await browser.close();
  }
}

/** The notes of a slide (counted from 1), from its `text.yaml`, which the build has already read. */
function readNotes(root: string, presentation: Presentation, slide: number) {
  const entry = playbackSlides(presentation)[slide - 1];
  if (!entry || entry.cover !== undefined) return [];
  const file = `${slideDir(entry.dir)}/text.yaml`;
  return notesOf(parseTextYaml(readFileSync(resolve(root, file), "utf8"), file));
}

/** Replaces every printed page with its screenshot at twice the canvas size (S6). */
async function rasterize(page: Page, count: number): Promise<void> {
  const pages = page.locator("[data-slidebreeze-page]");
  await page.emulateMedia({ media: "print" });
  const shots: Buffer[] = [];
  for (let index = 0; index < count; index++) {
    shots.push(await pages.nth(index).screenshot({ animations: "disabled", caret: "hide" }));
  }
  await page.emulateMedia({ media: null });
  for (const [index, shot] of shots.entries()) {
    await page.evaluate(showRaster, {
      index,
      image: `data:image/png;base64,${shot.toString("base64")}`,
    });
  }
}

/**
 * What goes wrong in the page while it prints (S1, S8): uncaught exceptions, `console.error`,
 * anything that does not load, and any request but the HTML file itself (the build guarantees none).
 */
function watchPage(context: BrowserContext, url: string) {
  let reportFatal!: (message: string) => void;
  // Resolve rather than reject: errors can arrive during navigation, before readiness is awaited.
  const fatal = new Promise<string>((resolve) => {
    reportFatal = resolve;
  });
  const requests: string[] = [];
  const errors: string[] = [];
  const local = (target: string): boolean =>
    target.split("#")[0] === url || /^(?:data|blob):/i.test(target);
  context.on("request", (request) => {
    if (!local(request.url())) requests.push(request.url());
  });
  return {
    fatal,
    follow(page: Page): void {
      page.on("pageerror", (error) => {
        const message = `Uncaught ${error.name}: ${error.message}`;
        errors.push(message);
        reportFatal(message);
      });
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const text = message.text().split("\n")[0] ?? "";
        // Requests that fail are reported on their own, with their address.
        if (!/^Failed to load resource\b/.test(text)) errors.push(`console.error: ${text}`);
      });
      page.on("requestfailed", (request) => {
        if (local(request.url())) errors.push(`Could not load ${request.url().slice(0, 120)}`);
      });
    },
    messages(
      presentation: Presentation,
      shown: readonly { slide: string | null; message: string }[],
    ) {
      const lines = shown.map(({ slide, message }) =>
        slide === null
          ? `presentation.json: ${message.trim()}`
          : `${slideFile(presentation, slide)}: ${message.trim()}`,
      );
      // A slide that fails to render also logs its error: report it once, with its file.
      const firstLines = shown.map(({ message }) => message.trim().split("\n")[0] ?? "");
      for (const error of errors) {
        if (!firstLines.some((line) => line !== "" && error.includes(line))) lines.push(error);
      }
      for (const request of new Set(requests)) {
        lines.push(
          `The page asked for ${request}, which pdf blocked: the final HTML must make no requests (spec §13).`,
        );
      }
      return [...new Set(lines)];
    },
  };
}

function printingError(failures: readonly string[]): CliError {
  return new CliError(
    `The presentation failed while it was printed, so no PDF was written:\n${failures
      .map((line) => `  ${line}`)
      .join("\n")}\n` +
      "Hint: run `slidebreeze check` to see the problem on its slide, fix it and run `slidebreeze pdf` again.",
  );
}

/** Writes the PDF next to its final place and moves it there, so no half-written file is left. */
function writeWhole(file: string, pdf: Buffer): void {
  mkdirSync(resolve(file, ".."), { recursive: true });
  const partial = `${file}.${process.pid}.partial`;
  writeFileSync(partial, pdf);
  renameSync(partial, file);
}
