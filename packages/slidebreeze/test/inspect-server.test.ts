// @vitest-environment node
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { afterEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { slideImage } from "../src/inspect/image.ts";
import { startInspect } from "../src/inspect/server.ts";
import { copyFixture } from "./cli-helpers.ts";

const roots: string[] = [];
const servers: Awaited<ReturnType<typeof startInspect>>[] = [];
const initial =
  "# Deck comment\ntitle: Keep # inline comment\nworkflow_screenshot: # image comment\n  file: capture.svg # filename comment\n  alt: Keep this\nnotes: |\n  Keep notes\n";
const sample = {
  crop: [10, 10, 180, 130],
  zoom_target: [20, 20, 40, 30],
  hotspots: [{ x: 45, y: 31, label: "Schedule" }],
  groups: [{ box: [34, 20, 48, 32], label: "Read" }],
};
async function setup(standalone = false) {
  const root = copyFixture("deck");
  roots.push(root);
  const yaml = join(root, "slides/01-intro/text.yaml");
  const image = join(root, "slides/01-intro/capture.svg");
  writeFileSync(
    image,
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"><rect width="200" height="150" fill="red"/></svg>',
  );
  writeFileSync(yaml, initial);
  const output: string[] = [];
  const target = standalone
    ? { image, key: "image" }
    : slideImage(root, "intro", "workflow_screenshot");
  const server = await startInspect(target, { open: false, log: (text) => output.push(text) });
  servers.push(server);
  const post = (body: unknown, origin?: string) =>
    fetch(`${server.url}action`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}) },
      body: JSON.stringify(body),
    });
  return { root, yaml, image, output, server, post };
}
afterEach(async () => {
  for (const server of servers.splice(0)) await server.close();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("inspect server", () => {
  it("copies S5 data only to the terminal, then saves preserving comments and later edits", async () => {
    const { yaml, post, output } = await setup();
    const copied = await post({ action: "copy", coordinates: sample });
    expect(copied.status).toBe(200);
    expect(await copied.text()).toBe("YAML printed in the terminal.");
    expect(output).toHaveLength(1);
    expect(parse(output[0] ?? "")).toEqual({
      workflow_screenshot: { file: "capture.svg", ...sample },
    });
    expect(output[0]).toContain("crop: [ 10, 10, 180, 130 ]");
    expect(readFileSync(yaml, "utf8")).toBe(initial);
    writeFileSync(yaml, `${initial}later: Keep this too # later comment\n`);
    const saved = await post({ action: "save", coordinates: sample });
    expect(saved.status).toBe(200);
    expect(await saved.text()).toBe("Saved coordinates to text.yaml.");
    const result = readFileSync(yaml, "utf8");
    expect(parse(result)).toEqual({
      ...parse(initial),
      later: "Keep this too",
      workflow_screenshot: { file: "capture.svg", alt: "Keep this", ...sample },
    });
    for (const comment of [
      "# Deck comment",
      "# inline comment",
      "# image comment",
      "# filename comment",
      "# later comment",
    ]) {
      expect(result).toContain(comment);
    }
    expect(output).toHaveLength(1);
  });

  it.each([
    { ...sample, crop: [-1, 0, 100, 100] },
    { ...sample, zoom_target: [0, 0, 20, 20] },
    { ...sample, zoom_target: sample.crop },
    { ...sample, hotspots: [{ x: 200, y: 30, label: "Off image" }] },
    { ...sample, groups: Array.from({ length: 9 }, () => sample.groups[0]) },
    { ...sample, groups: [{ box: [0, 0, 400, 400], label: "Off image" }] },
  ])("rejects invalid annotations without changing data or printing", async (coordinates) => {
    const { yaml, post, output } = await setup();
    const result = await post({ action: "save", coordinates });
    expect(result.status).toBe(400);
    expect(await result.text()).toMatch(/Invalid coordinates|inside|smaller/);
    expect(readFileSync(yaml, "utf8")).toBe(initial);
    expect(output).toEqual([]);
  });

  it("accepts eight groups and full-image boundaries; clearing removes an old zoom target", async () => {
    const { yaml, post } = await setup();
    await post({ action: "save", coordinates: sample });
    const next = {
      crop: [0, 0, 200, 150],
      hotspots: [{ x: 0, y: 149, label: "Edge" }],
      groups: Array.from({ length: 8 }, (_, i) => ({
        box: [0, 0, 200, 150],
        label: `Group ${i}`,
      })),
    };
    expect((await post({ action: "save", coordinates: next })).status).toBe(200);
    expect(parse(readFileSync(yaml, "utf8")).workflow_screenshot).toEqual({
      file: "capture.svg",
      alt: "Keep this",
      ...next,
    });
  });

  it("serves no other files and rejects cross-origin writes and stale targets", async () => {
    const { yaml, post, server, output } = await setup();
    expect((await fetch(new URL("/text.yaml", server.url))).status).toBe(404);
    expect((await fetch(`${server.url}../text.yaml`)).status).toBe(404);
    expect(
      (await post({ action: "save", coordinates: sample }, "https://example.com")).status,
    ).toBe(403);
    expect(readFileSync(yaml, "utf8")).toBe(initial);
    writeFileSync(yaml, initial.replace("capture.svg", "different.svg"));
    const before = readFileSync(yaml, "utf8");
    const result = await post({ action: "save", coordinates: sample });
    expect(result.status).toBe(400);
    expect(await result.text()).toContain("image key changed");
    expect(readFileSync(yaml, "utf8")).toBe(before);
    expect(output).toEqual([]);
  });

  it("standalone paths allow copy but explain why there is no YAML save target", async () => {
    const { post, output, yaml } = await setup(true);
    expect((await post({ action: "copy", coordinates: sample })).status).toBe(200);
    expect(parse(output[0] ?? "")).toEqual({ image: { file: "capture.svg", ...sample } });
    const saved = await post({ action: "save", coordinates: sample });
    expect(saved.status).toBe(400);
    expect(await saved.text()).toContain("Use inspect <slide-id>");
    expect(readFileSync(yaml, "utf8")).toBe(initial);
  });

  it("browser draws annotations with C copy and S save", async () => {
    const { server, yaml, output } = await setup();
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
      await page.goto(server.url);
      await page.locator("img").evaluate((image: HTMLImageElement) => image.decode());
      expect(
        await page
          .locator("img")
          .evaluate((image: HTMLImageElement) => [
            image.clientWidth,
            image.clientHeight,
            image.naturalWidth,
            image.naturalHeight,
          ]),
      ).toEqual([200, 150, 200, 150]);
      const overlay = await page.locator("#overlay").boundingBox();
      if (!overlay) throw new Error("Missing SVG overlay");
      const drag = async (x: number, y: number, w: number, h: number) => {
        await page.mouse.move(overlay.x + x, overlay.y + y);
        await page.mouse.down();
        await page.mouse.move(overlay.x + x + w, overlay.y + y + h);
        await page.mouse.up();
      };
      await drag(10, 10, 180, 130);
      await page.selectOption("#tool", "zoom_target");
      await drag(20, 20, 40, 30);
      await page.selectOption("#tool", "hotspot");
      await page.fill("#label", "Schedule");
      await page.mouse.click(overlay.x + 45, overlay.y + 31);
      await page.selectOption("#tool", "group");
      for (let i = 0; i < 9; i++) {
        await page.fill("#label", `Group ${i}`);
        await drag(34, 20, 48, 32);
      }
      expect(await page.locator('rect[data-kind="group"]').count()).toBe(8);
      expect(await page.locator("circle").count()).toBe(1);
      expect(await page.locator("text").allTextContents()).toEqual([
        "Schedule",
        ...Array.from({ length: 8 }, (_, i) => `Group ${i}`),
      ]);
      // Do not steal C/S while editing labels; keyboard commands work when focus leaves inputs.
      await page.locator("#copy").focus();
      const copied = page.waitForResponse((response) => response.url().endsWith("/action"));
      await page.keyboard.press("c");
      expect((await copied).status()).toBe(200);
      expect(output).toHaveLength(1);
      expect(readFileSync(yaml, "utf8")).toBe(initial);
      const saved = page.waitForResponse((response) => response.url().endsWith("/action"));
      await page.keyboard.press("s");
      expect((await saved).status()).toBe(200);
      expect(parse(readFileSync(yaml, "utf8")).workflow_screenshot).toMatchObject({
        crop: sample.crop,
        zoom_target: sample.zoom_target,
        hotspots: sample.hotspots,
      });
    } finally {
      await browser.close();
    }
  }, 30_000);
});
