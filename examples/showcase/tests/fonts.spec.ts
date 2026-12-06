import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { STYLES_DEV_PORT } from "../playwright.config.ts";
import { STYLES_FIXTURE } from "./build-html.ts";

/**
 * The default font (spec §12.1) on the framework's styles fixture, whose presentation.json sets no
 * theme fonts: the canvas is in the Inter bundled with SlideBreeze, never in a system font.
 */
const HTML_URL = pathToFileURL(join(STYLES_FIXTURE, "output", "styles.html")).href;
const DEV_URL = `http://127.0.0.1:${STYLES_DEV_PORT}/`;

/** Opens the deck and records every request it makes. */
async function open(page: Page, url: string): Promise<string[]> {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto(url);
  await expect(page.locator("[data-slide-index]")).toHaveCount(3);
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
  return requests;
}

/** The canvas font, and whether each bundled face really loads (`check` says true without one). */
async function inter(page: Page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const canvas = document.querySelector("[data-slidebreeze-canvas]") as HTMLElement;
    const loaded = async (font: string) => (await document.fonts.load(font)).length > 0;
    return {
      canvas: getComputedStyle(canvas).fontFamily,
      regular: await loaded('400 32px "Inter"'),
      semibold: await loaded('600 32px "Inter"'),
      bold: await loaded('700 32px "Inter"'),
      italic: await loaded('italic 400 32px "Inter"'),
    };
  });
}

const expected = { canvas: "Inter", regular: true, semibold: true, bold: true, italic: true };

test("without theme fonts, the single HTML file is in the bundled Inter, with no network", async ({
  page,
}) => {
  const requests = await open(page, HTML_URL);
  expect(await inter(page)).toEqual(expected);
  expect(requests.filter((url) => !url.startsWith("file:") && !url.startsWith("data:"))).toEqual(
    [],
  );
});

test("without theme fonts, dev serves the bundled Inter itself", async ({ page }) => {
  const requests = await open(page, DEV_URL);
  expect(await inter(page)).toEqual(expected);
  expect(requests.filter((url) => !url.startsWith(DEV_URL) && !url.startsWith("data:"))).toEqual(
    [],
  );
  expect(requests).toContain(`${DEV_URL}@slidebreeze/fonts/inter-latin-400-normal.woff2`);
});
