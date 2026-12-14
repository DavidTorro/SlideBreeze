import { expect, type Page, test } from "@playwright/test";
import { type BuiltDeck, buildDeck, deckState, hashOf, settle } from "./accessibility-helpers.ts";
import { expectSlideReady, HTML_URL } from "./single-html.ts";

/**
 * Accessibility of the final HTML in a real browser (a11y-performance S1–S4, S6; spec §18), with
 * the keyboard alone, on the showcase and on the accessibility fixture: start (a button) · links
 * (a link) · controls (a link, then a button). Both are opened from file://.
 */

/** Every position of the showcase, in order: its address after each →. */
const SHOWCASE_POSITIONS = [
  "#/1",
  "#/2",
  "#/2/1",
  "#/2/2",
  "#/2/3",
  "#/3",
  "#/3/1",
  "#/3/2",
  "#/4",
  "#/4/1",
  "#/4/2",
  "#/4/3",
  "#/5",
];

let fixture: BuiltDeck;

test.beforeAll(() => {
  fixture = buildDeck("accessibility", "accessibility");
});

test.afterAll(() => {
  fixture.remove();
});

async function openShowcase(page: Page, hash = ""): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(HTML_URL + hash);
  if (hash === "") await expectSlideReady(page);
  await settle(page);
}

async function openFixture(page: Page, hash = ""): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(fixture.url + hash);
  await expect(page.locator("[data-slide-index]")).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
}

