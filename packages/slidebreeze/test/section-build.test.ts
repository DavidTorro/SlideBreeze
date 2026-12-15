// @vitest-environment node
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, expect, it } from "vitest";
import { buildHtml } from "../src/build/build-html.ts";
import { BUNDLED_FONTS_DIR } from "../src/build/fonts.ts";
import { loadPresentation, playbackSlides } from "../src/build/project.ts";
import { entryCode } from "../src/build/vite-plugin.ts";
import { launchChromium } from "../src/check/chromium.ts";
import { copyFixture } from "./cli-helpers.ts";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});
function project() {
  const root = copyFixture("deck");
  roots.push(root);
  mkdirSync(join(root, "assets/fonts"), { recursive: true });
  copyFileSync(
    join(BUNDLED_FONTS_DIR, "inter-latin-400-normal.woff2"),
    join(root, "assets/fonts/DarkFont-400.woff2"),
  );
  const file = join(root, "presentation.json");
  const data = JSON.parse(readFileSync(file, "utf8"));
  data.theme = {
    colors: { bg: "#ffffff", text: "#111111" },
    letterbox: "#dddddd",
    dark: {
      colors: { bg: "#111111", text: "#ffffff" },
      fonts: { body: "DarkFont" },
      letterbox: "#010203",
    },
  };
  data.sections = [{ title: "Chapter", slides: ["intro"] }];
  data.showSectionProgress = true;
  data.sectionBreak = "pause";
  writeFileSync(file, JSON.stringify(data));
  return root;
}
it("shares generated playback IDs and transition order with the entry, including HMR mapping", () => {
  const presentation = loadPresentation(project());
  expect(playbackSlides(presentation).map((slide) => slide.id)).toEqual(["section-1", "intro"]);
  const code = entryCode(presentation, true);
  expect(code).toContain('"sections":[{"title":"Chapter","slides":["intro"]}]');
  expect(code).toContain('"transitions":["fade","fade"]');
  expect(code).toContain('"showSectionProgress":true');
  expect(code).toContain('"sectionBreak":"pause"');
  expect(code).toContain("const playbackIndexes = [1]");
  expect(code).toContain("player.update(playbackIndexes[index]");
});
it("exports an offline toggle with dark fonts/bands, print-safe controls and working opt-outs", async () => {
  const root = project();
  const browser = await launchChromium();
  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const requests: string[] = [];
    await context.route("**/*", (route) => {
      if (route.request().url().startsWith("file:")) return route.continue();
      requests.push(route.request().url());
      return route.abort();
    });
    const built = await buildHtml(root);
    const page = await context.newPage();
    await page.goto(pathToFileURL(built.file).href);
    const toggle = page.locator("[data-slidebreeze-theme-toggle]");
    await toggle.waitFor();
    expect(await toggle.getAttribute("aria-pressed")).toBe("false");
    await page.keyboard.press("t");
    expect(await toggle.getAttribute("aria-pressed")).toBe("true");
    expect(
      await page.evaluate(
        () =>
          getComputedStyle(document.getElementById("slidebreeze") as HTMLElement).backgroundColor,
      ),
    ).toBe("rgb(1, 2, 3)");
    expect(
      await page.evaluate(
        () =>
          getComputedStyle(document.querySelector("[data-slidebreeze-canvas]") as HTMLElement)
            .fontFamily,
      ),
    ).toContain("DarkFont");
    expect(built.html).toMatch(/@font-face\s*\{\s*font-family:\s*"DarkFont"/);
    await page.reload();
    await toggle.waitFor();
    expect(await toggle.getAttribute("aria-pressed")).toBe("true");
    await page.keyboard.press("h");
    expect(await page.locator("[data-slidebreeze-overview] button").count()).toBe(2);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");
    expect(new URL(page.url()).hash).toBe("#/2");
    await page.emulateMedia({ media: "print" });
    expect(await toggle.isVisible()).toBe(false);
    await page.close();
    const disabled = await buildHtml(root, { index: false, toggle: false });
    const other = await context.newPage();
    await other.goto(pathToFileURL(disabled.file).href);
    await other.locator("[data-slide-index]").first().waitFor({ state: "attached" });
    await other.keyboard.press("h");
    await other.keyboard.press("t");
    expect(
      await other.locator("[data-slidebreeze-overview], [data-slidebreeze-theme-toggle]").count(),
    ).toBe(0);
    expect(await other.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(
      false,
    );
    expect(requests).toEqual([]);
  } finally {
    await browser.close();
  }
}, 60_000);
