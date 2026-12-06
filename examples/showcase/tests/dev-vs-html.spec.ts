import { expect, type Page, test } from "@playwright/test";
import { expectSlideReady, HTML_URL } from "./single-html.ts";

/** Share of pixels that may differ between `dev` and the final HTML (antialiasing noise). */
const MAX_DIFF_RATIO = 0.001;
/** A pixel differs when one of its channels moves by more than this (0–255). */
const CHANNEL_TOLERANCE = 16;

/** Compares two PNG screenshots pixel by pixel in the browser; returns the share that differs. */
async function diffRatio(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(
    async ({ a, b, tolerance }) => {
      const pixels = async (base64: string) => {
        const bitmap = await createImageBitmap(
          await (await fetch(`data:image/png;base64,${base64}`)).blob(),
        );
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, bitmap.width, bitmap.height);
      };
      const [first, second] = await Promise.all([pixels(a), pixels(b)]);
      if (first.width !== second.width || first.height !== second.height) return 1;
      let different = 0;
      for (let i = 0; i < first.data.length; i += 4) {
        for (let channel = 0; channel < 3; channel++) {
          if (
            Math.abs((first.data[i + channel] ?? 0) - (second.data[i + channel] ?? 0)) > tolerance
          ) {
            different++;
            break;
          }
        }
      }
      return different / (first.width * first.height);
    },
    { a: a.toString("base64"), b: b.toString("base64"), tolerance: CHANNEL_TOLERANCE },
  );
}

for (const [width, height] of [
  [1920, 1080],
  [1440, 900],
  [390, 844],
] as const) {
  test(`the final HTML looks like dev at ${width}×${height}`, async ({ browser }, testInfo) => {
    const shoot = async (url: string, name: string): Promise<Buffer> => {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(url);
      await expectSlideReady(page);
      const shot = await page.screenshot({
        path: testInfo.outputPath(`${name}-${width}x${height}.png`),
      });
      await page.close();
      return shot;
    };
    const dev = await shoot("/", "dev");
    const html = await shoot(HTML_URL, "html");

    const page = await browser.newPage();
    const ratio = await diffRatio(page, dev, html);
    await page.close();
    testInfo.annotations.push({
      type: "diff",
      description: `${(ratio * 100).toFixed(4)}% of pixels`,
    });
    expect(ratio).toBeLessThanOrEqual(MAX_DIFF_RATIO);
  });
}

/** Each slide of the demo with every step revealed, in `dev` and in the final HTML (spec §13). */
for (const [slide, hash] of [
  ["intro", "#/1"],
  ["problem", "#/2/3"],
  ["data", "#/3/2"],
  ["demo", "#/4/3"],
  ["closing", "#/5"],
] as const) {
  test(`${slide}: the final HTML looks like dev`, async ({ browser }, testInfo) => {
    const shoot = async (url: string, name: string): Promise<Buffer> => {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
      await page.goto(url + hash);
      await expect(page.locator(`[data-slide="${slide}"] h1`)).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((image) => image.decode().catch(() => null)));
      });
      await page.waitForFunction(() => document.getAnimations().length === 0);
      const shot = await page.screenshot({ path: testInfo.outputPath(`${name}-${slide}.png`) });
      await page.close();
      return shot;
    };
    const dev = await shoot("/", "dev");
    const html = await shoot(HTML_URL, "html");

    const page = await browser.newPage();
    const ratio = await diffRatio(page, dev, html);
    await page.close();
    testInfo.annotations.push({
      type: "diff",
      description: `${(ratio * 100).toFixed(4)}% of pixels`,
    });
    expect(ratio).toBeLessThanOrEqual(MAX_DIFF_RATIO);
  });
}
