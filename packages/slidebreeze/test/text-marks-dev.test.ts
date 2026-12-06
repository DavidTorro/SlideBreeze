// @vitest-environment node
import { chromium } from "playwright-core";
import { describe, expect, it } from "vitest";
import { startDevServer } from "../src/build/dev-server.ts";
import { loadPresentation } from "../src/build/project.ts";
import { entryCode } from "../src/build/vite-plugin.ts";
import { SHOWCASE } from "./check-helpers.ts";

describe("text marks in dev and in the final HTML (spec §14.2)", () => {
  it("are asked for by the dev entry only, never by the final HTML", () => {
    const presentation = loadPresentation(SHOWCASE);
    expect(entryCode(presentation, true)).toContain('"marks":true');
    expect(entryCode(presentation, false)).not.toContain("marks");
  });

  it("in dev, the showcase title carries its file and key", async () => {
    const server = await startDevServer(SHOWCASE, { port: 0, quiet: true });
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(server.resolvedUrls?.local[0] ?? "");
      const title = page.locator('[data-slide="intro"] h1');
      await expect.poll(() => title.getAttribute("data-slidebreeze-key")).toBe("title");
      expect(await title.getAttribute("data-slidebreeze-file")).toBe("slides/01-intro/text.yaml");
    } finally {
      await browser.close();
      await server.close();
    }
  }, 60_000);
});
