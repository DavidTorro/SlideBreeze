// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer, resolveConfig, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import slidebreeze from "../src/build/vite-plugin.ts";

const root = fileURLToPath(new URL("./fixtures/deck", import.meta.url));
let server: ViteDevServer;

beforeAll(async () => {
  server = await createServer({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [slidebreeze()],
    server: { port: 0, host: "127.0.0.1", ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  await server.listen();
});

afterAll(async () => {
  await server.close();
});

describe("vite plugin", () => {
  it("keeps the bundled SDK out of prebundling without disabling consumer dependencies", async () => {
    const config = await resolveConfig(
      {
        root,
        configFile: false,
        logLevel: "silent",
        plugins: [slidebreeze()],
        optimizeDeps: { include: ["consumer-commonjs"] },
      },
      "serve",
    );
    expect(config.optimizeDeps.exclude).toContain("slidebreeze");
    expect(config.optimizeDeps.include).toContain("consumer-commonjs");
    expect(config.optimizeDeps.noDiscovery).not.toBe(true);
  });
  it("generates an entry that mounts the slides of presentation.json", async () => {
    const result = await server.transformRequest("/@slidebreeze/entry");
    expect(result?.code).toContain("/slides/01-intro/slide.tsx");
    expect(result?.code).toContain("/slides/01-intro/text.yaml");
    expect(result?.code).toContain("createDeck");
    // `dev` warns about values it cannot animate; the final HTML does not.
    expect(result?.code).toContain(
      'startPlayer(deck, {"progress":false,"transitions":["fade"],"dev":true})',
    );
    expect(result?.code).toContain('{"lang":"es","marks":true}');
  });

  it("mounts the slide inside the scaled canvas, with the theme's band color", async () => {
    const result = await server.transformRequest("/@slidebreeze/entry");
    expect(result?.code).toContain("createStage");
    expect(result?.code).toContain("stage.canvas");
    // The fixture has no theme: white canvas, bands derived from white.
    expect(result?.code).toContain('"letterbox":"#E4E4E4"');
    // The theme colors travel in the stylesheet, not in the script.
    expect(result?.code).not.toContain('"bg":"#FFFFFF"');
  });

  it("serves the Tailwind CSS of the classes the slides use", async () => {
    const entry = await server.transformRequest("/@slidebreeze/entry");
    expect(entry?.code).toContain("slidebreeze:styles.css");
    const result = await server.transformRequest("/@slidebreeze/styles.css");
    // In dev the CSS travels inside a JavaScript string, with its line breaks escaped.
    expect(result?.code).toContain(".flex {");
    expect(result?.code).toContain(".text-5xl {");
    expect(result?.code).not.toContain(".grid {");
  });

  it("serves each slide's style.css applied only to its own slide", async () => {
    const entry = await server.transformRequest("/@slidebreeze/entry");
    expect(entry?.code).toContain("/slides/01-intro/style.css");
    const result = await server.transformRequest("/slides/01-intro/style.css");
    expect(result?.code).toContain('[data-slide=\\"intro\\"] .photo {');
  });

  it("turns text.yaml into a module with resolved image imports", async () => {
    const result = await server.transformRequest("/slides/01-intro/text.yaml");
    expect(result?.code).toContain('"slides/01-intro/text.yaml"');
    expect(result?.code).toContain("Hello **fixture**");
    expect(result?.code).toContain("/slides/01-intro/images/hero.jpg");
  });

  it("compiles slide.tsx with the SlideBreeze JSX runtime", async () => {
    const result = await server.transformRequest("/slides/01-intro/slide.tsx");
    expect(result?.code).toMatch(
      /slidebreeze\/jsx-dev-runtime|slidebreeze_jsx-dev-runtime|jsx-dev-runtime\.ts/,
    );
    expect(result?.code).not.toContain("react");
  });

  it("writes the text types of each slide when the server starts", () => {
    const types = `${root}/.slidebreeze/types/slides/01-intro/text.d.yaml.ts`;
    expect(existsSync(types)).toBe(true);
    expect(readFileSync(types, "utf8")).toContain("readonly photo: RichText;");
  });

  it("serves an index page that loads the entry", async () => {
    const base = server.resolvedUrls?.local[0];
    const response = await fetch(new URL("/", base));
    const html = await response.text();
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(html).toContain('<html lang="es">');
    expect(html).toContain("<title>Fixture &lt;deck&gt;</title>");
    expect(html).toContain('src="/@slidebreeze/entry"');
  });

  it("serves the bundled Inter when the theme sets no body font", async () => {
    const base = server.resolvedUrls?.local[0];
    const html = await (await fetch(new URL("/", base))).text();
    expect(html).toContain(
      'font-family:"Inter";src:url("/@slidebreeze/fonts/inter-latin-400-normal.woff2")',
    );
    const font = await fetch(new URL("/@slidebreeze/fonts/inter-latin-400-normal.woff2", base));
    expect(font.status).toBe(200);
    expect(font.headers.get("content-type")).toBe("font/woff2");
    expect((await font.arrayBuffer()).byteLength).toBeGreaterThan(10_000);
    const outside = await fetch(new URL("/@slidebreeze/fonts/OFL.txt", base));
    expect(outside.status).toBe(404);
  });
});
