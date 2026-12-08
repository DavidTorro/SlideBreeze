import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { type BuiltDeck, buildDeck, settle } from "./accessibility-helpers.ts";
import { CLI } from "./dev-server.ts";
import { readPdf, squash } from "./pdf-helpers.ts";

let deck: BuiltDeck;
test.beforeAll(() => {
  deck = buildDeck("visuals", "visuals");
});
test.afterAll(() => deck.remove());

test("the public visual components work offline with normal steps, semantics and PDF", async ({
  page,
}) => {
  const errors: string[] = [];
  const requests: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.route("**/*", (route) => {
    if (route.request().url().split("#")[0] === deck.url) return route.continue();
    requests.push(route.request().url());
    return route.abort();
  });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`${deck.url}#/1`);
  await expect(
    page.getByRole("heading", { name: "Optional visuals, one normal slide" }),
  ).toBeVisible();
  await expect(page.getByRole("figure", { name: "A two-node route" })).toBeVisible();
  await expect(page.locator("[data-edge]")).toHaveAttribute(
    "d",
    "M200 165 C265 165 265 165 330 165",
  );
  await page.keyboard.press("ArrowRight");
  await settle(page);
  await expect(page.getByRole("table", { name: "Two values" })).toHaveCount(1);
  await expect(page.locator("[data-bar]")).toHaveCount(2);
  await page.keyboard.press("ArrowRight");
  await settle(page);
  await expect(page.getByRole("table", { name: "A small matrix" })).toBeVisible();
  await expect(page.locator('[data-row="1"][data-column="1"]')).toHaveText("4");
  const pdf = readPdf(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  expect(pdf.pages).toHaveLength(1);
  expect(squash(pdf.pages[0]?.text ?? "")).toContain(squash("Optional visuals, one normal slide"));
  expect(squash(pdf.pages[0]?.text ?? "")).toContain("Alpha");
  await expect(page.getByRole("table", { name: "A small matrix" })).toBeVisible();
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
  await test
    .info()
    .attach("public-visuals", { body: await page.screenshot(), contentType: "image/png" });
});

test("public check reports no visual problems for the exported components", () => {
  const output = execFileSync(process.execPath, [CLI, "check", deck.root, "--json"], {
    encoding: "utf8",
  });
  const report = JSON.parse(output) as {
    ok: boolean;
    errors: number;
    warnings: number;
    screenshots: string[];
  };
  expect(report.ok).toBe(true);
  expect(report.errors).toBe(0);
  expect(report.warnings).toBe(0);
  expect(report.screenshots).toHaveLength(3);
});
