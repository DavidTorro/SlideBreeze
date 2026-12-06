import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { HTML_URL } from "./single-html.ts";

/**
 * The five-slide demo of phase 1 (odd/tasks/showcase-demo.md), in the single HTML file opened from
 * file://: reference screenshots of every slide at every step (spec §20), a walk through the whole
 * deck with no network, the overview and reduced motion.
 */

/** Slide ids in order and how many steps each one has. */
const SLIDES = [
  ["intro", 0],
  ["problem", 3],
  ["data", 2],
  ["demo", 3],
  ["closing", 0],
] as const;

/** Every position of the deck, in the order → visits them: [slide from 1, revealed steps]. */
const POSITIONS = SLIDES.flatMap(([, steps], index) =>
  Array.from({ length: steps + 1 }, (_, step) => [index + 1, step] as const),
);
const hashOf = ([slide, step]: readonly [number, number]): string =>
  step === 0 ? `#/${slide}` : `#/${slide}/${step}`;

/** The visible slide (from 1) and how many of its distinct steps can be seen. */
const position = (page: Page) =>
  page.evaluate(() => {
    const slides = [
      ...document.querySelectorAll<HTMLElement>("[data-slidebreeze-canvas] > [data-slide-index]"),
    ];
    const visible = slides.filter((slide) => !slide.hidden);
    // Mid-transition two slides are on screen: not a position yet.
    if (visible.length !== 1) return [0, 0] as const;
    const current = visible[0];
    const steps = new Set(
      [...(current?.querySelectorAll<HTMLElement>("[data-step]") ?? [])]
        .filter((element) => getComputedStyle(element).visibility !== "hidden")
        .map((element) => element.dataset.step),
    );
    return [slides.indexOf(current as HTMLElement) + 1, steps.size] as const;
  });

/** Waits until fonts, images and every animation are done, so the page is still. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
  });
  await page.waitForFunction(() => document.getAnimations().length === 0);
}

/** Opens the deck at a position: it appears in its final state, without animating (spec §10.2). */
async function openAt(page: Page, hash: string): Promise<void> {
  await page.goto(HTML_URL + hash);
  await expect(page.locator("[data-slide-index]")).toHaveCount(SLIDES.length);
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
  await settle(page);
}

/** Blocks every request but the document itself, takes the browser offline and records requests. */
async function offline(context: BrowserContext): Promise<string[]> {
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
function problems(page: Page): string[] {
  const found: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") found.push(message.text());
  });
  page.on("pageerror", (error) => found.push(String(error)));
  return found;
}

test.describe("reference screenshots", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  for (const [index, [id, steps]] of SLIDES.entries()) {
    for (let step = 0; step <= steps; step++) {
      test(`${id} at step ${step}`, async ({ page }) => {
        await openAt(page, hashOf([index + 1, step]));
        expect(await position(page)).toEqual([index + 1, step]);
        await expect(page).toHaveScreenshot(`${id}-${step}.png`);
      });
    }
  }
});

test.describe("the whole demo offline", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("→ visits every slide and step, ← comes back, with no errors and no requests", async ({
    context,
    page,
  }) => {
    const requests = await offline(context);
    const found = problems(page);
    await page.goto(HTML_URL);
    await expect(page.locator("[data-slide-index]")).toHaveCount(SLIDES.length);
    await settle(page);
    expect(await position(page)).toEqual([1, 0]);

    for (const expected of POSITIONS.slice(1)) {
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => page.evaluate(() => location.hash)).toBe(hashOf(expected));
      await expect.poll(() => position(page)).toEqual(expected);
      await settle(page);
    }
    // The last step of the last slide goes nowhere.
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => location.hash)).toBe(hashOf(POSITIONS.at(-1) ?? [1, 0]));

    for (const expected of POSITIONS.slice(0, -1).reverse()) {
      await page.keyboard.press("ArrowLeft");
      await expect.poll(() => page.evaluate(() => location.hash)).toBe(hashOf(expected));
      await expect.poll(() => position(page)).toEqual(expected);
    }
    await settle(page);

    expect(found).toEqual([]);
    expect(requests).toEqual([HTML_URL]);
  });

  test("the overview shows the five slides grouped by section", async ({ page }, testInfo) => {
    await openAt(page, "#/3/1");
    await page.keyboard.press("h");
    const overview = page.locator("[data-slidebreeze-overview]");
    await expect(overview.getByRole("button")).toHaveCount(SLIDES.length);
    await expect(overview.locator("[data-overview-group] > h2")).toHaveText([
      "Opening",
      "Why",
      "The engine",
      "Closing",
    ]);
    await expect(overview.getByRole("button").nth(2)).toHaveAttribute("aria-current", "true");
    await settle(page);
    await page.screenshot({ path: testInfo.outputPath("overview.png") });
  });

  test("with reduced motion, the whole demo goes by with short fades only", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const properties = new Set<string>();
    const durations = new Set<number>();
    const collect = async () => {
      const seen = await page.evaluate(() =>
        document.getAnimations().map((animation) => ({
          duration: Number(animation.effect?.getTiming().duration),
          keys: ((animation.effect as KeyframeEffect).getKeyframes() as Keyframe[]).flatMap(
            (frame) => Object.keys(frame),
          ),
        })),
      );
      for (const { duration, keys } of seen) {
        durations.add(duration);
        for (const key of keys) properties.add(key);
      }
    };
    await page.goto(HTML_URL);
    await expect(page.locator("[data-slide-index]")).toHaveCount(SLIDES.length);
    await collect();
    for (const expected of POSITIONS.slice(1)) {
      await page.keyboard.press("ArrowRight");
      await collect();
      await expect.poll(() => position(page)).toEqual(expected);
    }
    // On the data slide the counted numbers were shown at their value, without counting.
    await expect(page.locator("[data-slide='data'] dd").first()).toHaveText("12");

    const animated = [...properties].filter(
      (key) =>
        !["offset", "computedOffset", "easing", "composite", "transformOrigin"].includes(key),
    );
    expect(animated).toEqual(["opacity"]);
    expect([...durations]).toEqual([200]);
  });
});
