import { fileURLToPath, pathToFileURL } from "node:url";
import { type BrowserContext, expect, type Page } from "@playwright/test";

/** The example folder and the framework's `slidebreeze` command (its `bin`). */
export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const CLI = fileURLToPath(
  new URL("../../../packages/slidebreeze/src/cli/bin.ts", import.meta.url),
);
export const HTML_URL = pathToFileURL(
  fileURLToPath(new URL("../output/radar.html", import.meta.url)),
).href;

/** Slide ids in order, their visible title and how many steps each one has. */
export const SLIDES = [
  ["cover", "One signal. Not more noise.", 0],
  ["noise", "Too much input, not enough reading time.", 2],
  ["workflow", "The whole loop fits on one page.", 2],
  ["focus", "Zoom in: where the context is built.", 1],
  ["zoom", "Zoom in: where the context is built.", 1],
  ["local", "The model runs on your machine.", 2],
  ["prompt", "A narrow prompt, a short answer.", 2],
  ["limits", "Local is not automatically right.", 4],
  ["demo", "Now, the live demo.", 1],
] as const;

/** Every position of the deck in the order → visits them: [slide from 1, revealed steps]. */
export const POSITIONS = SLIDES.flatMap(([, , steps], index) =>
  Array.from({ length: steps + 1 }, (_, step) => [index + 1, step] as const),
);
export const hashOf = ([slide, step]: readonly [number, number]): string =>
  step === 0 ? `#/${slide}` : `#/${slide}/${step}`;

/** The visible slide (from 1) and how many of its distinct steps can be seen. */
export const position = (page: Page) =>
  page.evaluate(() => {
    const slides = [
      ...document.querySelectorAll<HTMLElement>("[data-slidebreeze-canvas] > [data-slide-index]"),
    ];
    const visible = slides.filter((slide) => !slide.hidden);
    if (visible.length !== 1) return [0, 0] as const;
    const current = visible[0] as HTMLElement;
    const steps = new Set(
      [...current.querySelectorAll<HTMLElement>("[data-step]")]
        .filter((element) => getComputedStyle(element).visibility !== "hidden")
        .map((element) => element.dataset.step),
    );
    return [slides.indexOf(current) + 1, steps.size] as const;
  });

/** Waits until fonts, images and every animation are done, so the page is still. */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
  });
  await page.waitForFunction(() => document.getAnimations().length === 0);
}

/** Opens the deck at a position: it appears in its final state, without animating. */
export async function openAt(page: Page, hash = ""): Promise<void> {
  await page.goto(HTML_URL + hash);
  await expect(page.locator("[data-slide-index]")).toHaveCount(SLIDES.length);
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
  await settle(page);
}

/** Blocks every request but the document itself, takes the browser offline and records requests. */
export async function offline(context: BrowserContext): Promise<string[]> {
  const requests: string[] = [];
  context.on("request", (request) => requests.push(request.url()));
  await context.route("**/*", (route) =>
    route.request().url().split("#")[0] === HTML_URL
      ? route.continue()
      : route.abort("internetdisconnected"),
  );
  await context.setOffline(true);
  return requests;
}

/** Console errors and warnings, and uncaught exceptions. */
export function problems(page: Page): string[] {
  const found: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") found.push(message.text());
  });
  page.on("pageerror", (error) => found.push(String(error)));
  return found;
}
