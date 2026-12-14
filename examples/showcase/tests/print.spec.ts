import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { PRINT_BRIDGE, type PrintOptions, type PrintPage } from "slidebreeze/internal";
import { layoutNotes, NOTES_CSS } from "../../../packages/slidebreeze/src/pdf/page.ts";
import {
  imageDifference,
  middleColor,
  pdfPageImages,
  pdfPageSizes,
  readPdf,
  squash,
  withoutDates,
} from "./pdf-helpers.ts";
import { HTML_URL } from "./single-html.ts";

/**
 * Print mode in the final HTML (spec §15, odd/tasks/print-styles.md): what Ctrl+P / Cmd+P gives
 * (Chromium prints the same way for `page.pdf()`, with `beforeprint` and `afterprint`), and the
 * entry `slidebreeze pdf` uses. On the showcase, plus a fixture with two videos.
 */

/** Slide ids in order and how many steps each one has. */
const SLIDES = [
  ["intro", 0],
  ["problem", 3],
  ["data", 2],
  ["demo", 3],
  ["closing", 0],
] as const;
/** A 1920×1080 px page, in points. */
const PAGE = { width: 1440, height: 810 };
/** Share of pixels a printed page may differ from the slide on screen: anti-aliasing only. */
const SAME_IMAGE = 0.001;

/** Prints like Ctrl+P does, at the page size the HTML asks for. */
const printPdf = (page: Page) => page.pdf({ preferCSSPageSize: true, printBackground: true });

/** Waits until fonts, images and every animation are done, so the page is still. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
  });
  await page.waitForFunction(() => document.getAnimations().length === 0);
}

/** Opens the showcase at a position, freshly loaded: it appears in its final state (§10.2). */
async function openAt(page: Page, hash: string): Promise<void> {
  await page.goto("about:blank");
  await page.goto(HTML_URL + hash);
  await expect(page.locator("[data-slidebreeze-canvas] > [data-slide-index]")).toHaveCount(
    SLIDES.length,
  );
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
  await settle(page);
}

/** The slide on screen at a position, without the progress bar the print leaves out (S3). */
async function onScreen(page: Page, slide: number, step: number): Promise<Buffer> {
  await openAt(page, `#/${slide}/${step}`);
  await page.addStyleTag({ content: "[data-slidebreeze-progress] { display: none !important; }" });
  return page.screenshot();
}

/** Asks for the print mode from outside, like `slidebreeze pdf`, and waits for it. */
const enterPrint = (page: Page, options: PrintOptions = {}): Promise<PrintPage[]> =>
  page.evaluate(
    ({ name, options }) =>
      (
        window as unknown as Record<
          string,
          { enter(options: PrintOptions): Promise<PrintPage[]> } | undefined
        >
      )[name]?.enter(options) ?? Promise.reject(new Error(`No ${name} on window.`)),
    { name: PRINT_BRIDGE, options },
  );

const exitPrint = (page: Page): Promise<void> =>
  page.evaluate((name) => {
    (window as unknown as Record<string, { exit(): void }>)[name]?.exit();
  }, PRINT_BRIDGE);

/** Each laid-out page, as the printer sees it. */
async function printedPages(page: Page): Promise<Buffer[]> {
  await page.emulateMedia({ media: "print" });
  const pages = page.locator("[data-slidebreeze-page]");
  const images: Buffer[] = [];
  for (let index = 0; index < (await pages.count()); index++) {
    images.push(await pages.nth(index).screenshot());
  }
  await page.emulateMedia({ media: null });
  return images;
}

/** The visible slide (from 1) and how many of its distinct steps can be seen. */
const position = (page: Page) =>
  page.evaluate(() => {
    const slides = [
      ...document.querySelectorAll<HTMLElement>("[data-slidebreeze-canvas] > [data-slide-index]"),
    ];
    const current = slides.find((slide) => !slide.hidden);
    const steps = new Set(
      [...(current?.querySelectorAll<HTMLElement>("[data-step]") ?? [])]
        .filter((element) => getComputedStyle(element).visibility !== "hidden")
        .map((element) => element.dataset.step),
    );
    return {
      hash: location.hash,
      slide: slides.indexOf(current as HTMLElement) + 1,
      steps: [...steps],
    };
  });

async function expectSameImage(browser: Browser, a: Buffer, b: Buffer, label: string) {
  expect(await imageDifference(browser, a, b), label).toBeLessThanOrEqual(SAME_IMAGE);
}