/** What has the focus: a short description that names it. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return "body";
    if (element.hasAttribute("data-slidebreeze-canvas")) return "canvas";
    const slide = element.closest<HTMLElement>("[data-slide]")?.dataset.slide;
    return `${slide}: ${element.localName} "${element.textContent?.trim()}"`;
  });

test.describe("S1 — everything with the keyboard", () => {
  test("walks the showcase from start to end and back, opens the overview and chooses data", async ({
    page,
  }) => {
    await openShowcase(page);
    for (const hash of SHOWCASE_POSITIONS.slice(1)) {
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => hashOf(page)).toBe(hash);
    }
    for (const hash of SHOWCASE_POSITIONS.slice(0, -1).reverse()) {
      await page.keyboard.press("ArrowLeft");
      await expect.poll(() => hashOf(page)).toBe(hash);
    }

    await page.keyboard.press("h");
    const overview = page.locator("[data-slidebreeze-overview]");
    await expect(overview.getByRole("button")).toHaveCount(5);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(overview.getByRole("button", { name: /^3: / })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(overview).toHaveCount(0);
    await expect.poll(() => hashOf(page)).toBe("#/3");
    await expect(page.locator('[data-slide="data"]')).toBeVisible();

    await page.keyboard.press("f");
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    await page.keyboard.press("f");
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  });

  test("Tab reaches the link of a slide and Enter opens it", async ({ page, context }) => {
    await context.route("https://example.com/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "<title>Docs</title><h1>Docs</h1>" }),
    );
    await openFixture(page);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => hashOf(page)).toBe("#/3");
    await page.keyboard.press("Tab");
    expect(await focused(page)).toBe('controls: a "Open the docs"');
    await page.keyboard.press("Enter");
    await page.waitForURL("https://example.com/docs");
    await expect(page).toHaveTitle("Docs");
  });
});

test.describe("S2 — visible focus", () => {
  test("a button reached with Tab shows the default ring; clicked with the mouse, it does not", async ({
    page,
  }, testInfo) => {
    await openFixture(page);
    const button = page.getByRole("button", { name: "Press me" });
    const box = await button.boundingBox();
    if (!box) throw new Error("The button of the fixture is not on screen.");
    const clip = { x: box.x - 24, y: box.y - 24, width: box.width + 48, height: box.height + 48 };
    const ring = () =>
      button.evaluate((element) => {
        const style = getComputedStyle(element);
        return { style: style.outlineStyle, color: style.outlineColor, width: style.outlineWidth };
      });
    const unfocused = await page.screenshot({ clip });

    await page.keyboard.press("Tab");
    await expect(button).toBeFocused();
    // The theme's `text` color (#F1EFE8), 6 canvas px wide.
    expect(await ring()).toEqual({ style: "solid", color: "rgb(241, 239, 232)", width: "6px" });
    const keyboard = await page.screenshot({ clip });
    await testInfo.attach("focus-keyboard", { body: keyboard, contentType: "image/png" });
    expect(keyboard.equals(unfocused)).toBe(false);

    await button.evaluate((element) => element.blur());
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(button).toBeFocused();
    expect((await ring()).style).toBe("none");
    const mouse = await page.screenshot({ clip });
    await testInfo.attach("focus-mouse", { body: mouse, contentType: "image/png" });
    expect(mouse.equals(unfocused)).toBe(true);
    // A click on a control does not navigate.
    expect(await hashOf(page)).toBe("");
  });
});

test.describe("S3 — no focus traps", () => {
  test("leaving slide 2 from its link puts the focus on the canvas, and Tab goes to slide 3 only", async ({
    page,
  }) => {
    await openFixture(page, "#/2");
    await page.keyboard.press("Tab");
    expect(await focused(page)).toBe('links: a "Second slide link"');
    await page.keyboard.press("ArrowRight");
    expect(await focused(page)).toBe("canvas");
    // Right away, while slide 2 still fades out over slide 3.
    await page.keyboard.press("Tab");
    expect(await focused(page)).toBe('controls: a "Open the docs"');
    await page.keyboard.press("Shift+Tab");
    expect(await focused(page)).not.toMatch(/^links:/);
    await settle(page);

    // A real outside target proves escape without relying on browser-toolbar focus reporting.
    await page.evaluate(() => {
      const outside = document.createElement("a");
      outside.href = "#outside-presentation";
      outside.textContent = "Outside presentation";
      document.body.append(outside);
    });
    // Forward from the last control, the focus leaves the presentation.
    await page.locator('[data-slide="controls"] a').focus();
    await page.keyboard.press("Tab");
    expect(await focused(page)).toBe('controls: button "Another control"');
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Outside presentation", exact: true }),
    ).toBeFocused();
  });

  test("closing the overview gives the focus back where it was", async ({ page }) => {
    await openFixture(page, "#/3");
    await page.keyboard.press("Tab");
    await page.keyboard.press("h");
    await expect(page.locator("[data-slidebreeze-overview]")).toHaveCount(1);
    await page.keyboard.press("Escape");
    expect(await focused(page)).toBe('controls: a "Open the docs"');
  });
});

test.describe("S4 — semantics and a title per slide", () => {
  test('the current slide is a group "3 / 5" and the change is announced with its title, once', async ({
    page,
  }) => {
    await openShowcase(page, "#/2/3");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle("SlideBreeze showcase");
    await expect(page.getByRole("group", { name: "2 / 5" })).toBeVisible();

    await page.keyboard.press("ArrowRight");
    await expect(page.locator('[data-slide="data"]')).toMatchAriaSnapshot(`
      - group "3 / 5":
        - heading "Every move runs on one clock." [level=1]
    `);
    await expect(page.getByRole("status")).toMatchAriaSnapshot(
      '- status: "3 / 5: Every move runs on one clock."',
    );
    await settle(page);
    // Only the slide on screen is in the accessibility tree.
    await expect(page.getByRole("group", { name: /^\d \/ 5$/ })).toHaveCount(1);

    // Revealing and hiding steps announces nothing.
    const changes = await page.evaluate(async () => {
      const status = document.querySelector('[role="status"]') as HTMLElement;
      let count = 0;
      const observer = new MutationObserver((records) => {
        count += records.length;
      });
      observer.observe(status, { childList: true, characterData: true, subtree: true });
      for (const key of ["ArrowRight", "ArrowRight", "ArrowLeft"]) {
        dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
      }
      await new Promise((done) => requestAnimationFrame(done));
      observer.disconnect();
      return { count, hash: location.hash, text: status.textContent };
    });
    expect(changes).toEqual({
      count: 0,
      hash: "#/3/1",
      text: "3 / 5: Every move runs on one clock.",
    });
  });

  test("steps not revealed yet are not read", async ({ page }) => {
    await openShowcase(page, "#/2");
    const problem = page.getByRole("group", { name: "2 / 5" });
    const hiddenSteps = page.locator('[data-slide="problem"] [data-step]');
    await expect(hiddenSteps.first()).toBeHidden();
    const before = await problem.ariaSnapshot();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => problem.ariaSnapshot()).not.toBe(before);
  });
});

test.describe("S6 — animations never block", () => {
  test("ten fast → reach the same place as ten slow ones, with nothing left moving", async ({
    browser,
  }) => {
    const slow = await browser.newPage();
    await openShowcase(slow);
    for (let i = 0; i < 10; i++) {
      await slow.keyboard.press("ArrowRight");
      await settle(slow);
    }
    const slowState = await deckState(slow);
    const slowShot = await slow.locator("[data-slidebreeze-canvas]").screenshot();

    const fast = await browser.newPage();
    await openShowcase(fast);
    for (let i = 0; i < 10; i++) await fast.keyboard.press("ArrowRight");
    // Every press moved the deck at once, without waiting for an animation to end.
    expect(await deckState(fast)).toEqual(slowState);
    // Only what the last press started may still run: nothing piled up from the others.
    const running = await fast.evaluate(() =>
      document
        .getAnimations()
        .map((animation) => {
          const target = (animation.effect as KeyframeEffect).target as Element | null;
          return target?.closest<HTMLElement>("[data-slide]")?.dataset.slide;
        })
        .filter((slide) => slide !== "demo"),
    );
    expect(running).toEqual([]);
    await settle(fast);
    expect(await deckState(fast)).toEqual(slowState);
    expect(await fast.evaluate(() => document.getAnimations().length)).toBe(0);
    const fastShot = await fast.locator("[data-slidebreeze-canvas]").screenshot();
    expect(fastShot.equals(slowShot)).toBe(true);
    await slow.close();
    await fast.close();
  });

  test("the next slide can be read while its entrance still plays", async ({ page }) => {
    await openShowcase(page, "#/2/3");
    await page.keyboard.press("ArrowRight");
    const now = await page.evaluate(() => ({
      hash: location.hash,
      running: document.getAnimations().length,
    }));
    expect(now.hash).toBe("#/3");
    expect(now.running).toBeGreaterThan(0);
    await expect(
      page.getByRole("heading", { name: "Every move runs on one clock." }),
    ).toBeAttached();
  });

  test("with reduced motion, every transition and entrance is a 200 ms fade", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openShowcase(page, "#/2/3");
    await page.keyboard.press("ArrowRight");
    const animations = await page.evaluate(() =>
      document.getAnimations().map((animation) => {
        const effect = animation.effect as KeyframeEffect;
        const properties = effect
          .getKeyframes()
          .flatMap((frame) =>
            Object.keys(frame).filter(
              (key) => !["offset", "computedOffset", "easing", "composite"].includes(key),
            ),
          );
        return { duration: effect.getTiming().duration, properties: [...new Set(properties)] };
      }),
    );
    expect(animations.length).toBeGreaterThan(0);
    for (const animation of animations) {
      expect(animation).toEqual({ duration: 200, properties: ["opacity"] });
    }
  });
});
