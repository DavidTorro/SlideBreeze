import { expect, type Page, test } from "@playwright/test";
import { expectSlideReady, HTML_URL } from "./single-html.ts";

/** What the showcase theme paints, read from the computed styles of the first slide. */
async function themeStyles(page: Page) {
  await expectSlideReady(page);
  return page.evaluate(() => {
    const canvas = document.querySelector("[data-slidebreeze-canvas]") as HTMLElement;
    const style = (selector: string) =>
      getComputedStyle(canvas.querySelector(`[data-slide="intro"] ${selector}`) as HTMLElement);
    return {
      canvasBackground: getComputedStyle(canvas).backgroundColor,
      canvasFont: getComputedStyle(canvas).fontFamily,
      sectionBackground: style("section").backgroundColor,
      sectionColor: style("section").color,
      titleFont: style("h1").fontFamily,
      subtitleColor: style("h1 + p").color,
    };
  });
}

// presentation.json: bg #14141F, text #F1EFE8, muted #B4B2A9, heading Fraunces, body Inter.
const expected = {
  canvasBackground: "rgb(20, 20, 31)",
  canvasFont: "Inter",
  sectionBackground: "rgb(20, 20, 31)",
  sectionColor: "rgb(241, 239, 232)",
  titleFont: "Fraunces",
  subtitleColor: "rgb(180, 178, 169)",
};

test.describe("theme classes paint the values of presentation.json", () => {
  test("in dev", async ({ page }) => {
    await page.goto("/");
    expect(await themeStyles(page)).toEqual(expected);
  });

  test("in the single HTML file", async ({ page }) => {
    await page.goto(HTML_URL);
    expect(await themeStyles(page)).toEqual(expected);
  });
});
