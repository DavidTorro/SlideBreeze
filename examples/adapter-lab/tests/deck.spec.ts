import { expect, type Page, test } from "@playwright/test";
import { openDeck, readHtml, SLIDES, settled, slide } from "./lab.ts";

/**
 * The Adapter Lab as a whole, in its single HTML file: offline, keyboard navigation through every
 * step, and the explanations whose arithmetic must be right (matrix product, outer product,
 * parameter counts, the chart) and whose steps must reveal the right parts.
 */

/** How many distinct steps of the visible slide are revealed. */
const revealed = (page: Page): Promise<{ slide: string; step: number }> =>
  page.evaluate(() => {
    const shown = [
      ...document.querySelectorAll<HTMLElement>("[data-slidebreeze-canvas] > [data-slide-index]"),
    ].find((container) => !container.hidden);
    const steps = new Set(
      [...(shown?.querySelectorAll<HTMLElement>("[data-step]") ?? [])]
        .filter((element) => getComputedStyle(element).visibility !== "hidden")
        .map((element) => element.dataset.step),
    );
    return { slide: shown?.dataset.slide ?? "", step: steps.size };
  });

const numbers = (page: Page, id: string, cell: string): Promise<number[]> =>
  slide(page, id)
    .locator(`[data-cell="${cell}"]`)
    .evaluateAll((elements) => elements.map((element) => Number(element.textContent)));

const visibleCells = (page: Page, id: string, cell: string): Promise<number> =>
  slide(page, id)
    .locator(`[data-cell="${cell}"]`)
    .evaluateAll(
      (elements) =>
        elements.filter((element) => getComputedStyle(element).visibility !== "hidden").length,
    );

test("opens offline from file:// and walks every step by keyboard without an error", async ({
  page,
}) => {
  const watch = await openDeck(page);
  await settled(page);
  for (const [index, [id, steps]] of SLIDES.entries()) {
    for (let step = 0; step <= steps; step++) {
      await expect.poll(() => revealed(page)).toEqual({ slide: id, step });
      if (index < SLIDES.length - 1 || step < steps) await page.keyboard.press("ArrowRight");
    }
  }
  await settled(page);
  // The last step of the last slide stays put.
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => revealed(page)).toEqual({ slide: "closing", step: 0 });
  expect(watch.requests.map((url) => url.split("#")[0])).toEqual([
    watch.requests[0]?.split("#")[0],
  ]);
  expect(watch.errors).toEqual([]);
});

