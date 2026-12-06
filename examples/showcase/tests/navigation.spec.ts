import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { NAVIGATION_FIXTURE, STYLES_FIXTURE } from "./build-html.ts";

/**
 * Steps and navigation in the final HTML (spec §10), on the framework's three-slide fixture:
 * intro (2 steps and a link) · data (steps 1, 3, 3 = 2 steps, and a video) · close (1 step).
 * It sets `"progress": true`. Opened from file://, as people open the shared file.
 */
const FIXTURE_URL = pathToFileURL(join(NAVIGATION_FIXTURE, "output", "three-slides.html")).href;

/** The visible slide (from 0) and how many of its distinct steps can be seen. */
async function state(page: Page): Promise<{ slide: number; step: number }> {
  return page.evaluate(() => {
    const slides = [
      ...document.querySelectorAll<HTMLElement>("[data-slidebreeze-canvas] > [data-slide-index]"),
    ];
    const slide = slides.findIndex((container) => !container.hidden);
    const revealed = new Set(
      [...(slides[slide]?.querySelectorAll<HTMLElement>("[data-step]") ?? [])]
        .filter((element) => getComputedStyle(element).visibility !== "hidden")
        .map((element) => element.dataset.step),
    );
    return { slide, step: revealed.size };
  });
}

async function open(page: Page, hash = ""): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(FIXTURE_URL + hash);
  await expect(page.locator("[data-slide-index]")).toHaveCount(3);
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
}

const expectState = async (page: Page, slide: number, step: number): Promise<void> => {
  await expect.poll(() => state(page)).toEqual({ slide, step });
};

test.describe("keyboard", () => {
  test("→ and PageDown go forward, ← and PageUp go back, step by step", async ({ page }) => {
    await open(page);
    await expectState(page, 0, 0);
    await page.keyboard.press("ArrowRight");
    await expectState(page, 0, 1);
    await page.keyboard.press("PageDown");
    await expectState(page, 0, 2);
    await page.keyboard.press("ArrowRight");
    await expectState(page, 1, 0);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expectState(page, 1, 2);
    // Steps 3 and 3 appear together.
    await expect(page.getByText("Revealed together", { exact: true })).toBeVisible();
    await expect(page.getByText("Revealed together again")).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expectState(page, 1, 1);
    await page.keyboard.press("PageUp");
    await page.keyboard.press("PageUp");
    // Back to the previous slide: complete.
    await expectState(page, 0, 2);
  });

  test("goes no further than the last step of the last slide, and no further back than the start", async ({
    page,
  }) => {
    await open(page);
    await page.keyboard.press("ArrowLeft");
    await expectState(page, 0, 0);
    for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowRight");
    await expectState(page, 2, 1);
  });

  test("Space, Home, End and Ctrl/Alt shortcuts do not navigate", async ({ page }) => {
    await open(page);
    for (const key of ["Space", "Home", "End", "Control+ArrowRight", "Alt+ArrowRight"]) {
      await page.keyboard.press(key);
    }
    await expectState(page, 0, 0);
  });

  test("F enters and leaves fullscreen", async ({ page }) => {
    await open(page);
    await page.keyboard.press("f");
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    await page.keyboard.press("f");
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
    await expectState(page, 0, 0);
  });
});

test.describe("clicks", () => {
  test("the right half goes forward and the left half goes back", async ({ page }) => {
    await open(page);
    await page.mouse.click(1100, 600);
    await expectState(page, 0, 1);
    await page.mouse.click(1100, 600);
    await page.mouse.click(1100, 600);
    await expectState(page, 1, 0);
    await page.mouse.click(100, 600);
    await expectState(page, 0, 2);
  });

  test("a click on a link or a video does not navigate", async ({ page }) => {
    await open(page);
    await page.getByRole("link").click();
    await expectState(page, 0, 0);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expectState(page, 1, 0);
    const video = page.locator("[data-slide-index='1'] video");
    const box = await video.boundingBox();
    expect(box).not.toBeNull();
    // A click on the left half would otherwise go back to the intro.
    await page.mouse.click((box?.x ?? 0) + 10, (box?.y ?? 0) + 10);
    await page.mouse.click((box?.x ?? 0) + (box?.width ?? 0) - 10, (box?.y ?? 0) + 10);
    await expectState(page, 1, 0);
  });

  test("the click that ends a text selection does not navigate", async ({ page }) => {
    await open(page);
    const box = await page.locator("[data-slide-index='0'] h1").evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const { x, y, width, height } = range.getBoundingClientRect();
      return { x, y, width, height };
    });
    await page.mouse.move(box.x + 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    expect(await page.evaluate(() => getSelection()?.toString().length)).toBeGreaterThan(0);
    await expectState(page, 0, 0);
  });
});

