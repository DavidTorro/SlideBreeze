import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import type { Browser, ConsoleMessage, Page } from "playwright-core";
import { startDevServer } from "../build/dev-server.ts";
import { loadPresentation, playbackSlides } from "../build/project.ts";
import type { Issue } from "../cli/report.ts";
import type { Presentation } from "../schema/presentation.ts";
import {
  goToPosition,
  hasTitle,
  hideText,
  type PageDeck,
  readDeck,
  readSlides,
  readTexts,
  sampleBackgrounds,
} from "./page.ts";
import {
  cssIssues,
  imageIssues,
  presentationIssue,
  type ResourceContext,
  slideErrorIssue,
} from "./resources.ts";
import { contrastIssue, overflowIssue, slideTitleIssue, type TextPlace } from "./rules.ts";
import { fileInStack, projectFile, slideFile, slideOfFile } from "./sources.ts";
import { createKeyFinder } from "./yaml-keys.ts";

/** The canvas of every slide (spec §9): `check` looks at it at its real size. */
export const CANVAS = { width: 1920, height: 1080 } as const;

/** One place of the presentation: a slide with some of its steps revealed (spec §10.2). */
export interface Position {
  /** The slide id from `presentation.json`. */
  readonly slide: string;
  /** Position of the slide in the presentation, from 0. */
  readonly index: number;
  /** How many steps are revealed: 0 (none) to the number of steps of the slide. */
  readonly step: number;
}

export interface CheckOptions {
  /** Only checks the slide with this id (spec §16, point 8). */
  readonly slide?: string;
  /** Starts the browser; `launchChromium` unless a test passes its own. */
  readonly launch?: () => Promise<Browser>;
}

export interface CheckResult {
  /** Every position that was checked, in the order they were visited. */
  readonly positions: readonly Position[];
  /** Requests to anything but the local server, which were blocked and never left (spec §19). */
  readonly blocked: readonly string[];
  /** The problems found, in the order they were found. */
  readonly issues: readonly Issue[];
  /** One screenshot per position, relative to the root: `.slidebreeze/check/intro@0.png`. */
  readonly screenshots: readonly string[];
}

/** Where the screenshots go, relative to the presentation root (spec §7.1). */
export const SCREENSHOTS_DIR = ".slidebreeze/check";

/** The screenshot of a position: `.slidebreeze/check/<slide>@<step>.png`. */
export const screenshotPath = ({ slide, step }: Pick<Position, "slide" | "step">): string =>
  `${SCREENSHOTS_DIR}/${slide}@${step}.png`;

/** Deletes the screenshots of the slides about to be checked, so none is ever left over. */
function clearScreenshots(root: string, slides: readonly string[]): void {
  const dir = resolve(root, SCREENSHOTS_DIR);
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const slide = /^(.*)@\d+\.png$/.exec(name)?.[1];
    if (slide !== undefined && slides.includes(slide)) rmSync(resolve(dir, name));
  }
}

/** Screenshots as Playwright takes them for its own comparisons: nothing moves, no caret. */
const SHOT = { animations: "disabled", caret: "hide" } as const;

/** The address of a position (spec §10.2): `#/3/2`, or `#/3` for step 0. */
export const positionHash = ({ index, step }: Pick<Position, "index" | "step">): string =>
  step === 0 ? `#/${index + 1}` : `#/${index + 1}/${step}`;

/** Every position of the slides of a deck, slide by slide and step by step. */
export function deckPositions(deck: PageDeck, only?: string): Position[] {
  return deck.slides.flatMap((slide, index) =>
    only !== undefined && slide.id !== only
      ? []
      : Array.from({ length: slide.steps + 1 }, (_, step) => ({ slide: slide.id, index, step })),
  );
}

/**
 * Checks a presentation (spec §14.2): starts the `dev` server inside this process, which writes
 * nothing to `output/`, opens it in headless Chromium at 1920×1080 and visits every slide in every
 * step, from 0 to the last, each in its final state. Nothing but the local server can be reached.
 *
 * @param root Absolute path of the presentation root.
 */
