import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, type Page } from "@playwright/test";

/** The single HTML file written by the global setup. */
export const HTML_PATH = fileURLToPath(new URL("../output/showcase.html", import.meta.url));
export const HTML_URL = pathToFileURL(HTML_PATH).href;
export const readHtml = (): string => readFileSync(HTML_PATH, "utf8");

/** Waits until the slide is on screen with its fonts loaded and its image decoded. */
export async function expectSlideReady(page: Page): Promise<void> {
  const canvas = page.locator("[data-slidebreeze-canvas]");
  await expect(canvas.locator("h1")).toHaveText("Meet SlideBreeze");
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
  const ready = await page.evaluate(async () => {
    await document.fonts.ready;
    const image = document.querySelector("[data-slidebreeze-canvas] img") as HTMLImageElement;
    await image.decode();
    // `load` resolves with the faces that match; `check` would say true with no face at all.
    const loaded = async (font: string) => (await document.fonts.load(font)).length > 0;
    return {
      inter: await loaded('400 32px "Inter"'),
      fraunces: await loaded('600 32px "Fraunces"'),
      imageWidth: image.naturalWidth,
    };
  });
  expect(ready).toEqual({ inter: true, fraunces: true, imageWidth: expect.any(Number) });
  expect(ready.imageWidth).toBeGreaterThan(0);
  // The first slide plays its entrance when the presentation opens: wait until it is still.
  await page.waitForFunction(() => document.getAnimations().length === 0);
}
