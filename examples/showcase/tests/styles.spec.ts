import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { STYLES_FIXTURE } from "./build-html.ts";

/** Tailwind on the 1920 px canvas (spec §12), on the framework's styles fixture. */
const HTML_FILE = join(STYLES_FIXTURE, "output", "styles.html");
const FIXTURE_URL = pathToFileURL(HTML_FILE).href;

/** Computed styles of the element marked `data-measure="<name>"`. */
async function measure(page: Page, name: string) {
  return page.evaluate((name) => {
    const element = document.querySelector(`[data-measure="${name}"]`) as HTMLElement;
    const style = getComputedStyle(element);
    return {
      fontSize: style.fontSize,
      padding: style.paddingTop,
      gap: style.columnGap,
      background: style.backgroundColor,
      margin: style.marginTop,
      boxSizing: style.boxSizing,
      animationName: style.animationName,
    };
  }, name);
}

async function open(page: Page): Promise<void> {
  await page.goto(FIXTURE_URL);
  await expect(page.locator("[data-slide-index]")).toHaveCount(3);
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
}

test.describe("Tailwind scale ×2", () => {
  test("classes measure twice Tailwind's size; written values stay as they are", async ({
    page,
  }) => {
    await open(page);
    expect((await measure(page, "text-base")).fontSize).toBe("32px");
    expect((await measure(page, "text-8xl")).fontSize).toBe("192px");
    expect((await measure(page, "p-1")).padding).toBe("8px");
    expect((await measure(page, "gap-24")).gap).toBe("192px");
    expect((await measure(page, "arbitrary")).fontSize).toBe("40px");
  });
});

test.describe("variants that depend on the device", () => {
  test("md:, xl: and dark: change nothing, even in a big window in dark mode", async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 1440 });
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page);
    expect(await measure(page, "variants")).toMatchObject({
      fontSize: "32px",
      background: "rgba(0, 0, 0, 0)",
    });
  });

  test("they generate no CSS", () => {
    const html = readFileSync(HTML_FILE, "utf8");
    expect(html).not.toContain("md\\:");
    expect(html).not.toContain("xl\\:");
    expect(html).not.toContain("dark\\:");
  });
});

test.describe("minimal base", () => {
  test("titles and text without classes get a size; a class replaces it", async ({ page }) => {
    await open(page);
    expect((await measure(page, "h1")).fontSize).toBe("96px");
    expect((await measure(page, "h2")).fontSize).toBe("72px");
    expect((await measure(page, "h3")).fontSize).toBe("48px");
    expect((await measure(page, "p")).fontSize).toBe("32px");
    expect((await measure(page, "h1-class")).fontSize).toBe("32px");
  });

  test("Tailwind's reset: no default margins, border-box sizing", async ({ page }) => {
    await open(page);
    expect(await measure(page, "h1")).toMatchObject({ margin: "0px", boxSizing: "border-box" });
    expect(await measure(page, "p")).toMatchObject({ margin: "0px", boxSizing: "border-box" });
  });
});

test.describe("style.css of a slide", () => {
  test("two slides with a different .card rule do not affect each other", async ({ page }) => {
    await open(page);
    expect(await measure(page, "card-a")).toMatchObject({
      background: "rgb(255, 0, 0)",
      animationName: "slide-card-a--pulse",
    });
    expect(await measure(page, "card-b")).toMatchObject({
      background: "rgb(0, 0, 255)",
      animationName: "slide-card-b--pulse",
    });
  });
});

test.describe("styles/global.css", () => {
  test("a .badge made with @apply works in two slides", async ({ page }) => {
    await open(page);
    for (const name of ["badge-a", "badge-b"]) {
      expect(await measure(page, name)).toMatchObject({
        padding: "16px",
        background: "rgb(0, 0, 0)",
      });
    }
  });
});

test.describe("icons", () => {
  test("an icon is an inline SVG drawn in the text color, sized by Tailwind", async ({ page }) => {
    await open(page);
    const icon = await page.evaluate(() => {
      const svg = document.querySelector('[data-measure="icon"]') as SVGSVGElement;
      const path = svg.querySelector("path") as SVGPathElement;
      return {
        tag: svg.localName,
        width: getComputedStyle(svg).width,
        stroke: getComputedStyle(path).stroke,
        hidden: svg.getAttribute("aria-hidden"),
      };
    });
    expect(icon).toEqual({ tag: "svg", width: "96px", stroke: "rgb(255, 0, 0)", hidden: "true" });
  });
});