export async function runCheck(root: string, options: CheckOptions = {}): Promise<CheckResult> {
  const presentation = loadPresentation(root);
  if (options.slide !== undefined && !presentation.slides.some((s) => s.id === options.slide)) {
    throw new Error(`There is no slide \`${options.slide}\` in presentation.json.`);
  }
  const server = await startDevServer(root, { port: 0, quiet: true });
  let browser: Browser | undefined;
  try {
    const url = server.resolvedUrls?.local[0];
    if (!url) throw new Error("The dev server of check did not start.");
    // Loaded only here: dev and build never load Playwright (spec §14.2).
    const launch = options.launch ?? (await import("./chromium.ts")).launchChromium;
    browser = await launch();
    const context = await browser.newContext({
      viewport: CANVAS,
      deviceScaleFactor: 1,
    });
    const origin = new URL(url).origin;
    const blocked: string[] = [];
    await context.route("**/*", async (route) => {
      const target = route.request().url();
      if (new URL(target).origin === origin) return route.continue();
      if (!blocked.includes(target)) blocked.push(target);
      return route.abort("blockedbyclient");
    });
    const page = await context.newPage();
    const failed = new Set<string>();
    page.on("response", (response) => {
      if (response.request().resourceType() === "image" && response.status() >= 400) {
        failed.add(response.url());
      }
    });
    page.on("requestfailed", (request) => {
      const target = request.url();
      if (request.resourceType() === "image" && !blocked.includes(target)) failed.add(target);
    });
    const issues = createIssues();
    let current: Position | undefined;
    /** Where a problem of the page belongs: its own file, else the slide on screen. */
    const place = (file: string | undefined): Pick<Issue, "file" | "slide" | "step"> => {
      const slide = file === undefined ? current?.slide : slideOfFile(presentation, file);
      const step = current !== undefined && slide === current.slide ? current.step : undefined;
      return {
        file: file ?? (slide === undefined ? "presentation.json" : slideFile(presentation, slide)),
        ...(slide === undefined ? {} : { slide }),
        ...(step === undefined ? {} : { step }),
      };
    };
    page.on("console", (message) => {
      // The slide file that logged it: from the console, else from a stack trace in the text.
      const file =
        projectFile(message.location().url, origin, root) ??
        fileInStack(message.text(), origin, root);
      const issue = consoleIssue(message, place(file));
      if (issue) issues.add(issue);
    });
    page.on("pageerror", (error) => {
      issues.add({
        severity: "error",
        rule: "uncaught-error",
        ...place(fileInStack(error.stack ?? "", origin, root)),
        message: `Uncaught ${error.name}: ${error.message}`,
        hint: "Fix the code that throws it; the stack trace is in the browser console of dev.",
      });
    });

    // The page opens on the first slide to check, so what it logs while loading belongs there.
    // Playback order includes generated section covers (spec §7), so indexes follow it.
    const playback = playbackSlides(presentation);
    const first = Math.max(
      playback.findIndex((s) => s.id === options.slide),
      0,
    );
    current = { slide: playback[first]?.id ?? "", index: first, step: 0 };
    const deck = await openDeck(page, url, first);
    // The audience theme toggle is player chrome, not slide content: keep it out of screenshots.
    await page.addStyleTag({
      content: "[data-slidebreeze-theme-toggle]{display:none!important}",
    });
    clearScreenshots(root, checkedSlides(presentation, options.slide));
    if (deck.error !== null) {
      // The error screen of dev: nothing else can be checked until it is fixed.
      return {
        positions: [],
        blocked,
        issues: [presentationIssue(deck.error, root)],
        screenshots: [],
      };
    }
    const positions = deckPositions(deck, options.slide);
    mkdirSync(resolve(root, SCREENSHOTS_DIR), { recursive: true });
    const screenshots: string[] = [];
    const findKey = createKeyFinder(root);
    for (const position of positions) {
      current = position;
      const shown = await page.evaluate(goToPosition, {
        hash: positionHash(position),
        index: position.index,
      });
      if (!shown) throw new Error(`check could not show slide \`${position.slide}\`.`);
      const place: TextPlace = {
        design: slideFile(presentation, position.slide),
        slide: position.slide,
        step: position.step,
        findKey,
      };
      // A title is looked for once the slide is complete, at its last step (spec §18).
      const last = position.step === deck.slides[position.index]?.steps;
      if (last && !(await page.evaluate(hasTitle, position.index))) {
        issues.add(slideTitleIssue(place));
      }
      const texts = await page.evaluate(readTexts, position.index);
      for (const text of texts) {
        const overflow = overflowIssue(text, place);
        if (overflow) issues.add(overflow);
      }
      const screenshot = screenshotPath(position);
      await page.screenshot({ path: resolve(root, screenshot), ...SHOT });
      screenshots.push(screenshot);
      // The background is measured in a second screenshot, without the text (spec §14.2).
      await page.evaluate(hideText, true);
      const background = await page.screenshot(SHOT);
      await page.evaluate(hideText, false);
      const samples = await page.evaluate(sampleBackgrounds, {
        png: background.toString("base64"),
        texts: texts.map((text) => text.lines),
      });
      texts.forEach((text, i) => {
        const contrast = contrastIssue(text, samples[i] ?? [], place);
        if (contrast) issues.add(contrast);
      });
    }
    current = undefined;
    const slideIndexes = [...new Set(positions.map((position) => position.index))];
    const resources: ResourceContext = {
      root,
      presentation,
      findKey,
      failed,
      blocked: new Set(blocked),
    };
    const explained = new Set<string>();
    const slideErrors: string[] = [];
    for (const shown of await page.evaluate(readSlides, slideIndexes)) {
      const id = deck.slides[shown.index]?.id ?? "";
      const design = slideFile(presentation, id);
      if (shown.error !== null) {
        slideErrors.push(shown.error);
        issues.add(slideErrorIssue(shown.error, id, root, design));
      }
      for (const issue of imageIssues(shown, id, design, resources)) issues.add(issue);
      for (const image of shown.images) explained.add(image.src);
    }
    for (const issue of cssIssues(resources, explained)) {
      if (options.slide === undefined || issue.slide === options.slide) issues.add(issue);
    }
    // A slide that fails to render also logs its error: report it once, as the slide's error.
    const list = issues.list.filter(
      (issue) =>
        !(
          issue.rule === "console-error" &&
          slideErrors.some((error) => issue.message.includes(error.split("\n")[0] ?? error))
        ) &&
        (options.slide === undefined || issue.slide === undefined || issue.slide === options.slide),
    );
    return { positions, blocked, issues: list, screenshots };
  } finally {
    await browser?.close();
    await server.close();
  }
}

