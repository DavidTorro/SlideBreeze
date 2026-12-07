// @vitest-environment node
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildHtml } from "../src/build/build-html.ts";
import { formatBuildError } from "../src/build/errors.ts";
import { copyFixture } from "./cli-helpers.ts";

/**
 * Remote resources in the final HTML (spec §13, §19), against a local server: the tests never go
 * to the internet.
 */
let server: Server;
let base: string;
let png: Buffer;
const roots: string[] = [];

beforeAll(async () => {
  png = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#c0ffee" } })
    .png()
    .toBuffer();
  server = createServer((req, res) => {
    if (req.url === "/photo.png" || req.url === "/texture.png" || req.url === "/logo.png") {
      res.writeHead(200, { "Content-Type": "image/png" });
      res.end(png);
    } else if (req.url === "/fake.png") {
      // A web page dressed up as an image.
      res.writeHead(200, { "Content-Type": "image/png" });
      res.end("<!doctype html><script>alert(1)</script>");
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise((done) => server.close(done));
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

/** The deck fixture with this text.yaml (and, optionally, slide code and style.css). */
function project(files: { yaml: string; tsx?: string; css?: string; global?: string }): string {
  const root = copyFixture("deck");
  roots.push(root);
  const slide = join(root, "slides/01-intro");
  writeFileSync(join(slide, "text.yaml"), files.yaml);
  if (files.tsx) writeFileSync(join(slide, "slide.tsx"), files.tsx);
  if (files.css) writeFileSync(join(slide, "style.css"), files.css);
  if (files.global) {
    mkdirSync(join(root, "styles"), { recursive: true });
    writeFileSync(join(root, "styles/global.css"), files.global);
  }
  return root;
}

const failure = async (root: string): Promise<string> => {
  try {
    await buildHtml(root);
  } catch (error) {
    return formatBuildError(error, root);
  }
  throw new Error("the build did not fail");
};

describe("remote resources in the final HTML (spec §13, §19)", () => {
  it("downloads and inlines remote images of text.yaml, slide.tsx and style.css", async () => {
    const root = project({
      yaml: `title: Hello\nphoto: ${base}/photo.png\n`,
      tsx: `import { defineSlide } from "slidebreeze";
export default defineSlide(({ text }) => (
  <section class="photo"><img src={text.photo} alt="" /><img src="${base}/logo.png" alt="" /></section>
));
`,
      css: `.photo { background: url("${base}/texture.png"); }\n`,
    });
    const { html } = await buildHtml(root);
    expect(html).not.toContain(base);
    expect(html.match(/data:image\/(?:webp|png);base64,/g)?.length).toBeGreaterThanOrEqual(3);
  }, 60_000);

  it("builds offline once the files are in .slidebreeze/cache", async () => {
    const once = createServer((_req, res) => res.end(png));
    await new Promise<void>((done) => once.listen(0, "127.0.0.1", done));
    const url = `http://127.0.0.1:${(once.address() as AddressInfo).port}/once.png`;
    const root = project({ yaml: `title: Hello\nphoto: ${url}\n` });
    const first = await buildHtml(root);
    await new Promise((done) => once.close(done));
    const again = await buildHtml(root);
    expect(again.html).toBe(first.html);
    expect(again.html).not.toContain(url);
  }, 60_000);

  it("fails naming the file, the key and the address when it cannot download", async () => {
    const root = project({ yaml: "title: Hello\nphoto: http://127.0.0.1:9/photo.png\n" });
    const message = await failure(root);
    expect(message).toContain(
      "slides/01-intro/text.yaml:2:8: Could not download `http://127.0.0.1:9/photo.png` (key `photo`)",
    );
    expect(message).toContain("The final HTML makes no network requests");
  });

  it("refuses a web page named like an image", async () => {
    const root = project({ yaml: `title: Hello\nphoto: ${base}/fake.png\n` });
    const message = await failure(root);
    expect(message).toContain(`Could not download \`${base}/fake.png\` (key \`photo\`)`);
    expect(message).toContain("what it sent is not an image");
  });

  it("names the line of slide.tsx when a remote image there cannot be downloaded", async () => {
    const root = project({
      yaml: "title: Hello\n",
      tsx: `import { defineSlide } from "slidebreeze";
export default defineSlide(() => (
  <section><img src="${base}/missing.png" alt="" /></section>
));
`,
    });
    const message = await failure(root);
    expect(message).toContain(
      `slides/01-intro/slide.tsx:3:17: Could not download \`${base}/missing.png\`: the server answered 404`,
    );
  });

  it("names the line of the CSS when a remote url() cannot be downloaded", async () => {
    const root = project({
      yaml: "title: Hello\n",
      global: `.paper {\n  background: url(${base}/missing.png);\n}\n`,
    });
    expect(await failure(root)).toContain(
      `styles/global.css:2:3: Could not download \`${base}/missing.png\``,
    );
  });

  it("refuses a remote @import, and says what to do instead", async () => {
    const root = project({
      yaml: "title: Hello\n",
      global: '@import url("https://fonts.googleapis.com/css2?family=Fraunces");\n',
    });
    const message = await failure(root);
    expect(message).toContain("styles/global.css:1:1: @import of a stylesheet on the internet");
    expect(message).toContain('put its name in "theme.fonts" of presentation.json');
  });
});

describe("the last check of the final HTML (spec §13)", () => {
  it("fails on an address the code would load, and says where it is written", async () => {
    const root = project({
      yaml: "title: Hello\n",
      tsx: `import { defineSlide } from "slidebreeze";
const backdrop = "https://example.com/backdrop.jpg";
export default defineSlide(() => (
  <section style={{ "background-image": \`url(\${backdrop})\` }} />
));
`,
    });
    const message = await failure(root);
    expect(message).toContain(
      "slides/01-intro/slide.tsx:2:19: the final HTML would load `https://example.com/backdrop.jpg` from the internet",
    );
    expect(existsSync(join(root, "output"))).toBe(false);
  });

  it("allows links, addresses in the texts and the Tailwind license", async () => {
    const root = project({
      yaml: "title: Hello\nsite: Read more at https://slidebreeze.com/docs\nlink: https://example.org/\n",
      tsx: `import { defineSlide } from "slidebreeze";
export default defineSlide(({ text }) => (
  <section class="flex">
    <a href="https://github.com/slidebreeze">{text.title}</a>
    <a href={text.link}>{text.site}</a>
  </section>
));
`,
    });
    const { html } = await buildHtml(root);
    expect(html).toContain("https://github.com/slidebreeze");
    expect(html).toContain("https://tailwindcss.com");
  }, 60_000);
});
