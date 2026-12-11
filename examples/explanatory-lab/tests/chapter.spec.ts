import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const HTML = pathToFileURL(
  fileURLToPath(new URL("../output/explanatory-lab.html", import.meta.url)),
).href;
const ids = JSON.parse(
  readFileSync(new URL("../presentation.json", import.meta.url), "utf8"),
).slides.map((s: { id: string }) => s.id) as string[];
const slide = (p: Page, id: string) => p.locator(`[data-slidebreeze-canvas]>[data-slide="${id}"]`);
async function open(page: Page, hash = "") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.route("**/*", (route) =>
    route.request().url().split("#")[0] === HTML
      ? route.continue()
      : route.abort("internetdisconnected"),
  );
  await page.goto(HTML + hash);
  await expect(page.locator("[data-slidebreeze-canvas]>[data-slide-index]")).toHaveCount(
    ids.length,
  );
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  return errors;
}
async function settle(page: Page) {
  await page.evaluate(async () => {
    for (const a of document.getAnimations()) a.finish();
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  });
}
test("every chapter view is available offline and meaningfully labelled", async ({ page }) => {
  const errors = await open(page);
  for (let i = 0; i < ids.length; i++) {
    await page.evaluate((i) => {
      location.hash = `#/${i + 1}`;
    }, i);
    await expect(slide(page, ids[i] ?? "")).toBeVisible();
    await settle(page);
    await expect(slide(page, ids[i] ?? "").locator("h2")).toBeVisible();
  }
  expect(errors).toEqual([]);
});
test("a selected cell is a real multi-term sum, with zero and negative contributions", async ({
  page,
}) => {
  const errors = await open(page, "#/7");
  const current = slide(page, "explore");
  await expect(current.locator("[data-trace-sum]")).toHaveText("0");
  await expect(current.locator("[data-term-product]")).toHaveText(["-1", "1"]);
  const row = current.getByRole("slider", { name: "Output row", exact: true });
  const address = page.url();
  await row.focus();
  await page.keyboard.press("ArrowRight");
  await expect(row).toHaveValue("4");
  expect(page.url()).toBe(address);
  await expect(current.locator("[data-trace-sum]")).toHaveText("1");
  await expect(
    current.locator('[data-visual="matrix"]').nth(0).locator("td.sb-matrix-product__active-row"),
  ).toHaveCount(2);
  await expect(
    current.locator('[data-visual="matrix"]').nth(2).locator("td.sb-matrix-product__active-result"),
  ).toHaveCount(1);
  await current.getByRole("button", { name: "Reset selection" }).focus();
  await page.keyboard.press("Space");
  await expect(row).toHaveValue("3");
  await expect(current.locator("[data-trace-sum]")).toHaveText("0");
  expect(page.url()).toBe(address);
  expect(errors).toEqual([]);
});
test("step focus replaces old terms and code focus, and back/jumps resolve the same state", async ({
  page,
}) => {
  await open(page, "#/3");
  const current = slide(page, "cancellation");
  const stage = current.locator("benchmark-stage");
  await expect(stage).toHaveAttribute("data-explanation-phase", "0");
  await page.keyboard.press("ArrowRight");
  await settle(page);
  await expect(stage).toHaveAttribute("data-explanation-phase", "1");
  await expect(current.locator('[data-bench-phase="1"] [data-active-term]')).toHaveCount(1);
  await page.keyboard.press("ArrowRight");
  await settle(page);
  await expect(stage).toHaveAttribute("data-explanation-phase", "2");
  await expect(current.locator('[data-bench-phase="2"] [data-active-term]')).toHaveCount(1);
  await page.keyboard.press("ArrowLeft");
  await settle(page);
  await expect(stage).toHaveAttribute("data-explanation-phase", "1");
  await page.evaluate(() => {
    location.hash = "#/3/3";
  });
  await settle(page);
  await expect(stage).toHaveAttribute("data-explanation-phase", "3");
  await expect(current.locator('[data-bench-phase="3"] [data-trace-sum]')).toHaveText("0");
});