/** Opens the presentation at the first slide to check, in its final state (spec §10.2). */
async function openDeck(page: Page, url: string, first: number): Promise<PageDeck> {
  // A cold Vite optimizer can reload after the first mounted/font-ready document. Wait for
  // startup requests to settle before retaining a position or beginning screenshot measurements.
  await page.goto(new URL(positionHash({ index: first, step: 0 }), url).href, {
    waitUntil: "networkidle",
  });
  // Dependency discovery may reload a cold installed preview while fonts are loading.
  // Playwright's bounded wait follows document changes instead of retaining a dead context.
  const ready = await page.waitForFunction(readDeck);
  try {
    return await ready.jsonValue();
  } finally {
    await ready.dispose();
  }
}

/** The ids of the slides a run checks. */
const checkedSlides = (presentation: Presentation, only?: string): string[] =>
  playbackSlides(presentation)
    .map((slide) => slide.id)
    .filter((id) => only === undefined || id === only);

/** The problems of a run, each reported once even if the page repeats it at every position. */
function createIssues(): { add(issue: Issue): void; readonly list: Issue[] } {
  const list: Issue[] = [];
  const seen = new Set<string>();
  return {
    list,
    add(issue) {
      const key = JSON.stringify([issue.rule, issue.file, issue.key, issue.slide, issue.message]);
      if (seen.has(key)) return;
      seen.add(key);
      list.push(issue);
    },
  };
}

/**
 * A message the page wrote in its console: `console.error` is an error and `console.warn` a
 * warning (spec §14.2); the rest is left alone.
 */
function consoleIssue(
  message: ConsoleMessage,
  where: Pick<Issue, "file" | "slide" | "step">,
): Issue | undefined {
  const type = message.type();
  if (type !== "error" && type !== "warning") return undefined;
  // The first line: a stack trace in the text is for the browser console, not for the report.
  const text = message.text().split("\n")[0] ?? "";
  // Requests that fail are reported by their own rules, with the file and key they come from.
  if (/^Failed to load resource\b/.test(text)) return undefined;
  return {
    severity: type === "error" ? "error" : "warning",
    rule: type === "error" ? "console-error" : "console-warning",
    ...where,
    message: `console.${type === "error" ? "error" : "warn"}: ${text}`,
    hint:
      type === "error"
        ? "Something in the slide failed while it played; fix the code that logs it."
        : "Read the warning: it usually names what to change.",
  };
}
