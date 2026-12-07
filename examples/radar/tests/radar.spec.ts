import { expect, type Page, test } from "@playwright/test";
import {
  HTML_URL,
  hashOf,
  offline,
  openAt,
  POSITIONS,
  position,
  problems,
  SLIDES,
  settle,
} from "./deck.ts";

/**
 * The Radar example in its single HTML file, opened from file:// with the network blocked
 * (odd/tasks/reference-quality-mvp.md, T2): every position, the staged workflow path, the contextual
 * zoom, keyboard, overview and reduced motion.
 */

test.use({ viewport: { width: 1920, height: 1080 } });

/** Computed visibility of the first element matching a selector inside a slide. */
const visibility = (page: Page, slide: string, selector: string) =>
  page
    .locator(`[data-slide="${slide}"] ${selector}`)
    .first()
    .evaluate((element) => getComputedStyle(element).visibility);

test.describe("every position", () => {
  for (const [index, [id, title, steps]] of SLIDES.entries()) {
    for (let step = 0; step <= steps; step++) {
      test(`${id} at step ${step}: its title, no error, a screenshot`, async ({
        context,
        page,
      }, testInfo) => {
        const requests = await offline(context);
        const found = problems(page);
        await openAt(page, hashOf([index + 1, step]));
        expect(await position(page)).toEqual([index + 1, step]);
        const heading = page.locator(`[data-slide="${id}"] h1`);
        await expect(heading).toHaveCount(1);
        expect((await heading.textContent())?.replace(/\s+/g, " ").trim()).toBe(title);
        await page.screenshot({ path: testInfo.outputPath(`${id}@${step}.png`) });
        expect(found).toEqual([]);
        expect(requests.map((url) => url.split("#")[0])).toEqual([HTML_URL]);
      });
    }
  }
});

test("→ visits all positions and ← comes back, offline, with no errors", async ({
  context,
  page,
}) => {
  const requests = await offline(context);
  const found = problems(page);
  await openAt(page);
  expect(await position(page)).toEqual([1, 0]);
  for (const expected of POSITIONS.slice(1)) {
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => page.evaluate(() => location.hash)).toBe(hashOf(expected));
    await expect.poll(() => position(page)).toEqual(expected);
  }
  await settle(page);
  // The last step of the last slide goes nowhere.
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => location.hash)).toBe(hashOf(POSITIONS.at(-1) ?? [1, 0]));
  for (const expected of POSITIONS.slice(0, -1).reverse()) {
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => position(page)).toEqual(expected);
  }
  await settle(page);
  expect(found).toEqual([]);
  expect(requests).toEqual([HTML_URL]);
});

test.describe("the workflow slide", () => {
  test("is a described figure; step 1 draws the highlighted path, step 2 names the zones", async ({
    page,
  }) => {
    await openAt(page, "#/3");
    const figure = page.locator('[data-slide="workflow"] figure');
    await expect(figure.locator("figcaption")).toContainText("Illustrative");
    await expect(figure.getByRole("img")).toHaveAccessibleName(/schedule/i);
    await expect(figure.locator("[data-node]")).toHaveCount(7);
    expect(await visibility(page, "workflow", "[data-path]")).toBe("hidden");
    expect(await visibility(page, "workflow", "[data-zone]")).toBe("hidden");

    await page.keyboard.press("ArrowRight");
    await settle(page);
    expect(await visibility(page, "workflow", "[data-path]")).toBe("visible");
    expect(await visibility(page, "workflow", "[data-zone]")).toBe("hidden");
    await page.keyboard.press("ArrowRight");
    await settle(page);
    await expect(page.locator('[data-slide="workflow"] [data-zone]')).toHaveText([
      "Collect",
      "Reduce",
      "Write",
    ]);
  });
});

