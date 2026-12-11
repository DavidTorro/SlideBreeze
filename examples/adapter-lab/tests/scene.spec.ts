import { expect, test } from "@playwright/test";
import {
  canvasStats,
  contexts,
  framesOf,
  openDeck,
  pixelStats,
  sceneOf,
  settled,
  slide,
} from "./lab.ts";

/**
 * The real 3D scene of `<lab-scene>` (components/lab-scene.ts) in the built HTML: WebGL meshes
 * that draw lit pixels, a clock that only runs when asked, pausing, reduced motion, the still
 * that replaces it without WebGL and in every copy of a slide, and its cleanup.
 */

test("the cover draws a lit WebGL scene before anything else happens", async ({ page }) => {
  const watch = await openDeck(page, "#/1");
  const scene = sceneOf(page, "promise");
  await expect(scene).toHaveAttribute("data-scene-state", "ready");
  // Only the visible cover allocates; the hidden slide 3 holds no WebGL context.
  expect(await contexts(page)).toBe(1);
  expect(
    await scene.evaluate((element) => (element as unknown as { meshCount: number }).meshCount),
  ).toBeGreaterThanOrEqual(7);
  expect(await framesOf(scene)).toBeGreaterThanOrEqual(1);
  await expect(scene.locator(":scope > canvas")).toBeVisible();
  await expect(scene.locator("[data-scene-fallback]")).toBeHidden();

  const stats = await canvasStats(page, "promise");
  // Real geometry: many drawn pixels, the cobalt adapter, and many lit shades on the grey layers.
  expect(stats.drawn).toBeGreaterThan(60_000);
  expect(stats.cobalt).toBeGreaterThan(3_000);
  expect(stats.shades).toBeGreaterThan(40);
  expect(watch.errors).toEqual([]);
});

test("the entrance runs on the slide's clock and stops when it lands", async ({ page }) => {
  // No address: the first slide plays its entrance (spec §11.3), and the scene follows it.
  await openDeck(page);
  const scene = sceneOf(page, "promise");
  await expect(scene).toHaveAttribute("data-scene-state", "ready");
  const early = await framesOf(scene);
  await page.waitForTimeout(600);
  expect(await framesOf(scene)).toBeGreaterThan(early + 5);
  await settled(page);
  await page.waitForTimeout(100);
  const landed = await framesOf(scene);
  await page.waitForTimeout(600);
  expect(await framesOf(scene)).toBe(landed);
});

test("Rotate runs until the same button pauses it, by keyboard", async ({ page }) => {
  const watch = await openDeck(page, "#/1");
  const scene = sceneOf(page, "promise");
  await expect(scene).toHaveAttribute("data-scene-state", "ready");
  const rotate = scene.getByRole("button", { name: "Rotate" });
  const before = await canvasStats(page, "promise");

  await rotate.focus();
  await page.keyboard.press("Enter");
  const pause = scene.getByRole("button", { name: "Pause rotation" });
  await expect(pause).toBeVisible();
  const start = await framesOf(scene);
  await page.waitForTimeout(700);
  const running = await framesOf(scene);
  expect(running).toBeGreaterThan(start + 10);
  expect((await canvasStats(page, "promise")).hash).not.toBe(before.hash);

  await page.keyboard.press("Space");
  await expect(scene.getByRole("button", { name: "Rotate" })).toBeVisible();
  // The frame already asked for may still land; after it, nothing more is drawn.
  await page.waitForTimeout(100);
  const paused = await framesOf(scene);
  await page.waitForTimeout(500);
  expect(await framesOf(scene)).toBe(paused);
  // Pressing a scene control never moves the presentation.
  await expect(slide(page, "promise")).toBeVisible();
  expect(watch.errors).toEqual([]);
});

test("frames stop on a hidden slide and in a background tab", async ({ page }) => {
  await openDeck(page, "#/1");
  const scene = sceneOf(page, "promise");
  await expect(scene).toHaveAttribute("data-scene-state", "ready");
  await scene.getByRole("button", { name: "Rotate" }).click();

  // Background tab: the browser reports the document hidden.
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hidden = await framesOf(scene);
  await page.waitForTimeout(400);
  expect(await framesOf(scene)).toBe(hidden);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const back = await framesOf(scene);
  await page.waitForTimeout(400);
  expect(await framesOf(scene)).toBeGreaterThan(back + 5);

  // Leaving the slide stops drawing and releases Rotate.
  await page.keyboard.press("ArrowRight");
  await expect(slide(page, "multiply")).toBeVisible();
  await page.waitForTimeout(700);
  const left = await framesOf(scene);
  await page.waitForTimeout(400);
  expect(await framesOf(scene)).toBe(left);
  expect(
    await scene.evaluate((element) => (element as unknown as { rotating: boolean }).rotating),
  ).toBe(false);
});

test("with reduced motion the scene opens still, on its final pose", async ({ browser }) => {
  const reduced = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1920, height: 1080 },
  });
  await openDeck(reduced);
  const scene = sceneOf(reduced, "promise");
  await expect(scene).toHaveAttribute("data-scene-state", "ready");
  await reduced.waitForTimeout(300);
  const first = await framesOf(scene);
  await reduced.waitForTimeout(600);
  expect(await framesOf(scene)).toBe(first);
  const still = await canvasStats(reduced, "promise");

  const normal = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await openDeck(normal);
  await settled(normal);
  await normal.waitForTimeout(200);
  // The same final picture, reached without the journey.
  expect((await canvasStats(normal, "promise")).hash).toBe(still.hash);
  await reduced.close();
  await normal.close();
});

