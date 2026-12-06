// @vitest-environment node
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildHtml } from "../src/build/build-html.ts";
import { copyFixture, startDev } from "./cli-helpers.ts";

/**
 * A local server that answers like Google Fonts (its CSS API, the font files and the licenses in
 * its repository): the tests never go to the internet (spec §12.1). Fraunces has 400, 600 and 700,
 * no italic, each in two language subsets.
 */
const INTER = fileURLToPath(new URL("../fonts/inter/", import.meta.url));
const files: Record<string, Buffer> = {
  latin: readFileSync(join(INTER, "inter-latin-400-normal.woff2")),
  "latin-ext": readFileSync(join(INTER, "inter-latin-ext-400-normal.woff2")),
};

let server: Server;
let base: string;
const requests: string[] = [];

function answer(url: URL, origin: string): { status: number; body: string | Buffer } {
  if (url.pathname === "/css2") {
    const [family, axes] = (url.searchParams.get("family") ?? "").split(":");
    const [, values = ""] = (axes ?? "").split("@");
    const [italic, weight] = values.split(",");
    if (family !== "Fraunces" || italic === "1") return { status: 400, body: "Bad request" };
    const css = ["latin-ext", "latin"]
      .map(
        (subset) => `/* ${subset} */
@font-face {
  font-family: 'Fraunces';
  font-style: normal;
  font-weight: ${weight};
  font-display: block;
  src: url(${origin}/s/fraunces/${subset}-${weight}.woff2) format('woff2');
  unicode-range: U+0000-00FF;
}`,
      )
      .join("\n");
    return { status: 200, body: css };
  }
  const file = /^\/s\/fraunces\/(latin(?:-ext)?)-\d00\.woff2$/.exec(url.pathname)?.[1];
  if (file) return { status: 200, body: files[file] as Buffer };
  if (url.pathname === "/fonts/ofl/fraunces/OFL.txt") {
    return { status: 200, body: "SIL Open Font License, Fraunces" };
  }
  return { status: 404, body: "Not found" };
}

beforeAll(async () => {
  server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", base);
    requests.push(url.pathname);
    const { status, body } = answer(url, base);
    res.writeHead(status);
    res.end(body);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.SLIDEBREEZE_GOOGLE_FONTS_CSS = `${base}/css2`;
  process.env.SLIDEBREEZE_GOOGLE_FONTS_LICENSES = `${base}/fonts`;
});

afterAll(async () => {
  delete process.env.SLIDEBREEZE_GOOGLE_FONTS_CSS;
  delete process.env.SLIDEBREEZE_GOOGLE_FONTS_LICENSES;
  await new Promise((done) => server.close(done));
});

beforeEach(() => {
  requests.length = 0;
});

/** The deck fixture with a heading font in its theme. */
function project(heading: string): string {
  const root = copyFixture("deck");
  const manifest = JSON.parse(readFileSync(join(root, "presentation.json"), "utf8"));
  manifest.theme = { fonts: { heading } };
  writeFileSync(join(root, "presentation.json"), JSON.stringify(manifest));
  return root;
}

describe("theme fonts from Google Fonts (spec §12.1)", () => {
  it("downloads a theme font without files, with its license, once", async () => {
    const root = project("Fraunces");
    try {
      const messages: string[] = [];
      const { html } = await buildHtml(root, { log: { info: (m) => messages.push(m) } });
      expect(readdirSync(join(root, "assets/fonts")).sort()).toEqual([
        "Fraunces-400.latin-ext.woff2",
        "Fraunces-400.latin.woff2",
        "Fraunces-600.latin-ext.woff2",
        "Fraunces-600.latin.woff2",
        "Fraunces-700.latin-ext.woff2",
        "Fraunces-700.latin.woff2",
        "OFL-Fraunces.txt",
      ]);
      expect(readFileSync(join(root, "assets/fonts/OFL-Fraunces.txt"), "utf8")).toContain(
        "Open Font License",
      );
      expect(messages).toEqual([
        'Downloaded font "Fraunces" from Google Fonts: 7 files in assets/fonts/.',
      ]);
      // Each subset file says which characters it has: read from the file itself.
      const faces = html.match(/@font-face\{font-family:"Fraunces"[^}]*\}/g) ?? [];
      expect(faces).toHaveLength(6);
      for (const face of faces) expect(face).toMatch(/;unicode-range:U\+[0-9A-F]{4}/);
      // The stand-in files are Inter's latin and latin-ext subsets: each says its own characters.
      const ranges = new Set(faces.map((face) => /unicode-range:([^;}]+)/.exec(face)?.[1]));
      expect(ranges.size).toBe(2);
      expect([...ranges].some((range) => range?.includes("U+0100-"))).toBe(true);
      expect(html).not.toContain(base);

      requests.length = 0;
      await buildHtml(root);
      expect(requests).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);

  it("says which file to add when Google Fonts does not have the font", async () => {
    const root = project("Nope Sans");
    try {
      await expect(buildHtml(root)).rejects.toThrow(
        'Font "Nope Sans" from presentation.json has no files in assets/fonts/ and Google Fonts has no font with that name. Check the name, or add one named like assets/fonts/NopeSans-400.woff2 (free licenses only).',
      );
      expect(existsSync(join(root, "assets/fonts"))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("says which file to add when offline", async () => {
    const root = project("Fraunces");
    const css = process.env.SLIDEBREEZE_GOOGLE_FONTS_CSS;
    process.env.SLIDEBREEZE_GOOGLE_FONTS_CSS = "http://127.0.0.1:9/css2";
    try {
      await expect(buildHtml(root)).rejects.toThrow(
        /Font "Fraunces" from presentation.json has no files in assets\/fonts\/ and it could not be downloaded from Google Fonts: .*add one named like assets\/fonts\/Fraunces-400.woff2/s,
      );
    } finally {
      process.env.SLIDEBREEZE_GOOGLE_FONTS_CSS = css;
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("dev downloads it too, so it looks like the final HTML", async () => {
    const root = project("Fraunces");
    const dev = await startDev(root, ["--port", "0"]);
    try {
      const page = await (await fetch(dev.url)).text();
      expect(page).toContain(
        'font-family:"Fraunces";src:url("/assets/fonts/Fraunces-400.latin.woff2")',
      );
      expect(existsSync(join(root, "assets/fonts/OFL-Fraunces.txt"))).toBe(true);
      expect(dev.output()).toContain('Downloaded font "Fraunces" from Google Fonts');
    } finally {
      await dev.stop();
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
