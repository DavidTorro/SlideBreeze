import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, type Locator, type Page } from "@playwright/test";

/** The single HTML file written by the global setup. */
export const HTML_PATH = fileURLToPath(new URL("../output/adapter-lab.html", import.meta.url));
export const HTML_URL = pathToFileURL(HTML_PATH).href;
export const readHtml = (): string => readFileSync(HTML_PATH, "utf8");

/** Slide ids in order and how many steps each has. */
export const SLIDES = [
  ["promise", 0],
  ["multiply", 3],
  ["frozen", 2],
  ["factor", 3],
  ["count", 3],
  ["code", 3],
  ["tradeoffs", 3],
  ["closing", 0],
] as const;

/** What a page did while a test ran: every request, and every error it reported. */
export interface Watch {
  readonly requests: string[];
  readonly errors: string[];
}

export interface OpenOptions {
  /** Removes WebGL from the browser, as on a machine without it. */
  readonly webgl?: boolean;
}

/**
 * Opens the built deck from file:// with every other request blocked, counts the WebGL contexts
 * the page creates (`window.__webglContexts`) and records console errors and uncaught exceptions.
 */
export async function openDeck(page: Page, hash = "", options: OpenOptions = {}): Promise<Watch> {
  const watch: Watch = { requests: [], errors: [] };
  page.on("request", (request) => watch.requests.push(request.url()));
  page.on("console", (message) => {
    if (message.type() === "error") watch.errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => watch.errors.push(`uncaught: ${error.message}`));
  await page.route("**/*", (route) =>
    route.request().url().split("#")[0] === HTML_URL
      ? route.continue()
      : route.abort("internetdisconnected"),
  );
  await page.addInitScript((webgl: boolean) => {
    const contexts = new WeakSet<object>();
    const counter = window as unknown as { __webglContexts: number };
    counter.__webglContexts = 0;
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type.includes("webgl") && !webgl) return null;
      // biome-ignore lint/suspicious/noExplicitAny: forwards the browser's own overloads.
      const context = (original as any).call(this, type, ...rest);
      if (context && type.includes("webgl") && !contexts.has(context)) {
        contexts.add(context);
        counter.__webglContexts++;
      }
      return context;
    } as typeof original;
  }, options.webgl ?? true);
  await page.goto(HTML_URL + hash);
  await expect(page.locator("[data-slidebreeze-canvas] > [data-slide-index]")).toHaveCount(
    SLIDES.length,
  );
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  return watch;
}

/** The live slide (not an overview or print copy). */
export const slide = (page: Page, id: string): Locator =>
  page.locator(`[data-slidebreeze-canvas] > [data-slide="${id}"]`);

/** The live `<lab-scene>` of a slide. */
export const sceneOf = (page: Page, id: string): Locator => slide(page, id).locator("lab-scene");

export const contexts = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __webglContexts: number }).__webglContexts);

export const framesOf = (scene: Locator): Promise<number> =>
  scene.evaluate((element) => (element as unknown as { renderedFrames: number }).renderedFrames);

/** Colour counts of an image: drawn pixels, cobalt (adapter) pixels and distinct grey shades. */
export interface PixelStats {
  readonly drawn: number;
  readonly cobalt: number;
  readonly shades: number;
  readonly hash: string;
}

/**
 * Reads an image (a data: URL) in the page and counts its pixels inside `region` (CSS px of the
 * image): pixels that differ from `background`, cobalt pixels (blue well above red) and how many
 * distinct lit shades of grey appear (a flat billboard has very few).
 */
export async function pixelStats(
  page: Page,
  url: string,
  region?: { x: number; y: number; width: number; height: number },
  background: readonly [number, number, number] = [0xf5, 0xf7, 0xfb],
): Promise<PixelStats> {
  return page.evaluate(
    async ({ url, region, background }) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const box = region ?? { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
      const canvas = document.createElement("canvas");
      canvas.width = box.width;
      canvas.height = box.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("No 2D canvas.");
      context.drawImage(image, -box.x, -box.y);
      const data = context.getImageData(0, 0, box.width, box.height).data;
      let drawn = 0;
      let cobalt = 0;
      let hash = 0;
      const shades = new Set<number>();
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, a] = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0, data[i + 3] ?? 0];
        hash = (hash * 31 + r * 7 + g * 3 + b + a) >>> 0;
        if (a < 32) continue;
        const differs =
          Math.abs(r - background[0]) + Math.abs(g - background[1]) + Math.abs(b - background[2]) >
          24;
        if (!differs) continue;
        drawn++;
        if (b > 150 && b - r > 110 && r < 130) cobalt++;
        else if (Math.abs(b - r) < 60) shades.add((r >> 2) * 4096 + (g >> 2) * 64 + (b >> 2));
      }
      return { drawn, cobalt, shades: shades.size, hash: hash.toString(16) };
    },
    { url, region, background },
  );
}

/**
 * What the live canvas of a slide's scene shows on screen right now, read from a screenshot of the
 * page (as people see it), above the band where the Replay and Rotate buttons sit.
 */
export const canvasStats = async (page: Page, id: string): Promise<PixelStats> => {
  const box = await sceneOf(page, id).locator(":scope > canvas").boundingBox();
  if (!box) throw new Error(`The scene of ${id} has no canvas on screen.`);
  const shot = await page.screenshot({ clip: { ...box, height: box.height - 100 } });
  return pixelStats(page, `data:image/png;base64,${shot.toString("base64")}`);
};

/** Waits until nothing animates in the document (entrances and steps have landed). */
export const settled = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().length === 0);
