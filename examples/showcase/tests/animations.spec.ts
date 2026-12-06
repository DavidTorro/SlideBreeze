import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { ANIMATIONS_FIXTURE } from "./build-html.ts";

/**
 * Animations in a real browser (spec §11), on the framework's animations fixture, opened from
 * file:// like the shared HTML: presets (every basic preset, a staggered list, a custom animation)
 * · steps (fade by default, pop; `slide` transition) · data (draw, count "+12.500" in `es`, grow,
 * grow-x; `zoom`) · end (`none`).
 */
const FIXTURE_URL = pathToFileURL(join(ANIMATIONS_FIXTURE, "output", "animations.html")).href;
/** Properties an animation may move (spec §11.3); `stroke-*` only for `draw` (§11.2). */
const CHEAP = ["opacity", "transform", "filter"];
const KEYFRAME_META = ["offset", "computedOffset", "easing", "composite", "transformOrigin"];

async function open(page: Page, hash = "", reduced = false): Promise<void> {
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(FIXTURE_URL + hash);
  await expect(page.locator("[data-slide-index]")).toHaveCount(4);
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
}

/** Pauses every running animation at `fraction` of its active time (after its own delay). */
async function pauseAt(page: Page, fraction: number): Promise<number> {
  const count = await page.evaluate((fraction) => {
    const animations = document.getAnimations();
    for (const animation of animations) {
      const { delay = 0, duration } = animation.effect?.getTiming() ?? {};
      animation.pause();
      animation.currentTime = Number(delay) + Number(duration) * fraction;
    }
    return animations.length;
  }, fraction);
  // Let `count` draw the frame for that time.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
  return count;
}

const finishAll = (page: Page) =>
  page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.finish();
  });

/** Every property any running animation moves, besides the keyframe metadata. */
const animatedProperties = (page: Page) =>
  page.evaluate(
    (meta) => [
      ...new Set(
        document
          .getAnimations()
          .flatMap((animation) =>
            ((animation.effect as KeyframeEffect).getKeyframes() as Keyframe[]).flatMap((frame) =>
              Object.keys(frame).filter((key) => !meta.includes(key)),
            ),
          ),
      ),
    ],
    KEYFRAME_META,
  );

const styleOf = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element);
      return { opacity: style.opacity, transform: style.transform, filter: style.filter };
    }),
  );

const visibleSlides = (page: Page) =>
  page
    .locator("[data-slidebreeze-canvas] > [data-slide-index]")
    .evaluateAll((slides) =>
      slides.filter((slide) => !(slide as HTMLElement).hidden).map((slide) => slide.dataset.slide),
    );

const runningCount = (page: Page) => page.evaluate(() => document.getAnimations().length);

test.describe("presets", () => {
  test("half-way each preset is in between; at the end it is exactly the design", async ({
    page,
  }) => {
    // The final state, without animations: opened at its address.
    await open(page, "#/1");
    expect(await runningCount(page)).toBe(0);
    const design = await styleOf(page, "[data-preset]");

    // Opened without an address, the first slide plays its entrance.
    await open(page);
    expect(await pauseAt(page, 0.5)).toBeGreaterThanOrEqual(8);
    expect(await animatedProperties(page)).toEqual(
      expect.arrayContaining(["opacity", "transform", "filter"]),
    );
    for (const property of await animatedProperties(page)) expect(CHEAP).toContain(property);
    const middle = await styleOf(page, "[data-preset]");
    middle.forEach((style, index) => {
      expect(style, `preset ${index} half-way`).not.toEqual(design[index]);
    });

    await finishAll(page);
    expect(await styleOf(page, "[data-preset]")).toEqual(design);
    expect(await runningCount(page)).toBe(0);
  });

  test("stagger starts three children at 0, 80 and 160 ms", async ({ page }) => {
    await open(page);
    const delays = await page
      .locator("[data-list] > li")
      .evaluateAll((items) =>
        items.map((item) => item.getAnimations()[0]?.effect?.getTiming().delay),
      );
    expect(delays).toEqual([0, 80, 160]);
    // The list itself stays visible: its animation went to its children.
    expect(await page.locator("[data-list]").evaluate((list) => list.getAnimations())).toEqual([]);
  });

  test("the custom animation turns into rotate and scale over 800 ms", async ({ page }) => {
    await open(page);
    const timing = await page
      .locator("[data-custom]")
      .evaluate((element) => element.getAnimations()[0]?.effect?.getTiming().duration);
    expect(timing).toBe(800);
    await pauseAt(page, 0);
    const [start] = await styleOf(page, "[data-custom]");
    expect(start?.opacity).toBe("0");
    expect(start?.transform).not.toBe("none");
  });

  test("a revealed step is never painted in its final state before it animates", async ({
    page,
  }) => {
    await open(page, "#/2");
    const firstFrame = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          document.dispatchEvent(
            new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
          );
          const step = document.querySelector("[data-step-one]") as HTMLElement;
          requestAnimationFrame(() => resolve(getComputedStyle(step).opacity));
        }),
    );
    expect(Number(firstFrame)).toBeLessThan(0.5);
    // A step without animate fades; the next one pops.
    expect(
      await page.locator("[data-step-one]").evaluate((element) => element.getAnimations().length),
    ).toBe(1);
  });
});