test.describe("the contextual zoom", () => {
  const zoom = (page: Page) => page.locator('[data-slide="zoom"] [data-zoom-layer]');
  /**
   * What covers the centre of a node of the focus slide's graph first, from the top: the veil or a
   * node (the frame, a border, is neither).
   */
  const onTop = (page: Page, node: string) =>
    page.locator(`[data-slide="focus"] [data-node="${node}"]`).evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      for (const hit of document.elementsFromPoint(x + width / 2, y + height / 2)) {
        if (hit.closest("[data-focus-veil]")) return "veil";
        const found = hit.closest("[data-node]");
        if (found) return found.getAttribute("data-node");
      }
      return "nothing";
    });

  test("the focus slide frames three nodes on step 1 and veils the rest, never them", async ({
    page,
  }) => {
    await openAt(page, "#/4");
    expect(await visibility(page, "focus", "[data-focus-veil]")).toBe("hidden");
    expect(await visibility(page, "focus", "[data-focus-frame]")).toBe("hidden");
    expect(await onTop(page, "email")).toBe("email");

    await page.keyboard.press("ArrowRight");
    await settle(page);
    expect(await visibility(page, "focus", "[data-focus-veil]")).toBe("visible");
    expect(await visibility(page, "focus", "[data-focus-frame]")).toBe("visible");
    for (const node of ["merge", "changes", "model"]) expect(await onTop(page, node)).toBe(node);
    for (const node of ["schedule", "sourceA", "sourceB", "email"]) {
      expect(await onTop(page, node)).toBe("veil");
    }
  });

  test("the zoom slide shows the three framed nodes at twice the size inside the stage", async ({
    page,
  }) => {
    await openAt(page, "#/5");
    const stage = await page.locator('[data-slide="zoom"] [data-stage]').boundingBox();
    expect(await zoom(page).boundingBox()).toEqual(stage);
    // The zoomed copy is laid out at twice the size (no transform that could overflow the page),
    // with the centre of the three framed nodes at the centre of the stage.
    const boxes = await zoom(page)
      .locator("[data-node]")
      .evaluateAll((all) =>
        all.map((node) => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return { id: node.getAttribute("data-node"), x, y, width, height };
        }),
      );
    const x = stage?.x ?? 0;
    const y = stage?.y ?? 0;
    expect(boxes).toEqual([
      { id: "merge", x: x + 28, y: y + 170, width: 472, height: 300 },
      { id: "changes", x: x + 612, y: y + 170, width: 472, height: 300 },
      { id: "model", x: x + 1196, y: y + 170, width: 472, height: 300 },
    ]);
    await expect(zoom(page).locator("[data-node]")).toHaveText([/Merge/, /Changes/, /Local model/]);
    expect(
      await zoom(page)
        .locator(".wf-label")
        .first()
        .evaluate((label) => getComputedStyle(label).fontSize),
    ).toBe("58px");
    expect(await visibility(page, "zoom", "[data-callout]")).toBe("hidden");
    await page.keyboard.press("ArrowRight");
    await settle(page);
    await expect(page.locator('[data-slide="zoom"] [data-callout]')).toHaveCount(3);
    expect(await visibility(page, "zoom", "[data-callout]")).toBe("visible");
  });

  test("entering forward grows the zoom out of the frame with transform only, and keeps its final state", async ({
    page,
  }) => {
    await openAt(page, "#/4/1");
    // The frame of the focus slide, in page pixels: where the zoom must start.
    const frame = await page.locator('[data-slide="focus"] [data-focus-frame]').boundingBox();
    await page.keyboard.press("ArrowRight");
    const start = await zoom(page).evaluate((layer) => {
      const animations = layer.getAnimations();
      const frames = animations.flatMap((animation) =>
        (animation.effect as KeyframeEffect)
          .getKeyframes()
          .map((keyframe) =>
            Object.keys(keyframe).filter(
              (key) => !["offset", "computedOffset", "easing", "composite"].includes(key),
            ),
          ),
      );
      for (const animation of animations) animation.pause();
      for (const animation of animations) animation.currentTime = 0;
      const nodes = [...layer.querySelectorAll("[data-node]")].map((node) =>
        node.getBoundingClientRect(),
      );
      return {
        frames,
        left: Math.min(...nodes.map((box) => box.left)),
        right: Math.max(...nodes.map((box) => box.right)),
      };
    });
    expect(start.frames.length).toBeGreaterThan(0);
    for (const keys of start.frames) {
      for (const key of keys) expect(["transform", "opacity", "filter"]).toContain(key);
    }
    // At its first frame the zoomed nodes sit inside the frame they were highlighted in.
    expect(start.left).toBeGreaterThan(frame?.x ?? 0);
    expect(start.right).toBeLessThan((frame?.x ?? 0) + (frame?.width ?? 0));
    await zoom(page).evaluate((layer) => {
      for (const animation of layer.getAnimations()) animation.play();
    });
    await settle(page);
    expect(
      await zoom(page).evaluate((layer) => {
        const style = getComputedStyle(layer);
        return [style.transform, style.opacity];
      }),
    ).toEqual(["none", "1"]);
    // Going back shows the focus slide complete, with its frame.
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => position(page)).toEqual([4, 1]);
  });
});

test("illustrative content is labelled as such where it appears", async ({ page }) => {
  for (const [hash, slide] of [
    ["#/2/2", "noise"],
    ["#/3/2", "workflow"],
    ["#/7/2", "prompt"],
  ] as const) {
    await openAt(page, hash);
    await expect(page.locator(`[data-slide="${slide}"] [data-illustrative]`)).toBeVisible();
    await expect(page.locator(`[data-slide="${slide}"] [data-illustrative]`)).toContainText(
      /illustrative/i,
    );
  }
});

test("the overview shows the nine slides grouped by section and opens the selection", async ({
  page,
}, testInfo) => {
  await openAt(page, "#/5/1");
  await page.keyboard.press("h");
  const overview = page.locator("[data-slidebreeze-overview]");
  await expect(overview.getByRole("button")).toHaveCount(SLIDES.length);
  await expect(overview.locator("[data-overview-group] > h2")).toHaveText([
    "Opening",
    "The problem",
    "The workflow",
    "Local AI",
    "Honest limits",
    "Closing",
  ]);
  await expect(overview.getByRole("button").nth(4)).toHaveAttribute("aria-current", "true");
  await settle(page);
  await page.screenshot({ path: testInfo.outputPath("overview.png") });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(overview).toHaveCount(0);
  await expect.poll(() => position(page)).toEqual([6, 0]);
});

test("with reduced motion, the whole deck goes by with short opacity fades only", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const properties = new Set<string>();
  const durations = new Set<number>();
  const collect = async () => {
    const seen = await page.evaluate(() =>
      document.getAnimations().map((animation) => ({
        duration: Number(animation.effect?.getTiming().duration),
        keys: ((animation.effect as KeyframeEffect).getKeyframes() as Keyframe[]).flatMap((frame) =>
          Object.keys(frame),
        ),
      })),
    );
    for (const { duration, keys } of seen) {
      durations.add(duration);
      for (const key of keys) properties.add(key);
    }
  };
  await page.goto(HTML_URL);
  await expect(page.locator("[data-slide-index]")).toHaveCount(SLIDES.length);
  await collect();
  for (const expected of POSITIONS.slice(1)) {
    await page.keyboard.press("ArrowRight");
    await collect();
    await expect.poll(() => position(page)).toEqual(expected);
  }
  const animated = [...properties].filter(
    (key) => !["offset", "computedOffset", "easing", "composite", "transformOrigin"].includes(key),
  );
  expect(animated).toEqual(["opacity"]);
  expect([...durations]).toEqual([200]);
});
