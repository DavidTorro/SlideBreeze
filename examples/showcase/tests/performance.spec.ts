import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type BuiltDeck, buildDeck, hashOf, settle } from "./accessibility-helpers.ts";
import { expectSlideReady, HTML_URL } from "./single-html.ts";

/**
 * Performance of the final HTML in a real browser, with the thresholds the user approved
 * (a11y-performance S7–S9, L3): load, smoothness and weight.
 */

/** S7: the first slide is on screen, with its fonts, within this time of opening the file. */
const FIRST_SLIDE_MS = 1000;
/**
 * S9: the runtime's code in the final HTML, in bytes. v1 (odd/tasks/v1.md S11) raised it to the
 * measured 40,737 bytes of the one-slide `performance/runtime` deck plus 5 %, rounded down
 * (previously 27,097 at 62d7813 plus 20 %, 32,516). Recorded in the feature's Log.
 */
const RUNTIME_BUDGET = 42_773;

/**
 * Records, inside the page, when the first slide is mounted and shown, every font it uses has
 * loaded and the next frame has been drawn (`performance.now()`, from the start of navigation).
 */
const MEASURE_FIRST_SLIDE = () => {
  const target = window as unknown as {
    __firstSlide?: { at: number; fonts: number; parsed: number };
  };
  const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()));
  const wait = async (): Promise<void> => {
    for (;;) {
      const first = document.querySelector<HTMLElement>('[data-slide-index="0"]');
      if (first && !first.hidden) break;
      await frame();
    }
    // Layout asks for the fonts the slide uses; then they load and the slide is drawn with them.
    await frame();
    await document.fonts.ready;
    await frame();
    const at = performance.now();
    const fonts = [...document.fonts].filter((font) => font.status === "loaded").length;
    // When the HTML was parsed: the deck can only be on screen after it.
    const [navigation] = performance.getEntriesByType(
      "navigation",
    ) as PerformanceNavigationTiming[];
    target.__firstSlide = { at, fonts, parsed: navigation?.domInteractive ?? 0 };
  };
  void wait();
};

interface FirstSlide {
  readonly at: number;
  readonly fonts: number;
  readonly parsed: number;
}

async function firstSlide(page: Page, url: string): Promise<FirstSlide> {
  await page.addInitScript(MEASURE_FIRST_SLIDE);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url);
  const handle = await page.waitForFunction(
    () => (window as unknown as { __firstSlide?: unknown }).__firstSlide,
  );
  const measured = (await handle.jsonValue()) as FirstSlide;
  // A measure that means something: taken once the page was parsed and the fonts were in.
  expect(measured.parsed).toBeGreaterThan(0);
  expect(measured.at).toBeGreaterThanOrEqual(measured.parsed);
  expect(measured.fonts).toBeGreaterThan(0);
  return measured;
}

/** A deck of `count` slides like a real talk: a title, a list that appears in steps, a chart. */
function writeLargeDeck(root: string, count: number): void {
  const slides = Array.from({ length: count }, (_, index) => {
    const id = `slide-${String(index + 1).padStart(2, "0")}`;
    return {
      id,
      dir: `slides/${id}`,
      ...(index % 10 === 0 ? { section: `Part ${index / 10 + 1}` } : {}),
    };
  });
  writeFileSync(
    join(root, "presentation.json"),
    JSON.stringify({ id: "large", title: "Fifty slides", lang: "en", slides }, null, 2),
  );
  for (const [index, slide] of slides.entries()) {
    mkdirSync(join(root, slide.dir), { recursive: true });
    writeFileSync(
      join(root, slide.dir, "slide.tsx"),
      `import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section class="flex h-full flex-col gap-12 p-24">
    <h1 animate="fade-up">{text.title}</h1>
    <ul stagger={80} class="flex flex-col gap-4 text-2xl">
      {text.points.map((point) => (
        <li step={1}>{point}</li>
      ))}
    </ul>
    <div animate="grow" class="flex h-64 items-end gap-6">
      <div class="h-1/3 w-24 bg-current" />
      <div class="h-2/3 w-24 bg-current" />
      <div class="h-full w-24 bg-current" />
    </div>
    <p step={2} animate="count" class="text-6xl">{text.number}</p>
  </section>
));
`,
    );
    writeFileSync(
      join(root, slide.dir, "text.yaml"),
      `title: Slide number ${index + 1}\npoints:\n  - The first point\n  - A second point\n  - A third point\nnumber: "${(index + 1) * 1000}"\n`,
    );
  }
}

