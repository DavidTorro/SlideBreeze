import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

const HTML = pathToFileURL(
  fileURLToPath(new URL("../output/explanatory-lab.html", import.meta.url)),
).href;

test("the same public engine traces café orders into exact ingredient demand", async ({ page }) => {
  await page.goto(`${HTML}#/9`);
  const root = page.locator('[data-slidebreeze-canvas]>[data-slide="cafe"]');
  await expect(root).toBeVisible();
  const stage = root.locator("cafe-stage");
  const view = () => stage.locator("[data-cafe-view]:not([hidden])");
  await expect(stage).toHaveAttribute("data-explanation-phase", "0");
  await expect(view().locator("[data-trace-sum]")).toHaveText("?");
  await page.keyboard.press("ArrowRight");
  await expect(view().locator("[data-term-product]")).toHaveText(["6"]);
  await expect(view().locator("[data-trace-sum]")).toHaveText("6");
  await page.keyboard.press("ArrowRight");
  await expect(view().locator("[data-term-product]")).toHaveText(["6", "1"]);
  await expect(view().locator("[data-active-term]")).toHaveCount(1);
  await page.keyboard.press("ArrowRight");
  await expect(stage).toHaveAttribute("data-explanation-phase", "3");
  await expect(view().locator('[data-visual="matrix"]').nth(2).locator("tbody td")).toHaveText([
    "7",
    "4",
    "6",
    "7",
  ]);
  await expect(view().getByRole("columnheader", { name: "Muffin", exact: true })).toHaveCount(1);
  await expect(view().getByRole("rowheader", { name: "Muffin", exact: true })).toHaveCount(1);
  await expect(view().locator("[data-active-term]")).toHaveCount(0);
  await expect(view().locator("[data-code-active]")).toHaveCount(1);
});

test("native café/ingredient selection reuses the model and never navigates the deck", async ({
  page,
}) => {
  await page.goto(`${HTML}#/10`);
  const root = page.locator('[data-slidebreeze-canvas]>[data-slide="cafe-explore"]');
  await expect(root).toBeVisible();
  const cafe = root.getByRole("slider", { name: /^Café row/ });
  const ingredient = root.getByRole("slider", { name: /^Ingredient column/ });
  await expect(root.locator("[data-trace-sum]")).toHaveText("7");
  await cafe.focus();
  await page.keyboard.press("ArrowRight");
  await expect(root.locator("[data-trace-sum]")).toHaveText("6");
  await ingredient.focus();
  await page.keyboard.press("ArrowRight");
  await expect(root.locator("[data-trace-sum]")).toHaveText("7");
  await cafe.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(root.locator("[data-trace-sum]")).toHaveText("4");
  await expect(root.locator("[data-term-product]")).toHaveText(["2", "2"]);
  await root.getByRole("button", { name: "Reset demand selection" }).focus();
  await page.keyboard.press("Space");
  await expect(root.locator("[data-trace-sum]")).toHaveText("7");
  await expect(root).toBeVisible();
});