test("slide 3 stages the adapter on step 1, forwards and back", async ({ page }) => {
  await openDeck(page, "#/3");
  const scene = sceneOf(page, "frozen");
  await expect(scene).toHaveAttribute("data-scene-state", "ready");
  await page.waitForTimeout(200);
  expect((await canvasStats(page, "frozen")).cobalt).toBeLessThan(50);

  await page.keyboard.press("ArrowRight");
  await settled(page);
  await page.waitForTimeout(150);
  expect((await canvasStats(page, "frozen")).cobalt).toBeGreaterThan(3_000);

  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(150);
  expect((await canvasStats(page, "frozen")).cobalt).toBeLessThan(50);
});

test("without WebGL the still and its description take the scene's place", async ({ page }) => {
  const watch = await openDeck(page, "#/1", { webgl: false });
  const scene = sceneOf(page, "promise");
  await expect(scene).toHaveAttribute("data-scene-state", "fallback");
  await expect(scene.locator("canvas")).toHaveCount(0);
  const still = scene.locator("[data-scene-fallback] svg");
  await expect(still).toBeVisible();
  expect(await still.boundingBox()).toMatchObject({ width: 860, height: 700 });
  // The controls only exist for a live scene.
  await expect(scene.getByRole("button")).toHaveCount(0);
  await expect(slide(page, "promise").locator("figure p.sr-only")).toContainText(
    "frozen weight matrices W",
  );
  const shot = await page.screenshot({ clip: { x: 948, y: 150, width: 860, height: 700 } });
  const stats = await pixelStats(page, `data:image/png;base64,${shot.toString("base64")}`);
  expect(stats.drawn).toBeGreaterThan(60_000);
  expect(stats.cobalt).toBeGreaterThan(3_000);
  expect(watch.errors).toEqual([]);
});

test("overview thumbnails show the still and never open a WebGL context", async ({ page }) => {
  await openDeck(page, "#/1");
  await expect(sceneOf(page, "promise")).toHaveAttribute("data-scene-state", "ready");
  const before = await contexts(page);
  await page.keyboard.press("h");
  const thumbnails = page.locator("[data-slidebreeze-thumbnail] lab-scene");
  await expect(thumbnails).toHaveCount(2);
  for (const copy of await thumbnails.all()) {
    await expect(copy).toHaveAttribute("data-scene-state", "still");
    await expect(copy.locator("canvas")).toHaveCount(0);
    await expect(copy.locator("[data-scene-fallback] svg")).toBeVisible();
  }
  expect(await contexts(page)).toBe(before);
  const box = await page
    .locator("[data-slidebreeze-thumbnail]")
    .first()
    .locator("lab-scene")
    .boundingBox();
  if (!box) throw new Error("The thumbnail's scene has no box.");
  const shot = await page.screenshot({ clip: box });
  const stats = await pixelStats(page, `data:image/png;base64,${shot.toString("base64")}`);
  expect(stats.drawn).toBeGreaterThan(box.width * box.height * 0.2);
  await page.keyboard.press("Escape");
  await expect(sceneOf(page, "promise")).toHaveAttribute("data-scene-state", "ready");
});

test("print pages carry the still, per step, without a new WebGL context", async ({ page }) => {
  await openDeck(page, "#/1");
  const before = await contexts(page);
  const pages = await page.evaluate(async () => {
    const bridge = (window as unknown as Record<string, { enter(o: object): Promise<unknown[]> }>)
      .__slidebreezePrint;
    return (await bridge?.enter({ steps: true }))?.length ?? 0;
  });
  // One page per step: 8 slides plus 17 steps.
  expect(pages).toBe(25);
  const copies = page.locator("[data-slidebreeze-page] lab-scene");
  await expect(copies).toHaveCount(1 + 3);
  for (const copy of await copies.all()) {
    await expect(copy).toHaveAttribute("data-scene-state", "still");
    await expect(copy.locator("canvas")).toHaveCount(0);
  }
  // Slide 3 at step 0 has no adapter in its still; from step 1 it does.
  const adapter = (step: number) =>
    page
      .locator(`[data-slidebreeze-page="3/${step}"] [data-scene-part="adapter"]`)
      .evaluate((element) => getComputedStyle(element).visibility);
  expect(await adapter(0)).toBe("hidden");
  expect(await adapter(1)).toBe("visible");
  expect(await contexts(page)).toBe(before);
});

test("removing the scene frees its WebGL context", async ({ page }) => {
  await openDeck(page, "#/1");
  const scene = sceneOf(page, "promise");
  await expect(scene).toHaveAttribute("data-scene-state", "ready");
  const lost = await scene.evaluate((element) => {
    const canvas = element.querySelector(":scope > canvas") as HTMLCanvasElement;
    const gl = canvas.getContext("webgl2") as WebGL2RenderingContext;
    element.remove();
    return { lost: gl.isContextLost(), canvas: canvas.isConnected };
  });
  expect(lost).toEqual({ lost: true, canvas: false });
});