test.describe("data presets", () => {
  /** Enters the data slide going forward, with its `zoom` transition already over. */
  const enterData = async (page: Page): Promise<void> => {
    await open(page, "#/2/2");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/3");
    await page.evaluate(() => {
      for (const slide of document.querySelectorAll("[data-slide-index]")) {
        for (const animation of slide.getAnimations()) animation.finish();
      }
    });
  };

  test("draw: mid-way the line is partly drawn, and at the end it is the design", async ({
    page,
  }, testInfo) => {
    await open(page, "#/3");
    const design = await page.locator("[data-chart]").screenshot();

    await enterData(page);
    // The curve eases out: a third of the time already shows most of the motion.
    await pauseAt(page, 0.3);
    const dash = await page.locator("[data-chart] path").evaluate((path) => {
      const length = (path as SVGPathElement).getTotalLength();
      const offset = Number.parseFloat(getComputedStyle(path).strokeDashoffset);
      return offset / length;
    });
    expect(dash).toBeGreaterThan(0.02);
    expect(dash).toBeLessThan(0.98);
    // draw is the one preset that moves stroke-dashoffset (spec §11.2).
    expect(await animatedProperties(page)).toContain("strokeDashoffset");
    await page.screenshot({ path: testInfo.outputPath("data-mid-way.png") });

    await finishAll(page);
    const drawn = await page.locator("[data-chart]").screenshot();
    expect(drawn.equals(design)).toBe(true);
  });

  test("count: counts in the deck's language without changing its width", async ({ page }) => {
    await open(page, "#/3");
    const final = await page.locator("[data-count]").evaluate((element) => ({
      text: element.textContent,
      width: element.getBoundingClientRect().width,
    }));
    expect(final.text).toBe("+12.500");

    await enterData(page);
    const samples: { text: string; width: number }[] = [];
    for (const fraction of [0, 0.1, 0.3, 0.5, 0.7, 0.9]) {
      await pauseAt(page, fraction);
      samples.push(
        await page.locator("[data-count]").evaluate((element) => {
          const live = element.querySelector("span > span:last-child") ?? element;
          return {
            text: live.textContent ?? "",
            width: element.getBoundingClientRect().width,
          };
        }),
      );
    }
    expect(samples[0]?.text).toBe("+0");
    for (const sample of samples) {
      expect(sample.text).toMatch(/^\+\d{1,2}(\.\d{3})?$|^\+\d{1,3}$/);
      expect(sample.width).toBeCloseTo(final.width, 1);
    }
    expect(new Set(samples.map((sample) => sample.text)).size).toBeGreaterThan(3);
    await finishAll(page);
    await expect(page.locator("[data-count]")).toHaveText("+12.500");
  });

  test("grow: half-way the bar keeps its base and is shorter; grow-x keeps its left edge", async ({
    page,
  }) => {
    await open(page, "#/3");
    const box = (selector: string) =>
      page.locator(selector).evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, bottom: rect.bottom, width: rect.width, height: rect.height };
      });
    const bar = await box("[data-bar] > div:last-child");
    const barX = await box("[data-bar-x]");

    await enterData(page);
    await pauseAt(page, 0.5);
    const middle = await box("[data-bar] > div:last-child");
    const middleX = await box("[data-bar-x]");
    expect(middle.bottom).toBeCloseTo(bar.bottom, 0);
    expect(middle.height).toBeLessThan(bar.height);
    expect(middle.height).toBeGreaterThan(0);
    expect(middleX.left).toBeCloseTo(barX.left, 0);
    expect(middleX.width).toBeLessThan(barX.width);
  });
});

