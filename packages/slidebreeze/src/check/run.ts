import type { Browser, Page } from "playwright-core";
import { startDevServer } from "../build/dev-server.ts";
import { loadPresentation } from "../build/project.ts";
import { launchChromium } from "./chromium.ts";
import { goToPosition, type PageDeck, readDeck } from "./page.ts";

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
}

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
  const server = await startDevServer(root, { port: 0, logLevel: "silent" });
  let browser: Browser | undefined;
  try {
    const url = server.resolvedUrls?.local[0];
    if (!url) throw new Error("The dev server of check did not start.");
    browser = await (options.launch ?? launchChromium)();
    const context = await browser.newContext({
      viewport: CANVAS,
      deviceScaleFactor: 1,
    });
    const origin = new URL(url).origin;
    const blocked: string[] = [];
    await context.route("**/*", async (route) => {
      const target = route.request().url();
      if (new URL(target).origin === origin) return route.continue();
      blocked.push(target);
      return route.abort("blockedbyclient");
    });
    const page = await context.newPage();
    const deck = await openDeck(
      page,
      url,
      presentation.slides.findIndex((s) => s.id === options.slide),
    );
    const positions = deckPositions(deck, options.slide);
    for (const position of positions) {
      const shown = await page.evaluate(goToPosition, {
        hash: positionHash(position),
        index: position.index,
      });
      if (!shown) throw new Error(`check could not show slide \`${position.slide}\`.`);
    }
    return { positions, blocked };
  } finally {
    await browser?.close();
    await server.close();
  }
}

/** Opens the presentation at the first slide to check, in its final state (spec §10.2). */
async function openDeck(page: Page, url: string, first: number): Promise<PageDeck> {
  await page.goto(new URL(positionHash({ index: Math.max(first, 0), step: 0 }), url).href);
  return page.evaluate(readDeck);
}