test.describe("S7 — load", () => {
  let large: BuiltDeck;

  test.beforeAll(() => {
    large = buildDeck(undefined, "large", (root) => writeLargeDeck(root, 50));
  });

  test.afterAll(() => {
    large.remove();
  });

  test(`the showcase shows its first slide with its fonts in under ${FIRST_SLIDE_MS} ms from file://`, async ({
    page,
  }, testInfo) => {
    const measured = await firstSlide(page, HTML_URL);
    await testInfo.attach("first-slide-showcase", {
      body: JSON.stringify(measured),
      contentType: "application/json",
    });
    expect(measured.fonts).toBeGreaterThan(0);
    expect(measured.at).toBeLessThan(FIRST_SLIDE_MS);
    await expectSlideReady(page);
  });

  test(`a deck of 50 slides shows its first slide with its fonts in under ${FIRST_SLIDE_MS} ms`, async ({
    page,
  }, testInfo) => {
    const measured = await firstSlide(page, large.url);
    await testInfo.attach("first-slide-50", {
      body: JSON.stringify(measured),
      contentType: "application/json",
    });
    await expect(page.locator("[data-slide-index]")).toHaveCount(50);
    await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
    expect(measured.fonts).toBeGreaterThan(0);
    expect(measured.at).toBeLessThan(FIRST_SLIDE_MS);
  });
});

test.describe("S8 — smooth animations", () => {
  /** Starts recording the long animation frames (over 50 ms) Chromium reports from now on. */
  const recordLongFrames = (page: Page) =>
    page.evaluate(() => {
      const target = window as unknown as { __longFrames: number[] };
      target.__longFrames = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) target.__longFrames.push(Math.round(entry.duration));
      }).observe({ type: "long-animation-frame" });
      return PerformanceObserver.supportedEntryTypes.includes("long-animation-frame");
    });
  const longFrames = (page: Page) =>
    page.evaluate(async () => {
      // Entries arrive after their frame: give the observer two more frames.
      for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done));
      return (window as unknown as { __longFrames: number[] }).__longFrames;
    });

  test("no frame takes over 50 ms while the showcase plays its entrances, steps and transitions", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(HTML_URL);
    await expectSlideReady(page);
    expect(await recordLongFrames(page)).toBe(true);
    // Every step and slide forward, each animation played to its end…
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("ArrowRight");
      await settle(page);
    }
    expect(await hashOf(page)).toBe("#/5");
    // …and the entrance of the first slide, jumping back to it.
    await page.evaluate(() => {
      location.hash = "#/1";
    });
    await expect
      .poll(() => page.evaluate(() => document.getAnimations().length))
      .toBeGreaterThan(0);
    await settle(page);
    const frames = await longFrames(page);
    await testInfo.attach("long-animation-frames", {
      body: JSON.stringify(frames),
      contentType: "application/json",
    });
    expect(frames).toEqual([]);
  });

  test("the recorder notices a frame that takes too long", async ({ page }) => {
    // Control for the test above: a busy frame of 120 ms shows up.
    await page.goto(HTML_URL);
    await expectSlideReady(page);
    expect(await recordLongFrames(page)).toBe(true);
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => {
            const end = performance.now() + 120;
            while (performance.now() < end) {
              // Busy on purpose.
            }
            done();
          }),
        ),
    );
    await expect.poll(() => longFrames(page)).toEqual([expect.any(Number)]);
    expect((await longFrames(page))[0]).toBeGreaterThan(50);
  });
});

test.describe("S9 — weight", () => {
  test(`the runtime's code in the final HTML stays within ${RUNTIME_BUDGET} bytes`, async () => {
    const deck = buildDeck("performance/runtime", "runtime");
    try {
      const html = deck.html();
      const scripts = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)];
      expect(scripts).toHaveLength(1);
      const bytes = Buffer.byteLength(scripts[0]?.[1] ?? "");
      await test.info().attach("runtime-bytes", { body: String(bytes), contentType: "text/plain" });
      expect(bytes).toBeGreaterThan(10_000);
      expect(bytes).toBeLessThanOrEqual(RUNTIME_BUDGET);
    } finally {
      deck.remove();
    }
  });
});