test.use({ viewport: { width: 1920, height: 1080 } });

test.describe("Ctrl+P on the showcase", () => {
  test("gives one 16:9 page of 1920×1080 px per slide (S1)", async ({ page }) => {
    await openAt(page, "#/1");
    const sizes = pdfPageSizes(await printPdf(page));
    expect(sizes).toEqual(Array.from({ length: SLIDES.length }, () => PAGE));
    // Printing leaves nothing behind.
    await expect(page.locator("[data-slidebreeze-print]")).toHaveCount(0);
  });

  test("fits complete slides and their right edge on narrower A4 paper (Safari S1-S2)", async ({
    page,
  }, testInfo) => {
    await openAt(page, "#/3/1");
    await page.evaluate(() => {
      document.querySelectorAll("[data-slide-index]").forEach((slide, index) => {
        const edge = document.createElement("div");
        edge.textContent = `RIGHT EDGE ${index + 1}`;
        edge.setAttribute("data-print-edge", "");
        edge.style.cssText =
          "position:absolute;right:0;bottom:0;width:240px;height:40px;background:#ff00ff;color:#000;font:24px sans-serif";
        slide.append(edge);
      });
    });
    // Reproduce a print system that substitutes A4 for the requested custom paper size.
    await page.addStyleTag({ content: "@page { size: A4 landscape; margin: 0; }" });
    const pdf = await printPdf(page);
    const pdfPath = testInfo.outputPath("a4-print.pdf");
    writeFileSync(pdfPath, pdf);
    await testInfo.attach("a4-print.pdf", { path: pdfPath, contentType: "application/pdf" });
    const printed = readPdf(pdf).pages;
    expect(printed).toHaveLength(SLIDES.length);
    for (const [index, sheet] of printed.entries()) {
      expect(sheet.width).toBeCloseTo(841.89, 0);
      expect(sheet.height).toBeCloseTo(595.276, 0);
      expect(squash(sheet.text)).toContain(`RIGHTEDGE${index + 1}`);
    }
    // Raster evidence: the sentinel must be painted, not merely present in PDF text streams.
    for (const [index, png] of pdfPageImages(pdf).entries()) {
      const imagePath = testInfo.outputPath(`a4-page-${index + 1}.png`);
      writeFileSync(imagePath, png);
      await testInfo.attach(`a4-page-${index + 1}.png`, {
        path: imagePath,
        contentType: "image/png",
      });
      const color = await page.evaluate(
        async (data) => {
          const bitmap = await createImageBitmap(await (await fetch(data)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
          context.drawImage(bitmap, 0, 0);
          // Inside the bottom-right sentinel of the width-fitted 16:9 slide, above its text.
          return [
            ...context.getImageData(bitmap.width - 4, Math.floor((bitmap.width * 9) / 16) - 3, 1, 1)
              .data,
          ];
        },
        `data:image/png;base64,${png.toString("base64")}`,
      );
      expect(color).toEqual([255, 0, 255, 255]);
    }
    await expect(page.locator("[data-slidebreeze-print]")).toHaveCount(0);
    expect(await position(page)).toEqual({ hash: "#/3/1", slide: 3, steps: ["1"] });

    // Layout proof independent of the screen viewport: constrain the actual print parent.
    await page.addStyleTag({
      content: "@media print { :has(>[data-slidebreeze-canvas]) { width:1122px!important } }",
    });
    await enterPrint(page);
    await page.emulateMedia({ media: "print" });
    const bounds = await page.locator("[data-slidebreeze-page]").evaluateAll((slides) =>
      slides.map((slide) => {
        const rect = slide.getBoundingClientRect();
        const edge = slide.querySelector("[data-print-edge]")?.getBoundingClientRect();
        return {
          width: rect.width,
          height: rect.height,
          right: edge?.right,
          bottom: edge?.bottom,
          x: rect.x,
          y: rect.y,
        };
      }),
    );
    for (const rect of bounds) {
      expect(rect.width).toBeCloseTo(1122, 0);
      expect(rect.height).toBeCloseTo((1122 * 9) / 16, 0);
      expect(rect.right).toBeLessThanOrEqual(rect.x + 1122);
      expect(rect.bottom).toBeLessThanOrEqual(rect.y + (1122 * 9) / 16 + 0.1);
    }
    await page.emulateMedia({ media: null });
    await exitPrint(page);
  });

  test("scales paint without reflowing descendants and reserves one fitted sheet per slide", async ({
    page,
  }) => {
    await openAt(page, "#/1");
    await enterPrint(page);
    await page.emulateMedia({ media: "print" });
    const geometry = () =>
      page.locator("[data-slidebreeze-page]").evaluateAll((slides) =>
        slides.map((slide) => {
          const rect = slide.getBoundingClientRect();
          const sheet = slide.parentElement?.getBoundingClientRect();
          return {
            width: rect.width,
            height: rect.height,
            layoutWidth: (slide as HTMLElement).offsetWidth,
            layoutHeight: (slide as HTMLElement).offsetHeight,
            sheetWidth: sheet?.width,
            sheetHeight: sheet?.height,
            descendants: [...slide.querySelectorAll("*")].map((element) => {
              const child = element.getBoundingClientRect();
              return [
                (child.x - rect.x) / rect.width,
                (child.y - rect.y) / rect.height,
                child.width / rect.width,
                child.height / rect.height,
              ];
            }),
          };
        }),
      );
    const full = await geometry();
    await page.addStyleTag({
      content: "@media print { :has(>[data-slidebreeze-canvas]) { width:1122px!important } }",
    });
    const fitted = await geometry();
    for (const [index, slide] of fitted.entries()) {
      expect(slide.width).toBeCloseTo(1122, 0);
      expect(slide.height).toBeCloseTo((1122 * 9) / 16, 0);
      expect(slide.layoutWidth).toBe(1920);
      expect(slide.layoutHeight).toBe(1080);
      expect(slide.sheetWidth).toBeCloseTo(slide.width, 0);
      expect(slide.sheetHeight).toBeCloseTo(slide.height, 0);
      const original = full[index]?.descendants ?? [];
      expect(slide.descendants).toHaveLength(original.length);
      for (const [child, bounds] of slide.descendants.entries()) {
        for (const [axis, value] of bounds.entries()) {
          expect(value, `slide ${index + 1}, descendant ${child}, axis ${axis}`).toBeCloseTo(
            original[child]?.[axis] as number,
            4,
          );
        }
      }
    }
    await page.emulateMedia({ media: null });
    await exitPrint(page);
  });

  test("fits direct original slides when beforeprint is unavailable", async ({ page }) => {
    await page.addInitScript(() => {
      window.addEventListener("beforeprint", (event) => event.stopImmediatePropagation());
    });
    await openAt(page, "#/3/1");
    await page.addStyleTag({ content: "@page { size: A4 landscape; margin: 0; }" });
    const printed = readPdf(await printPdf(page)).pages;
    expect(printed).toHaveLength(SLIDES.length);
    expect(squash(printed[3]?.text ?? "")).toContain("Aprojector");
    await expect(page.locator("[data-slidebreeze-print]")).toHaveCount(0);
    expect(await position(page)).toEqual({ hash: "#/3/1", slide: 3, steps: ["1"] });
  });

  test("each page is its slide on screen in its final state, also never visited (S1, S2)", async ({
    browser,
    page,
  }) => {
    const finals: Buffer[] = [];
    for (const [index, [, steps]] of SLIDES.entries()) {
      finals.push(await onScreen(page, index + 1, steps));
    }
    await openAt(page, "#/1");
    const printed = await enterPrint(page);
    expect(printed).toEqual(
      SLIDES.map(([id, steps], index) => ({ slide: index + 1, id, step: steps })),
    );
    const images = await printedPages(page);
    expect(images).toHaveLength(SLIDES.length);
    for (const [index, [id]] of SLIDES.entries()) {
      await expectSameImage(browser, images[index] as Buffer, finals[index] as Buffer, id);
    }
  });

  for (const retheme of [false, true]) {
    test(`closing glow uses print-compatible colors without changing its fade${retheme ? " after retheming" : ""}`, async ({
      browser,
      page,
    }) => {
      await openAt(page, "#/5/0");
      if (retheme) {
        await page.evaluate(() => {
          document.documentElement.style.setProperty("--color-accent", "#A06AD6");
          document.documentElement.style.setProperty("--color-warm", "#4C9FE8");
        });
      }
      await page.addStyleTag({
        content: "[data-slidebreeze-progress] { display: none !important; }",
      });
      const glow = page.locator('[data-slidebreeze-canvas] > [data-slide="closing"] .glow');
      const background = () =>
        glow.evaluate((element) => getComputedStyle(element).backgroundImage);
      const screenColors = await background();
      expect(screenColors).toContain("oklab");
      const screenPosition = await position(page);
      const screen = await page.screenshot();

      // Also cover native printing without beforeprint: the original slide gets the fallback.
      await page.emulateMedia({ media: "print" });
      const printPaint = (target: typeof glow) =>
        target.evaluate((element) => {
          const backgrounds = [null, "::before", "::after"].map(
            (pseudo) => getComputedStyle(element, pseudo).backgroundImage,
          );
          const context = document
            .createElement("canvas")
            .getContext("2d") as CanvasRenderingContext2D;
          const alphas = backgrounds.flatMap((image) =>
            (image.match(/color\([^)]*\)|rgba?\([^)]*\)/g) ?? []).map((color) => {
              context.clearRect(0, 0, 1, 1);
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              return context.getImageData(0, 0, 1, 1).data[3];
            }),
          );
          return { backgrounds, alphas };
        });
      const printColors = await printPaint(glow);
      await test.info().attach("closing-print-colors", {
        body: JSON.stringify(printColors),
        contentType: "application/json",
      });
      expect(printColors.backgrounds.join()).not.toContain("oklab");
      expect(printColors.backgrounds.join().match(/radial-gradient\(/g)).toHaveLength(3);
      expect(printColors.alphas).toEqual(Array(6).fill(255));
      await page.emulateMedia({ media: null });
      await enterPrint(page, { from: 5, to: 5 });
      await page.emulateMedia({ media: "print" });
      const printed = page.locator('[data-slidebreeze-page][data-slide="closing"]');
      expect(await printPaint(printed.locator(".glow"))).toEqual(printColors);
      await expectSameImage(browser, await printed.screenshot(), screen, "closing alpha fades");
      const [png] = pdfPageImages(await printPdf(page));
      const samples = await page.evaluate(
        async (url) => {
          const bitmap = await createImageBitmap(await (await fetch(url)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D;
          context.drawImage(bitmap, 0, 0);
          // Unobstructed glow centers and an unpainted corner, in slide coordinates.
          return [
            [307, 259],
            [1651, 194],
            [1536, 994],
            [10, 1050],
          ].map(([x, y]) =>
            [...context.getImageData(x as number, y as number, 1, 1).data].slice(0, 3),
          );
        },
        `data:image/png;base64,${(png as Buffer).toString("base64")}`,
      );
      // Single-hue alpha compositing over #14141F, not solid theme-color discs or black.
      const colors = [
        retheme ? [62, 46, 86] : [42, 75, 71],
        retheme ? [35, 56, 83] : [75, 58, 51],
        [48, 43, 90],
        [20, 20, 31],
      ];
      for (const [index, color] of colors.entries()) {
        for (const [channel, value] of color.entries()) {
          expect(Math.abs((samples[index]?.[channel] as number) - value)).toBeLessThanOrEqual(2);
        }
      }
      await page.emulateMedia({ media: null });
      await exitPrint(page);
      expect(await background()).toBe(screenColors);
      await expectSameImage(browser, await page.screenshot(), screen, "closing after print");
      expect(await position(page)).toEqual(screenPosition);
    });
  }

  test("data shows count, grow and draw at their end, printed from #/1/0 (S2)", async ({
    page,
  }) => {
    await openAt(page, "#/1/0");
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    const data = page.locator('[data-slidebreeze-page][data-slide="data"]');
    await expect(data.locator("dd")).toHaveText(["12", "4", "500 ms"]);
    const still = await data.evaluate((slide) => ({
      animations: document.getAnimations().length,
      steps: [...slide.querySelectorAll<HTMLElement>("[data-step]")].map(
        (element) => getComputedStyle(element).visibility,
      ),
      bars: [...slide.querySelectorAll('[data-animate="grow"] > *')].map(
        (element) => getComputedStyle(element).transform,
      ),
      strokes: [...slide.querySelectorAll('[data-step="2"] path')].map((path) => {
        const style = getComputedStyle(path);
        return [style.strokeDasharray, style.strokeDashoffset];
      }),
    }));
    expect(still).toEqual({
      animations: 0,
      steps: ["visible", "visible"],
      bars: ["none", "none", "none"],
      strokes: [
        ["4px, 12px", "0px"],
        ["none", "0px"],
      ],
    });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await expect(page.locator("[data-slidebreeze-print]")).toHaveCount(0);
  });

  test("printing during the opening entrance prints it finished (S2)", async ({
    browser,
    page,
  }) => {
    const final = await onScreen(page, 1, 0);
    await page.goto("about:blank");
    await page.goto(HTML_URL);
    await expect(page.locator('[data-slide="intro"] h1')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const running = await page.evaluate(() => {
      const before = document.getAnimations().length;
      window.dispatchEvent(new Event("beforeprint"));
      return { before, after: document.getAnimations().length };
    });
    expect(running.before).toBeGreaterThan(0);
    expect(running.after).toBe(0);
    const [intro] = await printedPages(page);
    await expectSameImage(browser, intro as Buffer, final, "intro");
  });

  test("leaves out the overview, the progress bar and the focus (S3)", async ({ page }) => {
    await openAt(page, "#/3/1");
    const plain = withoutDates(await printPdf(page));

    await page.keyboard.press("h");
    const overview = page.locator("[data-slidebreeze-overview]");
    await expect(overview.getByRole("button")).toHaveCount(SLIDES.length);
    await expect(overview.getByRole("button").nth(2)).toBeFocused();
    await expect(page.locator("[data-slidebreeze-progress]")).toHaveCount(1);
    const withOverview = await printPdf(page);
    expect(pdfPageSizes(withOverview)).toHaveLength(SLIDES.length);
    // The same PDF, byte for byte, as without the overview open.
    expect(withoutDates(withOverview)).toBe(plain);

    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await page.emulateMedia({ media: "print" });
    const hidden = await page.evaluate(() => ({
      overview: getComputedStyle(document.querySelector("[data-slidebreeze-overview]") as Element)
        .display,
      progress: getComputedStyle(document.querySelector("[data-slidebreeze-progress]") as Element)
        .display,
      thumbnails: document.querySelectorAll("[data-slidebreeze-page] [data-slidebreeze-thumbnail]")
        .length,
    }));
    expect(hidden).toEqual({ overview: "none", progress: "none", thumbnails: 0 });
    await page.emulateMedia({ media: null });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));

    // Emulated print media can blur a hidden control; real printing must restore it.
    await overview.getByRole("button").nth(2).focus();
    await printPdf(page);
    // Still open where it was after a real browser print.
    await expect(overview).toBeVisible();
    await expect(overview.getByRole("button").nth(2)).toBeFocused();
  });

  test("printing leaves the presentation where it was (S5)", async ({ page }) => {
    await openAt(page, "#/3/1");
    expect(pdfPageSizes(await printPdf(page))).toHaveLength(SLIDES.length);

    const after = await position(page);
    expect(after).toEqual({ hash: "#/3/1", slide: 3, steps: ["1"] });
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await expect(page.locator("[data-slidebreeze-print]")).toHaveCount(0);

    // And it plays on as before: → reveals step 2 with its animation.
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/3/2");
    expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);
  });

  test("makes no request (S8)", async ({ context, page }) => {
    const requests = await offline(context);
    await page.goto(HTML_URL);
    await expect(page.locator("[data-slide-index]")).toHaveCount(SLIDES.length);
    await settle(page);
    await printPdf(page);
    await enterPrint(page, { steps: true });
    await printPdf(page);
    expect(requests).toEqual([HTML_URL]);
  });
});

/** Blocks every request but the document itself and records them. */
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

test.describe("the entry for slidebreeze pdf", () => {
  test("prints slides 2 to 3 one page per step, from 0 to the last (S7)", async ({
    browser,
    page,
  }) => {
    const expected = [
      [2, 0],
      [2, 1],
      [2, 2],
      [2, 3],
      [3, 0],
      [3, 1],
      [3, 2],
    ] as const;
    const screens: Buffer[] = [];
    for (const [slide, step] of expected) screens.push(await onScreen(page, slide, step));

    await openAt(page, "#/1");
    const printed = await enterPrint(page, { from: 2, to: 3, steps: true });
    expect(printed).toEqual(
      expected.map(([slide, step]) => ({ slide, id: slide === 2 ? "problem" : "data", step })),
    );
    // The browser's print keeps the pages asked for until they are let go.
    expect(pdfPageSizes(await printPdf(page))).toEqual(expected.map(() => PAGE));
    const images = await printedPages(page);
    for (const [index, [slide, step]] of expected.entries()) {
      await expectSameImage(
        browser,
        images[index] as Buffer,
        screens[index] as Buffer,
        `#/${slide}/${step}`,
      );
    }

    await exitPrint(page);
    await expect(page.locator("[data-slidebreeze-print]")).toHaveCount(0);
    // Ctrl+P always prints every slide in its final state.
    expect(pdfPageSizes(await printPdf(page))).toHaveLength(SLIDES.length);
  });

  test("keeps notes pagination and slide text when notes replace the copied pages", async ({
    page,
  }) => {
    await openAt(page, "#/1");
    await enterPrint(page);
    expect(
      await page.evaluate(layoutNotes, {
        notes: SLIDES.map((_, index) => [`Print notes ${index + 1}`]),
        css: NOTES_CSS,
      }),
    ).toBe(SLIDES.length);
    const printed = readPdf(await printPdf(page)).pages;
    expect(printed).toHaveLength(SLIDES.length);
    for (const [index, sheet] of printed.entries()) {
      expect(sheet.width).toBeCloseTo(594.96, 1);
      expect(sheet.height).toBeCloseTo(841.92, 1);
      expect(squash(sheet.text)).toContain(`Printnotes${index + 1}`);
    }
    expect(squash(printed[3]?.text ?? "")).toContain("Aprojector");
    await exitPrint(page);
    await expect(page.locator("[data-slidebreeze-print]")).toHaveCount(0);
  });

  test("refuses a range outside the presentation", async ({ page }) => {
    await openAt(page, "#/1");
    await expect(enterPrint(page, { from: 4, to: 6 })).rejects.toThrow(
      "There is no slide range 4-6: the presentation has slides 1 to 5.",
    );
  });
});

/** Two videos: the same clip with a poster, and playing on its own without one. */
const VIDEO_FIXTURE = fileURLToPath(new URL("./fixtures/print", import.meta.url));
const VIDEO_URL = pathToFileURL(join(VIDEO_FIXTURE, "output", "print.html")).href;
/** The clip's first frame is red and the rest green; the poster is blue. */
const RED = [255, 0, 0];
const BLUE = [0, 0, 255];

test.describe("video", () => {
  test.beforeAll(() => {
    const cli = fileURLToPath(
      new URL("../../../packages/slidebreeze/src/cli/bin.ts", import.meta.url),
    );
    execFileSync(process.execPath, [cli, "build", VIDEO_FIXTURE], { stdio: "inherit" });
  });

  /** Colors are compared loosely: video frames are compressed. */
  const expectColor = (actual: number[], expected: number[]) => {
    for (const [channel, value] of expected.entries()) {
      expect(Math.abs((actual[channel] as number) - value)).toBeLessThan(48);
    }
  };

  test("prints as its poster, or else its first frame, never with controls (S4)", async ({
    browser,
    page,
  }) => {
    await page.goto(VIDEO_URL);
    await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
    // The second video is playing past its first frame.
    await page.evaluate(() => {
      const video = document.querySelector('video[data-print="frame"]') as HTMLVideoElement;
      video.muted = true;
      return video.play();
    });
    await page.waitForFunction(
      () =>
        (document.querySelector('video[data-print="frame"]') as HTMLVideoElement).currentTime > 0.3,
    );

    // Ctrl+P: both are images at once, before the browser lays out the pages.
    const atOnce = await page.evaluate(() => {
      window.dispatchEvent(new Event("beforeprint"));
      return [...document.querySelectorAll("[data-slidebreeze-page] [data-print]")].map(
        (element) => element.localName,
      );
    });
    expect(atOnce).toEqual(["img", "img"]);
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));

    await enterPrint(page);
    const page1 = page.locator("[data-slidebreeze-page]");
    await expect(page1.locator("video")).toHaveCount(0);
    await page.emulateMedia({ media: "print" });
    const poster = await page1.locator('img[data-print="poster"]').screenshot();
    const frame = await page1.locator('img[data-print="frame"]').screenshot();
    expectColor(await middleColor(browser, poster), BLUE);
    expectColor(await middleColor(browser, frame), RED);
    await page.emulateMedia({ media: null });

    expect(pdfPageSizes(await printPdf(page))).toEqual([PAGE]);
    // The video on screen kept playing.
    expect(
      await page.evaluate(
        () => (document.querySelector('video[data-print="frame"]') as HTMLVideoElement).paused,
      ),
    ).toBe(false);
  });
});
