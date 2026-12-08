import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { readPdf, squash } from "../../../packages/slidebreeze/test/pdf-reader.ts";
import { CLI, DECK } from "./build-html.ts";

const HTML = pathToFileURL(
  fileURLToPath(new URL("../output/feature-tour.html", import.meta.url)),
).href;
const manifest = JSON.parse(
  readFileSync(new URL("../presentation.json", import.meta.url), "utf8"),
) as { slides: { id: string }[] };
const live = (page: Page, id: string) =>
  page.locator(`[data-slidebreeze-canvas] > [data-slide="${id}"]`);

async function open(page: Page, hash = "") {
  const errors: string[] = [];
  const network: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("request", (request) => {
    if (/^(https?:|wss?:)/.test(request.url())) network.push(request.url());
  });
  await page.route("**/*", (route) =>
    route.request().url().split("#")[0] === HTML
      ? route.continue()
      : route.abort("internetdisconnected"),
  );
  await page.goto(HTML + hash);
  await expect(page.locator("[data-slidebreeze-canvas] > [data-slide-index]")).toHaveCount(36);
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  return { errors, network };
}

async function settle(page: Page) {
  await page.evaluate(async () => {
    for (const animation of document.getAnimations()) animation.finish();
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
}
async function go(page: Page, number: number) {
  await page.evaluate((n) => {
    location.hash = `#/${n}`;
  }, number);
  await expect(live(page, manifest.slides[number - 1]?.id ?? "")).toBeVisible();
  await settle(page);
}

test("all 36 source-backed slides open offline without runtime errors", async ({ page }) => {
  const watch = await open(page);
  for (let index = 0; index < 36; index++) {
    await go(page, index + 1);
    const current = live(page, manifest.slides[index]?.id ?? "");
    await expect(current.locator("h2")).toBeVisible();
    await expect(current.locator(".tour-source")).not.toBeEmpty();
    await expect(current.locator('tour-stage[data-scene-state="fallback"]')).toHaveCount(0);
  }
  expect(watch.errors).toEqual([]);
  expect(watch.network).toEqual([]);
});

for (const width of [1920, 1280, 960]) {
  test(`shared geometry actually travels at canvas width ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: (width * 9) / 16 });
    const watch = await open(page, "#/14");
    const start = await live(page, "locate").locator('[data-continuity="artifact"]').boundingBox();
    if (!start) throw new Error("Missing source entity");
    await page.keyboard.press("ArrowRight");
    await expect(live(page, "inspect")).toBeVisible();
    await expect
      .poll(() => page.locator("[data-slidebreeze-continuity-copy]").count())
      .toBeGreaterThan(0);
    const end = await live(page, "inspect").locator('[data-continuity="artifact"]').boundingBox();
    if (!end) throw new Error("Missing target entity");
    const middle = await page.evaluate(() => {
      const animations = document
        .getAnimations()
        .filter((a) =>
          (a.effect as KeyframeEffect).target?.closest("[data-slidebreeze-continuity-copy]"),
        );
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = Number(animation.effect?.getTiming().duration) / 2;
      }
      return [...new Set(animations.map((a) => (a.effect as KeyframeEffect).target))].map(
        (target) => {
          if (!target) throw new Error("Animation without target");
          const r = target.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, height: r.height };
        },
      );
    });
    expect(middle).toHaveLength(2);
    for (const box of middle) {
      expect(box.width).toBeGreaterThan(start.width + 1);
      expect(box.width).toBeLessThan(end.width - 1);
      expect(box.x).toBeGreaterThan(Math.min(start.x, end.x));
      expect(box.x).toBeLessThan(Math.max(start.x, end.x));
    }
    expect(Math.abs((middle[0]?.x ?? 0) - (middle[1]?.x ?? 0))).toBeLessThan(2);
    await settle(page);
    await expect(page.locator("[data-slidebreeze-continuity-copy]")).toHaveCount(0);
    await page.keyboard.press("ArrowLeft");
    await expect(live(page, "locate")).toBeVisible();
    await expect
      .poll(() => page.locator("[data-slidebreeze-continuity-copy]").count())
      .toBeGreaterThan(0);
    // A nonadjacent jump interrupts even a live backward flight.
    await go(page, 20);
    await expect(page.locator("[data-slidebreeze-continuity-copy]")).toHaveCount(0);
    for (const id of ["locate", "inspect"])
      expect(
        await live(page, id)
          .locator("[data-continuity]")
          .evaluate((e) => (e as HTMLElement).style.visibility),
      ).not.toBe("hidden");
    expect(watch.errors).toEqual([]);
  });
}

test("native keyboard computation/reset preserves navigation and current print snapshots", async ({
  page,
}) => {
  const watch = await open(page, "#/20");
  const current = live(page, "work");
  const input = current.getByRole("slider", { name: "Items", exact: true });
  const address = page.url();
  await input.focus();
  await page.keyboard.press("ArrowRight");
  await expect(input).toHaveValue("9");
  await expect(current.locator("[data-interactive-view]")).toContainText("81");
  expect(page.url()).toBe(address);
  const reset = current.getByRole("button", { name: "Reset values" });
  await reset.focus();
  await page.keyboard.press("Space");
  await expect(input).toHaveValue("8");
  await expect(current.locator("[data-interactive-view]")).toContainText("64");
  expect(page.url()).toBe(address);
  await input.focus();
  await page.keyboard.press("ArrowRight");
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  const layer = page.locator("[data-slidebreeze-print]");
  await expect(layer.locator(":scope > *")).toHaveCount(36);
  const copy = layer
    .locator("fieldset")
    .filter({ has: page.locator("legend", { hasText: "Explore the work" }) });
  await expect(copy.locator("input")).toHaveValue("9");
  await expect(copy.locator("[data-interactive-view]")).toContainText("81");
  const snapshot = await copy.getAttribute("data-interactive-values");
  await copy.evaluate((element) => {
    const input = element.querySelector("input");
    if (!input) throw new Error("Missing snapshot control");
    input.value = "5";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(await copy.getAttribute("data-interactive-values")).toBe(snapshot);
  await expect(copy.locator("[data-interactive-view]")).toContainText("81");
  const pdf = readPdf(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  expect(pdf.pages).toHaveLength(36);
  expect(squash(pdf.pages[19]?.text ?? "")).toContain("81");
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect(input).toHaveValue("9");
  expect(page.url()).toBe(address);
  expect(watch.errors).toEqual([]);
});

test("scenes allocate only when shown and camera/layers/annotations follow real steps", async ({
  page,
}) => {
  const watch = await open(page);
  expect(
    await page
      .locator("tour-stage")
      .evaluateAll((elements) =>
        elements.map((e) => (e as unknown as { created: number }).created),
      ),
  ).toEqual([0, 0, 0]);
  await go(page, 27);
  const scene = live(page, "layers").locator("tour-stage");
  await expect(scene).toHaveAttribute("data-scene-state", "ready");
  const wide = await scene.locator("[data-camera]").getAttribute("style");
  const noteWidth = (await scene.locator("[data-note]").boundingBox())?.width;
  await page.keyboard.press("ArrowRight");
  await settle(page);
  const frame = await scene.boundingBox();
  const source = await scene.locator("rect").first().boundingBox();
  if (!frame || !source) throw new Error("Missing stage geometry");
  expect(Math.abs(source.x + source.width / 2 - frame.x - frame.width / 2)).toBeLessThan(2);
  expect(Math.abs(source.y + source.height / 2 - frame.y - frame.height / 2)).toBeLessThan(2);
  await expect(scene.locator("[data-layer]")).toHaveCSS("opacity", "1");
  await expect(scene.locator("[data-note]")).toHaveCSS("opacity", "1");
  expect((await scene.locator("[data-note]").boundingBox())?.width).toBe(noteWidth);
  // A landed DOM scene must not keep scheduling itself through style mutations.
  const idle = await scene.evaluate(async (element) => {
    let writes = 0;
    const observer = new MutationObserver((records) => {
      writes += records.length;
    });
    observer.observe(element, { subtree: true, attributes: true, attributeFilter: ["style"] });
    await new Promise((resolve) => setTimeout(resolve, 350));
    observer.disconnect();
    return writes;
  });
  expect(idle).toBe(0);
  await page.keyboard.press("ArrowRight");
  await settle(page);
  expect(await scene.locator("[data-camera]").getAttribute("style")).toBe(wide);
  await expect(scene.locator("[data-layer]")).toHaveCSS("opacity", "0");
  await page.keyboard.press("ArrowLeft");
  await settle(page);
  await expect(scene.locator("[data-layer]")).toHaveCSS("opacity", "1");
  await go(page, 30);
  expect(await scene.evaluate((e) => (e as unknown as { disposed: number }).disposed)).toBe(1);
  await go(page, 27);
  expect(await scene.evaluate((e) => (e as unknown as { created: number }).created)).toBe(2);
  expect(watch.errors).toEqual([]);
});

test("overview and print copies allocate no renderer", async ({ page }) => {
  await open(page, "#/27/1");
  const before = await page
    .locator("[data-slidebreeze-canvas] > [data-slide-index] tour-stage")
    .evaluateAll((elements) => elements.map((e) => (e as unknown as { created: number }).created));
  await page.keyboard.press("h");
  const overview = page.locator("[data-slidebreeze-overview]");
  await expect(overview).toBeVisible();
  await expect(overview.locator("tour-stage")).toHaveCount(3);
  expect(
    await overview
      .locator("tour-stage")
      .evaluateAll((elements) =>
        elements.map((e) => (e as unknown as { created: number }).created),
      ),
  ).toEqual([0, 0, 0]);
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  const copies = page.locator("[data-slidebreeze-print] tour-stage");
  await expect(copies).toHaveCount(3);
  expect(
    await copies.evaluateAll((elements) =>
      elements.map((e) => (e as unknown as { created: number }).created),
    ),
  ).toEqual([0, 0, 0]);
  expect(
    await page
      .locator("[data-slidebreeze-canvas] > [data-slide-index] tour-stage")
      .evaluateAll((elements) =>
        elements.map((e) => (e as unknown as { created: number }).created),
      ),
  ).toEqual(before);
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
});

test("reduced motion lands shared entities and scene poses without a spatial flight", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const watch = await open(page, "#/14");
  await page.keyboard.press("ArrowRight");
  await expect(live(page, "inspect")).toBeVisible();
  await expect(page.locator("[data-slidebreeze-continuity-copy]")).toHaveCount(0);
  await go(page, 27);
  await page.keyboard.press("ArrowRight");
  await settle(page);
  await expect(live(page, "layers").locator("[data-layer]")).toHaveCSS("opacity", "1");
  expect(watch.errors).toEqual([]);
});

test("CLI PDF exports all 36 slides with fresh authored control defaults and vector text", async () => {
  test.setTimeout(120_000);
  const stdout = execFileSync(process.execPath, [CLI, "pdf", DECK], { encoding: "utf8" });
  expect(stdout).toContain("feature-tour.pdf");
  const pdf = readPdf(readFileSync(new URL("../output/pdf/feature-tour.pdf", import.meta.url)));
  expect(pdf.pages).toHaveLength(36);
  expect(squash(pdf.pages[0]?.text ?? "")).toContain("Anidea.");
  expect(squash(pdf.pages[19]?.text ?? "")).toContain("64");
  expect(squash(pdf.pages[35]?.text ?? "")).toContain("Bringarealbrief.");
  for (const page of pdf.pages) {
    expect(page.width).toBe(1440);
    expect(page.height).toBe(810);
    expect(page.text.trim()).not.toBe("");
  }
});

test("parallel authoring inputs and packaged assets converge instead of forming a false chain", async ({
  page,
}) => {
  await open(page);
  for (const [number, destinations] of [
    [3, 2],
    [32, 1],
  ]) {
    await go(page, number ?? 0);
    const endpoints = await page
      .locator(
        '[data-slidebreeze-canvas] > [data-slide-index]:not([hidden]) .tour-content svg[width="1696"]',
      )
      .evaluate((svg) =>
        [...svg.querySelectorAll("path")]
          .filter((path) => getComputedStyle(path).stroke !== "none")
          .map((path) => {
            const point = path.getPointAtLength(path.getTotalLength());
            return `${Math.round(point.x)},${Math.round(point.y)}`;
          }),
      );
    expect(endpoints).toHaveLength(3);
    expect(new Set(endpoints).size).toBe(destinations);
  }
});
