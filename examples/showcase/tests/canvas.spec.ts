import { expect, type Page, test } from "@playwright/test";

// Band color derived from the showcase background #14141F (see odd/tasks/canvas-scaling.md, Log).
const LETTERBOX = "rgb(9, 9, 17)";
const CANVAS = "[data-slidebreeze-canvas]";
/** The first slide of the showcase, the one the deck opens on. */
const INTRO = '[data-slide="intro"]';

async function openDeck(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto("/");
  await expect(page.locator(`${INTRO} h1`)).toBeVisible();
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
}

/** Checks the canvas is scaled uniformly to fit and centered, with bands around it. */
async function expectFitted(page: Page, width: number, height: number): Promise<void> {
  const scale = Math.min(width / 1920, height / 1080);
  const box = await page.locator(CANVAS).boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  expect(box.width).toBeCloseTo(1920 * scale, 0);
  expect(box.height).toBeCloseTo(1080 * scale, 0);
  expect(Math.abs(box.x - (width - box.width) / 2)).toBeLessThanOrEqual(1);
  expect(Math.abs(box.y - (height - box.height) / 2)).toBeLessThanOrEqual(1);
}

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [3840, 2160],
  [390, 844],
] as const) {
  test(`fits the 1920×1080 canvas in a ${width}×${height} window`, async ({ page }, testInfo) => {
    await openDeck(page, width, height);
    await expectFitted(page, width, height);

    const backdrop = await page
      .locator("#slidebreeze")
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(backdrop).toBe(LETTERBOX);
    const body = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(body).toBe(LETTERBOX);
    const scrollable = await page.evaluate(
      () =>
        document.documentElement.scrollWidth > innerWidth ||
        document.documentElement.scrollHeight > innerHeight,
    );
    expect(scrollable).toBe(false);

    // Screenshots for visual review, kept in test-results/.
    await page.screenshot({ path: testInfo.outputPath(`window-${width}x${height}.png`) });
  });
}

test("keeps the title text sharp at 3840×2160 (review the screenshot)", async ({
  page,
}, testInfo) => {
  await openDeck(page, 3840, 2160);
  const title = page.locator(`${INTRO} h1`);
  // The canvas is scaled ×2, so the title must be rendered at twice its 1920-canvas size…
  const box = await title.boundingBox();
  // The computed width is the unscaled layout width, without offsetWidth's rounding.
  const layoutWidth = await title.evaluate((element) =>
    Number.parseFloat(getComputedStyle(element).width),
  );
  expect(box?.width).toBeCloseTo(layoutWidth * 2, 0);
  // …and nothing may ask the browser to scale a cached bitmap instead of drawing the text again.
  const willChange = await page
    .locator(CANVAS)
    .evaluate((element) => getComputedStyle(element).willChange);
  expect(willChange).toBe("auto");
  // Crop to the text itself (the <h1> box spans the whole row).
  const text = await title.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const { x, y, width, height } = range.getBoundingClientRect();
    return { x, y, width, height };
  });
  await page.screenshot({ path: testInfo.outputPath("title-3840x2160.png"), clip: text });
});

test("refits the canvas when the window is resized, without reloading", async ({ page }) => {
  await openDeck(page, 1440, 900);
  await page.evaluate(() => {
    (window as Window & { notReloaded?: boolean }).notReloaded = true;
  });

  await page.setViewportSize({ width: 1024, height: 768 });
  await expect.poll(async () => (await page.locator(CANVAS).boundingBox())?.width).toBe(1024);
  await expectFitted(page, 1024, 768);

  await page.setViewportSize({ width: 2560, height: 1080 });
  await expect.poll(async () => (await page.locator(CANVAS).boundingBox())?.x).toBe(320);
  await expectFitted(page, 2560, 1080);

  const notReloaded = await page.evaluate(
    () => (window as Window & { notReloaded?: boolean }).notReloaded,
  );
  expect(notReloaded).toBe(true);
});
