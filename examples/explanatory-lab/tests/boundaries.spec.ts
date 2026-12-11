import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

const HTML = pathToFileURL(
  fileURLToPath(new URL("../output/explanatory-lab.html", import.meta.url)),
).href;
test("native width boundaries change factor shapes and preserve negative/zero results", async ({
  page,
}) => {
  await page.route("**/*", (route) =>
    route.request().url().split("#")[0] === HTML
      ? route.continue()
      : route.abort("internetdisconnected"),
  );
  await page.goto(`${HTML}#/7`);
  const root = page.locator('[data-slidebreeze-canvas]>[data-slide="explore"]');
  const width = root.getByRole("slider", { name: "Inner width r", exact: true }),
    row = root.getByRole("slider", { name: "Output row", exact: true }),
    column = root.getByRole("slider", { name: "Output column", exact: true });
  await row.focus();
  await page.keyboard.press("Home");
  await column.focus();
  await page.keyboard.press("Home");
  await width.focus();
  await page.keyboard.press("End");
  await expect(width).toHaveValue("3");
  await expect(root.locator("[data-term-product]")).toHaveText(["2", "0", "1"]);
  await expect(root.locator("[data-trace-sum]")).toHaveText("3");
  await expect(
    root.locator('[data-visual="matrix"]').nth(0).locator("td.sb-matrix-product__active-row"),
  ).toHaveCount(3);
  await expect(root.locator('[data-visual="matrix"]').nth(1).locator("tbody>tr")).toHaveCount(3);
  await row.focus();
  await page.keyboard.press("End");
  await column.focus();
  await page.keyboard.press("End");
  await width.focus();
  await page.keyboard.press("Home");
  await expect(width).toHaveValue("1");
  await expect(root.locator("[data-term-product]")).toHaveText(["-1"]);
  await expect(root.locator("[data-trace-sum]")).toHaveText("-1");
  await expect(
    root.locator('[data-visual="matrix"]').nth(0).locator("td.sb-matrix-product__active-row"),
  ).toHaveCount(1);
  await expect(root.locator('[data-visual="matrix"]').nth(1).locator("tbody>tr")).toHaveCount(1);
});

test("scaled native controls retain usable hit areas at a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${HTML}#/7`);
  const root = page.locator('[data-slidebreeze-canvas]>[data-slide="explore"]');
  for (const name of ["Inner width r", "Output row", "Output column"]) {
    const control = root.getByRole("slider", { name, exact: true });
    const box = await control.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(24);
    expect(box?.width).toBeGreaterThanOrEqual(24);
  }
  const reset = await root.getByRole("button", { name: "Reset selection" }).boundingBox();
  expect(reset?.height).toBeGreaterThanOrEqual(24);
  expect(reset?.width).toBeGreaterThanOrEqual(24);
});