test("everything is inlined in one file, Three.js included", () => {
  const html = readHtml();
  const references = [
    ...html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']*)["']|url\(\s*["']?([^"')]*)/g),
  ]
    .map((match) => match[1] ?? match[2] ?? "")
    .filter((value) => value !== "" && !value.startsWith("data:") && !value.startsWith("#"));
  expect(references).toEqual([]);
  expect(html.match(/<script\b/g)).toHaveLength(1);
  // The scene is in the file (Three.js's renderer and our element), not fetched from a CDN.
  expect(html).toContain("lab-scene");
  expect(html).toMatch(/WebGLRenderer|webglcontextlost/);
  // MIT asks for Three.js's notice in every copy.
  expect(html).toContain("Copyright © 2010-2026 three.js authors");
});

test("slide 2: W times x is exactly y, revealed row by row", async ({ page }) => {
  await openDeck(page, "#/2");
  const w = await numbers(page, "multiply", "w");
  const x = await numbers(page, "multiply", "x");
  const y = await numbers(page, "multiply", "y");
  expect(w).toHaveLength(12);
  const rows = [0, 1, 2].map((i) => w.slice(i * 4, i * 4 + 4));
  expect(y).toEqual(rows.map((row) => row.reduce((sum, value, j) => sum + value * (x[j] ?? 0), 0)));
  expect(y).toEqual([8, 5, 11]);
  await expect(slide(page, "multiply").locator("[data-expression]")).toHaveText(
    "y₁ = 2·1 + 0·2 + 1·3 + 3·1 = 8",
  );
  expect(await visibleCells(page, "multiply", "y")).toBe(0);
  await page.keyboard.press("ArrowRight");
  expect(await visibleCells(page, "multiply", "y")).toBe(1);
  await page.keyboard.press("ArrowRight");
  expect(await visibleCells(page, "multiply", "y")).toBe(3);
  await page.keyboard.press("ArrowRight");
  await expect(slide(page, "multiply").getByText("16,777,216")).toBeVisible();
});

test("slide 4: every cell of ΔW is its row of B times its column of A", async ({ page }) => {
  await openDeck(page, "#/4/1");
  const b = await numbers(page, "factor", "b");
  const a = await numbers(page, "factor", "a");
  const delta = await numbers(page, "factor", "delta");
  expect(delta).toEqual(b.flatMap((bi) => a.map((aj) => bi * aj)));
  expect(delta[1 * 4 + 3]).toBe(6);
  expect(await visibleCells(page, "factor", "b")).toBe(4);
  expect(await visibleCells(page, "factor", "delta")).toBe(0);
  await page.keyboard.press("ArrowRight");
  expect(await visibleCells(page, "factor", "delta")).toBe(16);
  await page.keyboard.press("ArrowRight");
  await expect(slide(page, "factor").getByText("numbers describe")).toBeVisible();
  await expect(slide(page, "factor").getByText("numbers describe")).toContainText(
    "8 numbers describe 16.",
  );
});

test("slide 5: the parameter counts are the arithmetic of the stated sizes", async ({ page }) => {
  await openDeck(page, "#/5/3");
  await settled(page);
  const value = (name: string) =>
    slide(page, "count").locator(`[data-value="${name}"]`).textContent();
  expect(await value("full")).toBe((4096 * 4096).toLocaleString("en"));
  expect(await value("adapter")).toBe((8 * (4096 + 4096)).toLocaleString("en"));
  expect(await value("share")).toBe(`${((65_536 / 16_777_216) * 100).toFixed(2)} %`);
  expect(await value("fewer")).toBe("256×");
  // Hypothetical model: 32 layers × 4 matrices, 2 bytes per number.
  expect(await value("full-size")).toBe(`${(128 * 16_777_216 * 2) / 2 ** 30} GiB`);
  expect(await value("adapter-size")).toBe(`${(128 * 65_536 * 2) / 2 ** 20} MiB`);
  await expect(slide(page, "count").locator("table")).toContainText("2,147,483,648");
  await expect(slide(page, "count").locator("table")).toContainText("8,388,608");
});

test("slide 6: a real code block whose steps light the lines they explain", async ({ page }) => {
  await openDeck(page, "#/6");
  const code = slide(page, "code").locator("pre > code");
  await expect(code).toContainText("self.base = base.requires_grad_(False)");
  await expect(code).toContainText("return self.base(x) + low_rank * self.scale");
  expect(await code.locator(":scope > span").count()).toBe(12);
  const lit = () =>
    slide(page, "code")
      .locator('[aria-hidden="true"][data-step]')
      .evaluateAll(
        (elements) =>
          elements.filter((element) => getComputedStyle(element).visibility !== "hidden").length,
      );
  expect(await lit()).toBe(0);
  for (const step of [1, 2, 3]) {
    await page.keyboard.press("ArrowRight");
    expect(await lit()).toBe(step);
  }
  await expect(slide(page, "code").locator("[data-remark-lines]")).toHaveText([
    "Line 4",
    "Lines 6–7",
    "Lines 11–12",
  ]);
});

test("slide 7: the chart plots r · (d + k) ÷ (d · k) and says it is arithmetic", async ({
  page,
}) => {
  await openDeck(page, "#/7/3");
  const points = await slide(page, "tradeoffs")
    .locator("circle[data-rank]")
    .evaluateAll((circles) =>
      circles.map((circle) => [
        Number(circle.getAttribute("data-rank")),
        Number(circle.getAttribute("data-share")),
      ]),
    );
  expect(points.map(([r]) => r)).toEqual([1, 2, 4, 8, 16, 32, 64]);
  for (const [r, share] of points)
    expect(share).toBeCloseTo(((r ?? 0) * 8192 * 100) / 16_777_216, 10);
  await expect(slide(page, "tradeoffs")).toContainText("r = 8 · 0.39 %");
  await expect(slide(page, "tradeoffs")).toContainText(
    "No training, quality or speed results are shown.",
  );
  // Screen readers get the same data as a table.
  await expect(slide(page, "tradeoffs").locator(".sr-only table tbody tr")).toHaveCount(7);
});
