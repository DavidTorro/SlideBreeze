import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { type DevServer, startDev } from "./dev-server.ts";

/**
 * Errors in `dev` (spec §8.3, §14), on a temporary copy of the framework's three-slide fixture:
 * intro · data (slides/a-data) · close. A slide that does not compile shows its error in its own
 * place, the others keep working, and saving the fix brings it back without reloading the page.
 */
// Any free port: each worker (and each `--repeat-each` copy) gets its own dev server.
const ANY_FREE_PORT = 0;
let dev: DevServer;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  dev = await startDev("three-slides", ANY_FREE_PORT);
});

test.afterAll(async () => {
  await dev?.stop();
});

const file = (path: string): string => join(dev.root, path);
const read = (path: string): string => readFileSync(file(path), "utf8");
const write = (path: string, content: string): void => writeFileSync(file(path), content);

const dataError = (page: Page) => page.locator('[data-slide="data"] [data-slidebreeze-error]');

async function open(page: Page, hash = ""): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${dev.url}${hash}`);
  await expect(page.locator("[data-slide-index]")).toHaveCount(3);
  // A mark that a reload would wipe out.
  await page.evaluate(() => {
    (window as unknown as { noReload: boolean }).noReload = true;
  });
}

const notReloaded = (page: Page) =>
  page.evaluate(() => (window as unknown as { noReload?: boolean }).noReload === true);

/** Breaks a file while the page is open, checks the error, fixes it and checks the slide is back. */
async function breakAndFix(
  page: Page,
  path: string,
  broken: string,
  expected: readonly (string | RegExp)[],
): Promise<void> {
  const original = read(path);
  await open(page, "#/2");
  await expect(page.locator('[data-slide="data"] h1')).toHaveText("Second slide text");
  write(path, broken);
  try {
    await expect(dataError(page)).toBeVisible();
    for (const text of expected) await expect(dataError(page)).toContainText(text);
    // The other slides keep working: the next one is still there to navigate to.
    await expect(page.locator('[data-slide="intro"] [data-slidebreeze-error]')).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(page).toHaveURL(/#\/3$/);
    await expect(page.locator('[data-slide="close"] h1')).toBeVisible();
    await page.keyboard.press("ArrowLeft");
  } finally {
    write(path, original);
  }
  await expect(dataError(page)).toHaveCount(0);
  await expect(page.locator('[data-slide="data"] h1')).toHaveText("Second slide text");
  expect(await notReloaded(page)).toBe(true);
}

test("a slide.tsx that does not compile shows its error, line and code in its own slide", async ({
  page,
}) => {
  const path = "slides/a-data/slide.tsx";
  const broken = read(path).replace("<h1>{text.title}</h1>", "<h1>{text.title}</h1");
  // The parser notices the unclosed tag on the next line, and points there.
  await breakAndFix(page, path, broken, [
    "slides/a-data/slide.tsx:7:5: Expected `>` but found `<`",
    "  6 |     <h1>{text.title}</h1",
    /> 7 \|\s+<p step=\{1\}>/,
  ]);
  // The same message, for whoever reads the terminal of dev.
  expect(dev.output()).toContain("slides/a-data/slide.tsx:7:5: Expected `>` but found `<`");
});

test("a text.yaml that cannot be read shows its error in its own slide", async ({ page }) => {
  const path = "slides/a-data/text.yaml";
  await breakAndFix(page, path, `${read(path)}broken: [unclosed\n`, [
    /slides\/a-data\/text\.yaml:\d+:\d+: Invalid YAML: /,
  ]);
});

test("an image that does not exist shows its key in its own slide", async ({ page }) => {
  const path = "slides/a-data/text.yaml";
  await breakAndFix(page, path, `${read(path)}photo: images/missing.png\n`, [
    "slides/a-data/text.yaml:5:8: Image not found: `images/missing.png` (key `photo`)",
    "> 5 | photo: images/missing.png",
  ]);
});

test("a style.css with an error shows it in its own slide", async ({ page }) => {
  const path = "slides/a-data/style.css";
  await open(page, "#/2");
  // A new style.css reloads the page, which imports it from then on. Wait for that reload: Vite
  // keeps a reload sent while no page is connected and gives it to the next page that connects,
  // so a reload still in flight when the file is removed below would land in the next test.
  const added = page.waitForEvent("load");
  write(path, "h1 { color: red; }\nbody { margin: 0; }\n");
  try {
    await added;
    await expect(dataError(page)).toContainText(
      'slides/a-data/style.css:2:1: "body" reaches outside the slide.',
    );
    await expect(page.locator('[data-slide="close"] h1')).toHaveText("Third slide text");
    write(path, "h1 { color: red; }\n");
    await expect(dataError(page)).toHaveCount(0);
    await expect(page.locator('[data-slide="data"] h1')).toHaveText("Second slide text");
    // Removing the file reloads the page again: wait for it, so it does not land in the next test.
    const reloaded = page.waitForEvent("load");
    rmSync(file(path));
    await reloaded;
    await expect(page.locator('[data-slide="data"] h1')).toHaveText("Second slide text");
  } finally {
    rmSync(file(path), { force: true });
  }
});

test("a slide that is already broken when the page opens shows its error", async ({ page }) => {
  const path = "slides/a-data/slide.tsx";
  const original = read(path);
  const printed = dev.output().length;
  write(path, original.replace("<h1>{text.title}</h1>", "<h1>{text.title}</h1"));
  // Wait until dev has seen the change: Tailwind reloads a page that opened before it did.
  await expect
    .poll(() => dev.output().slice(printed))
    .toMatch(/\(client\) (?:hmr update|page reload)/);
  try {
    await open(page, "#/2");
    await expect(dataError(page)).toContainText("slides/a-data/slide.tsx:7:5: ");
    await expect(page.locator('[data-slide="close"] h1')).toHaveText("Third slide text");
  } finally {
    write(path, original);
  }
  await expect(dataError(page)).toHaveCount(0);
  await expect(page.locator('[data-slide="data"] h1')).toHaveText("Second slide text");
  expect(await notReloaded(page)).toBe(true);
});

test("Vite's overlay never covers the presentation", async ({ page }) => {
  const path = "slides/a-data/slide.tsx";
  const original = read(path);
  await open(page, "#/2");
  write(path, "export default <div>;\n");
  try {
    await expect(dataError(page)).toBeVisible();
    await expect(page.locator("vite-error-overlay")).toHaveCount(0);
  } finally {
    write(path, original);
  }
  await expect(dataError(page)).toHaveCount(0);
});

test("a broken presentation.json shows its error over the canvas until it is fixed", async ({
  page,
}) => {
  const path = "presentation.json";
  const original = read(path);
  await open(page);
  write(path, original.replace('"progress"', '"progres"'));
  try {
    const error = page.locator("[data-slidebreeze-canvas] [data-slidebreeze-error]");
    await expect(error).toContainText(
      "presentation.json: `progres` is not a known key. Did you mean `progress`?",
    );
    await expect(page.locator("vite-error-overlay")).toHaveCount(0);
    expect(dev.output()).toContain("`progres` is not a known key");
  } finally {
    write(path, original);
  }
  await expect(page.locator("[data-slide-index]")).toHaveCount(3);
  await expect(page.locator("[data-slidebreeze-error]")).toHaveCount(0);
});