test.describe("swipes", () => {
  test.use({ hasTouch: true });

  async function swipe(page: Page, from: number, to: number): Promise<void> {
    const cdp = await page.context().newCDPSession(page);
    const y = 400;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: from, y }],
    });
    for (const x of [from + (to - from) / 3, from + ((to - from) * 2) / 3, to]) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  }

  test("swiping left goes forward and swiping right goes back", async ({ page }) => {
    await open(page);
    await swipe(page, 900, 500);
    await expectState(page, 0, 1);
    await swipe(page, 900, 500);
    await expectState(page, 0, 2);
    await swipe(page, 400, 800);
    await expectState(page, 0, 1);
  });
});

test.describe("the position in the address", () => {
  test("reloading #/2/1 from file:// comes back to slide 2 with one step", async ({ page }) => {
    await open(page, "#/2/1");
    await expectState(page, 1, 1);
    await page.reload();
    await expectState(page, 1, 1);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/2/2");
    await page.reload();
    await expectState(page, 1, 2);
  });

  test("#/99/99 shows the last slide complete", async ({ page }) => {
    await open(page, "#/99/99");
    await expectState(page, 2, 1);
    expect(await page.evaluate(() => location.hash)).toBe("#/3/1");
  });

  test("moving adds no history entries, and a hand-edited address moves the deck", async ({
    page,
  }) => {
    await open(page);
    const before = await page.evaluate(() => history.length);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/2");
    expect(await page.evaluate(() => history.length)).toBe(before);
    await page.evaluate(() => {
      location.hash = "#/3/1";
    });
    await expectState(page, 2, 1);
  });

  test("an address it does not understand opens the start", async ({ page }) => {
    await open(page, "#/x");
    await expectState(page, 0, 0);
  });
});

test.describe("overview", () => {
  const overview = (page: Page) => page.locator("[data-slidebreeze-overview]");
  const thumbnails = (page: Page) => overview(page).getByRole("button");

  test("H opens one thumbnail per slide, grouped by section; a click opens slide 3 at step 0", async ({
    page,
  }, testInfo) => {
    await open(page, "#/1/2");
    await page.keyboard.press("h");
    await expect(thumbnails(page)).toHaveCount(3);
    await expect(overview(page).locator("h2")).toHaveText(["Opening", "Context"]);
    await expect(thumbnails(page).first()).toHaveAttribute("aria-current", "true");
    // Thumbnails show every step.
    await expect(overview(page).getByText("Second step of the intro")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("overview-1280x720.png") });

    await thumbnails(page).nth(2).click();
    await expect(overview(page)).toHaveCount(0);
    await expectState(page, 2, 0);
  });

  test("Escape closes it without moving", async ({ page }) => {
    await open(page, "#/2/1");
    await page.keyboard.press("h");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    await expect(overview(page)).toHaveCount(0);
    await expectState(page, 1, 1);
    await page.keyboard.press("h");
    await page.keyboard.press("h");
    await expect(overview(page)).toHaveCount(0);
    await expectState(page, 1, 1);
  });

  test("the arrows move a visible selection and Enter opens it", async ({ page }, testInfo) => {
    await open(page);
    await page.keyboard.press("h");
    await page.keyboard.press("ArrowRight");
    const selected = thumbnails(page).nth(1);
    await expect(selected).toBeFocused();
    const outline = await selected.evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(outline).toBe("solid");
    await page.screenshot({ path: testInfo.outputPath("overview-selection.png") });
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Enter");
    await expect(overview(page)).toHaveCount(0);
    await expectState(page, 1, 0);
  });
});

test.describe("progress bar", () => {
  test("grows slide by slide along the bottom edge of the canvas", async ({ page }, testInfo) => {
    await open(page);
    const fill = page.locator("[data-slidebreeze-progress] > div");
    const canvas = await page.locator("[data-slidebreeze-canvas]").boundingBox();
    const width = async () => (await fill.boundingBox())?.width ?? 0;
    const first = await width();
    expect(first).toBeCloseTo((canvas?.width ?? 0) / 3, 0);
    const bar = await page.locator("[data-slidebreeze-progress]").boundingBox();
    expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeCloseTo(
      (canvas?.y ?? 0) + (canvas?.height ?? 0),
      0,
    );
    await page.keyboard.press("ArrowRight");
    expect(await width()).toBeCloseTo(first, 0);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(width).toBeCloseTo(((canvas?.width ?? 0) * 2) / 3, 0);
    await page.screenshot({ path: testInfo.outputPath("progress-slide-2.png") });
  });

  test("is not in the DOM when presentation.json does not ask for it", async ({ page }) => {
    // The styles fixture leaves `progress` out (the showcase asks for the bar).
    await page.goto(pathToFileURL(join(STYLES_FIXTURE, "output", "styles.html")).href);
    await expect(page.locator("[data-slide-index]")).toHaveCount(3);
    await expect(page.locator("[data-slidebreeze-progress]")).toHaveCount(0);
  });
});
