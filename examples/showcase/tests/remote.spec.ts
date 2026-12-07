import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

/**
 * A deck with a remote image and an external link (spec §13, §19): the build downloads the image
 * from a local server, which is then shut down; the final HTML, opened from file:// with the
 * network blocked, makes no request, and clicking the link does not change the slide.
 */
const CLI = fileURLToPath(new URL("../../../packages/slidebreeze/src/cli/bin.ts", import.meta.url));
const LINK = "https://example.com/";
/** The showcase's cover photo, served as if it were on the internet. */
const PHOTO = readFileSync(new URL("../slides/01-intro/images/hero.jpg", import.meta.url));

let root: string;
let htmlUrl: string;

test.beforeAll(async () => {
  const server = createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "image/jpeg" });
    res.end(PHOTO);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const image = `http://127.0.0.1:${(server.address() as AddressInfo).port}/photo.jpg`;

  root = mkdtempSync(join(tmpdir(), "slidebreeze-remote-"));
  writeFileSync(
    join(root, "presentation.json"),
    JSON.stringify({
      id: "remote",
      title: "Remote",
      lang: "en",
      slides: [
        { id: "first", dir: "slides/01-first" },
        { id: "second", dir: "slides/02-second" },
      ],
    }),
  );
  for (const [dir, yaml] of [
    ["slides/01-first", `title: First\nphoto: ${image}\nlink: ${LINK}\n`],
    ["slides/02-second", "title: Second\n"],
  ] as const) {
    mkdirSync(join(root, dir), { recursive: true });
    writeFileSync(join(root, dir, "text.yaml"), yaml);
  }
  writeFileSync(
    join(root, "slides/01-first/slide.tsx"),
    `import { defineSlide } from "slidebreeze";
export default defineSlide(({ text }) => (
  <section class="flex h-full flex-col items-center justify-center">
    <h1>{text.title}</h1>
    <img src={text.photo} alt="" class="size-16" />
    <a href={text.link} class="p-8 text-4xl">Link</a>
  </section>
));
`,
  );
  writeFileSync(
    join(root, "slides/02-second/slide.tsx"),
    `import { defineSlide } from "slidebreeze";
export default defineSlide(({ text }) => <h1>{text.title}</h1>);
`,
  );
  // Asynchronous, so this process's server can answer the build's download.
  await promisify(execFile)(process.execPath, [CLI, "build", root]);
  await new Promise((done) => server.close(done));
  htmlUrl = pathToFileURL(join(root, "output", "remote.html")).href;
});

test.afterAll(() => rmSync(root, { recursive: true, force: true }));

test("a remote image is inlined: no request with the network blocked; a link click keeps the slide", async ({
  context,
  page,
}) => {
  const requests: string[] = [];
  context.on("request", (request) => requests.push(request.url()));
  await context.route("**/*", (route) =>
    route.request().url() === htmlUrl ? route.continue() : route.abort("internetdisconnected"),
  );
  await context.setOffline(true);

  await page.goto(htmlUrl);
  const first = page.locator('[data-slide="first"]');
  await expect(first.locator("h1")).toHaveText("First");
  const width = await first.locator("img").evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    return image.naturalWidth;
  });
  expect(width).toBe(1200);
  await page.waitForLoadState("networkidle");
  expect(requests).toEqual([htmlUrl]);

  // The browser would open the link; here it stays on the page, after SlideBreeze saw the click.
  await page.evaluate(() =>
    window.addEventListener("click", (event) => event.preventDefault(), { once: true }),
  );
  const link = first.locator("a");
  await expect(link).toHaveAttribute("href", LINK);
  await link.click();
  await expect(first).toBeVisible();
  await expect(page.locator('[data-slide="second"]')).toBeHidden();
  expect(page.url()).toBe(htmlUrl);
});
