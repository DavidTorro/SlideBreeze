import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { type BrowserContext, expect, test } from "@playwright/test";
import { expectSlideReady, HTML_URL, readHtml } from "./single-html.ts";

/** XML namespace names are identifiers that the DOM API needs, never fetched (spec §13). */
const NAMESPACES = new Set([
  "http://www.w3.org/1999/xhtml",
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/1998/Math/MathML",
]);

/** License comments the HTML keeps on purpose: text the browser never loads. */
const LICENSE_COMMENT = /\/\*![^*]*\*\//g;

/**
 * Takes the browser offline, blocks every request except the document itself (file:// included),
 * and records every request the page makes.
 */
async function offlineContext(context: BrowserContext, documentUrl: string): Promise<string[]> {
  const requests: string[] = [];
  context.on("request", (request) => requests.push(request.url()));
  await context.route("**/*", (route) =>
    route.request().url() === documentUrl ? route.continue() : route.abort("internetdisconnected"),
  );
  await context.setOffline(true);
  return requests;
}

test("the single HTML file renders from file:// with no network and no other request", async ({
  context,
  page,
}, testInfo) => {
  const requests = await offlineContext(context, HTML_URL);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HTML_URL);
  await expectSlideReady(page);
  await page.waitForLoadState("networkidle");

  expect(requests).toEqual([HTML_URL]);
  await page.screenshot({ path: testInfo.outputPath("offline-1440x900.png") });
});

test("the request recorder notices a file the HTML would load next to it", async ({
  context,
  page,
}, testInfo) => {
  // Control for the test above: proves file:// subresources show up as requests.
  const path = testInfo.outputPath("external.html");
  writeFileSync(path, '<!doctype html><img src="missing.png" alt="">');
  const url = pathToFileURL(path).href;
  const requests = await offlineContext(context, url);
  await page.goto(url);
  await page.waitForLoadState("load");

  expect(requests).toContain(pathToFileURL(testInfo.outputPath("missing.png")).href);
});

test("everything is inlined: no URLs, no external files, no build tools", () => {
  const html = readHtml();

  const code = html.replace(LICENSE_COMMENT, "");
  const urls = (code.match(/https?:\/\/[^\s"'`)<>]+/g) ?? []).filter((url) => !NAMESPACES.has(url));
  expect(urls).toEqual([]);

  const references = [
    ...html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']*)["']|url\(\s*["']?([^"')]*)/g),
  ]
    .map((match) => match[1] ?? match[2] ?? "")
    .filter((value) => !value.startsWith("data:") && !value.startsWith("#"));
  expect(references).toEqual([]);

  // The hero photo arrives as WebP, which weighs less than its JPEG (spec §13, step 4).
  expect(html).toContain("data:image/webp;base64,");
  expect(html).toContain("data:font/woff2;base64,");
  expect(html.match(/<script\b/g)).toHaveLength(1);

  // Only the runtime travels in the file: no Vite client or HMR code, no YAML parser, no Node.
  for (const marker of [
    "import.meta.hot",
    "/@vite/",
    "@slidebreeze/entry",
    "YAMLParseError",
    "node:",
  ]) {
    expect(html, marker).not.toContain(marker);
  }
  // The YAML arrives as data.
  expect(html).toContain("Slides that *breathe*");
});