test.describe("transitions between slides", () => {
  for (const [name, from, keys] of [
    ["fade (going back to the first slide)", "#/2", ["ArrowLeft"]],
    ["slide", "#/1", ["ArrowRight"]],
    ["slide going back", "#/3", ["ArrowLeft"]],
    ["zoom", "#/2/2", ["ArrowRight"]],
  ] as const) {
    test(`${name} shows both slides mid-way and ends with one`, async ({ page }, testInfo) => {
      await open(page, from);
      for (const key of keys) await page.keyboard.press(key);
      await pauseAt(page, 0.3);
      expect(await visibleSlides(page)).toHaveLength(2);
      const slideAnimations = await page
        .locator("[data-slide-index]")
        .evaluateAll((slides) => slides.flatMap((slide) => slide.getAnimations()).length);
      expect(slideAnimations).toBe(2);
      for (const property of await animatedProperties(page)) {
        expect([...CHEAP, "strokeDashoffset", "strokeDasharray"]).toContain(property);
      }
      await page.screenshot({
        path: testInfo.outputPath(`transition-${name.replace(/\W+/g, "-")}.png`),
      });
      await finishAll(page);
      await expect.poll(() => visibleSlides(page)).toHaveLength(1);
    });
  }

  test("none changes slide at once", async ({ page }) => {
    await open(page, "#/3");
    await page.keyboard.press("ArrowRight");
    expect(await visibleSlides(page)).toEqual(["end"]);
    expect(await runningCount(page)).toBe(0);
  });
});

test.describe("automatic behavior", () => {
  test("pressing → ten times lands on the right place with nothing half-animated", async ({
    page,
  }) => {
    await open(page);
    for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/4");
    await expect.poll(() => runningCount(page), { timeout: 2000 }).toBe(0);
    expect(await visibleSlides(page)).toEqual(["end"]);
    expect(await styleOf(page, "[data-slide='end'] h1")).toEqual([
      { opacity: "1", transform: "none", filter: "none" },
    ]);
  });

  test("going back shows the slide complete without animating it", async ({ page }) => {
    await open(page, "#/3");
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/2/2");
    const inside = await page
      .locator("[data-slide='steps'] *")
      .evaluateAll((elements) => elements.flatMap((element) => element.getAnimations()).length);
    expect(inside).toBe(0);
    await expect(page.locator("[data-step-two]")).toBeVisible();
  });

  test("after a walk through the presentation nothing is left running", async ({ page }) => {
    await open(page);
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(150);
    }
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(150);
    }
    await expect.poll(() => runningCount(page), { timeout: 3000 }).toBe(0);
    expect(await visibleSlides(page)).toEqual(["presets"]);
  });
});

test.describe("reduced motion", () => {
  test("everything is a short fade without transform or filter, and count shows its value", async ({
    page,
  }) => {
    await open(page, "", true);
    const seen = new Set<string>();
    const durations = new Set<number>();
    const collect = async () => {
      for (const property of await animatedProperties(page)) seen.add(property);
      for (const duration of await page.evaluate(() =>
        document.getAnimations().map((animation) => Number(animation.effect?.getTiming().duration)),
      ))
        durations.add(duration);
    };
    await collect();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("ArrowRight");
      await collect();
    }
    // On the data slide: the count is already final.
    await expect(page.locator("[data-count]")).toHaveText("+12.500");
    await page.keyboard.press("ArrowLeft");
    await collect();
    expect([...seen]).toEqual(["opacity"]);
    expect([...durations]).toEqual([200]);
  });
});
