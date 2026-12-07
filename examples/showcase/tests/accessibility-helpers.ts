import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Page } from "@playwright/test";
import { CLI } from "./dev-server.ts";

/** The decks of the accessibility and performance tests (a11y-performance). */
export const A11Y_FIXTURES = fileURLToPath(new URL("./fixtures/", import.meta.url));

export interface BuiltDeck {
  /** The temporary copy that was built. */
  readonly root: string;
  /** The final HTML, opened from file:// like a shared file. */
  readonly url: string;
  readonly html: () => string;
  remove(): void;
}

/**
 * Builds a deck with `slidebreeze build` in a temporary copy, so the repository never gets an
 * `output/` folder. `write` may add files to the copy first (a generated deck).
 */
export function buildDeck(
  fixture: string | undefined,
  id: string,
  write?: (root: string) => void,
): BuiltDeck {
  const root = realpathSync(mkdtempSync(join(tmpdir(), `slidebreeze-${id}-`)));
  if (fixture !== undefined) {
    cpSync(join(A11Y_FIXTURES, fixture), root, {
      recursive: true,
      filter: (path) => !/[\\/](?:\.slidebreeze|output)(?:[\\/]|$)/.test(path),
    });
  }
  write?.(root);
  execFileSync(process.execPath, [CLI, "build", root], { stdio: "pipe" });
  const file = join(root, "output", `${id}.html`);
  return {
    root,
    url: pathToFileURL(file).href,
    html: () => readFileSync(file, "utf8"),
    remove: () => rmSync(root, { recursive: true, force: true }),
  };
}

/** Waits until nothing moves on the page. */
export const settle = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().length === 0);

/** The address of the presentation: `#/3/2`. */
export const hashOf = (page: Page): Promise<string> => page.evaluate(() => location.hash);

/** The visible slide, and every step element of it that can be seen, as the runtime left them. */
export const deckState = (page: Page) =>
  page.evaluate(() => {
    const slides = [
      ...document.querySelectorAll<HTMLElement>("[data-slidebreeze-canvas] > [data-slide-index]"),
    ];
    const shown = slides.filter((slide) => !slide.hidden).map((slide) => slide.dataset.slide);
    const steps = slides.flatMap((slide) =>
      [...slide.querySelectorAll<HTMLElement>("[data-step]")].map(
        (step) => `${slide.dataset.slide}:${step.style.visibility || "visible"}`,
      ),
    );
    return { hash: location.hash, shown, steps };
  });
