// @vitest-environment node
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, normalizePath, type ViteDevServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import slidebreeze from "../src/build/vite-plugin.ts";

const fixture = fileURLToPath(new URL("./fixtures/deck", import.meta.url));
const src = (path: string) => fileURLToPath(new URL(`../src/${path}`, import.meta.url));
let root: string;
let server: ViteDevServer;
let manifest: string;
let original: string;

beforeAll(async () => {
  // Real path: on macOS the temp folder is a link, and Vite reports real paths.
  root = realpathSync(mkdtempSync(join(tmpdir(), "slidebreeze-dev-errors-")));
  cpSync(fixture, root, { recursive: true, filter: (path) => !path.includes(".slidebreeze") });
  manifest = join(root, "presentation.json");
  original = readFileSync(manifest, "utf8");
  server = await createServer({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [slidebreeze()],
    // Events are emitted explicitly below; real filesystem events would race them.
    server: { port: 0, host: "127.0.0.1", ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    // The copy lives outside the workspace: point the framework imports at this package.
    resolve: {
      alias: {
        "slidebreeze/internal": src("runtime/internal.ts"),
        "slidebreeze/jsx-dev-runtime": src("runtime/jsx-dev-runtime.ts"),
        "slidebreeze/icons": src("runtime/icons.ts"),
      },
    },
  });
  await server.listen();
});

afterAll(async () => {
  await server.close();
  rmSync(root, { recursive: true, force: true });
});

afterEach(() => {
  update(original);
});

/** Writes presentation.json and tells the plugin, as the file watcher would. */
const update = (content: string): void => {
  writeFileSync(manifest, content);
  server.watcher.emit("change", manifest);
};

describe("dev with a broken presentation.json", () => {
  it("serves a page that shows the error on the canvas, and reloads when the file is fixed", async () => {
    update(JSON.stringify({ ...JSON.parse(original), transtion: "fade" }));
    const response = await fetch(new URL("/", server.resolvedUrls?.local[0]));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('src="/@slidebreeze/error-screen"');
    expect(html).not.toContain('src="/@slidebreeze/entry"');
    expect(html).toContain(
      "presentation.json: `transtion` is not a known key. Did you mean `transition`?",
    );
    expect(html).toContain("/@vite/client");
  });

  it("puts the whole message in the page safely, as data", async () => {
    update(JSON.stringify({ ...JSON.parse(original), "</script><b>": 1 }));
    const html = await (await fetch(new URL("/", server.resolvedUrls?.local[0]))).text();
    expect(html).not.toContain("</script><b>");
    expect(html).toContain("\\u003c/script>\\u003cb>");
  });

  it("shows an error of styles/global.css on the canvas too", async () => {
    update(original);
    const global = join(root, "styles", "global.css");
    mkdirSync(join(root, "styles"), { recursive: true });
    writeFileSync(global, "@theme { --color-x: red; }\n");
    server.watcher.emit("add", global);
    try {
      const html = await (await fetch(new URL("/", server.resolvedUrls?.local[0]))).text();
      expect(html).toContain('src="/@slidebreeze/error-screen"');
      expect(html).toContain("styles/global.css:1:1: @theme is not allowed here");
    } finally {
      rmSync(join(root, "styles"), { recursive: true, force: true });
      server.watcher.emit("unlink", global);
    }
  });

  it("fails the entry with the formatted message", async () => {
    update(JSON.stringify({ ...JSON.parse(original), transtion: "fade" }));
    await expect(server.transformRequest("/@slidebreeze/entry")).rejects.toThrow(
      "presentation.json: `transtion` is not a known key. Did you mean `transition`?",
    );
  });

  it("serves the fixed presentation once the file is saved again", async () => {
    update(original);
    const html = await (await fetch(new URL("/", server.resolvedUrls?.local[0]))).text();
    expect(html).toContain('src="/@slidebreeze/entry"');
    const result = await server.transformRequest("/@slidebreeze/entry");
    expect(result?.code).toContain("/slides/01-intro/slide.tsx");
  });

  it("regenerates the entry when presentation.json changes", async () => {
    const first = await server.transformRequest("/@slidebreeze/entry");
    expect(first?.code).toContain('"letterbox":"#E4E4E4"');
    update(JSON.stringify({ ...JSON.parse(original), theme: { colors: { bg: "#14141F" } } }));
    const second = await server.transformRequest("/@slidebreeze/entry");
    expect(second?.code).toContain('"letterbox":"#090911"');
    update(original);
  });

  it("regenerates the theme stylesheet when presentation.json changes, without a restart", async () => {
    const theme = { colors: { accent: "#5DCAA5" } };
    update(JSON.stringify({ ...JSON.parse(original), theme }));
    const first = await server.transformRequest("/@slidebreeze/styles.css");
    expect(first?.code).toContain("--color-accent: #5DCAA5;");
    update(JSON.stringify({ ...JSON.parse(original), theme: { colors: { accent: "#E24B4A" } } }));
    const second = await server.transformRequest("/@slidebreeze/styles.css");
    expect(second?.code).toContain("--color-accent: #E24B4A;");
    update(original);
  });

  it("serves fresh generated modules over HTTP after consecutive manifest saves", async () => {
    const base = server.resolvedUrls?.local[0];
    for (const accent of ["#112233", "#445566", "#778899"]) {
      update(JSON.stringify({ ...JSON.parse(original), theme: { colors: { accent } } }));
      const entry = await fetch(new URL("/@slidebreeze/entry", base));
      expect(entry.status).toBe(200);
      expect(await entry.text()).toContain("createStage");
      const styles = await fetch(new URL("/@slidebreeze/styles.css", base));
      expect(styles.status).toBe(200);
      expect(await styles.text()).toContain(`--color-accent: ${accent};`);
    }
  });

  it("refuses a style.css rule for body, with the file and line", async () => {
    const style = join(root, "slides/01-intro/style.css");
    /** Drops the cached transform, as Vite does when the watcher reports the change. */
    const changed = (): void => {
      const graph = server.environments.client.moduleGraph;
      for (const module of graph.getModulesByFile(normalizePath(style)) ?? []) {
        graph.invalidateModule(module);
      }
    };
    const original = readFileSync(style, "utf8");
    writeFileSync(style, ".a { color: red; }\nbody { color: red; }\n");
    changed();
    try {
      await expect(server.transformRequest("/slides/01-intro/style.css")).rejects.toThrow(
        'slides/01-intro/style.css:2:1: "body" reaches outside the slide.',
      );
    } finally {
      writeFileSync(style, original);
      changed();
    }
  });

  it("regenerates the stylesheet when styles/global.css appears, changes or breaks", async () => {
    const global = join(root, "styles", "global.css");
    mkdirSync(join(root, "styles"), { recursive: true });
    const write = (css: string, event: "add" | "change"): void => {
      writeFileSync(global, css);
      server.watcher.emit(event, global);
    };
    try {
      write(".badge { @apply px-2; }\n", "add");
      const first = await server.transformRequest("/@slidebreeze/styles.css");
      expect(first?.code).toContain("[data-slidebreeze-canvas] .badge {");
      write(".badge { color: #123456; }\n", "change");
      const changed = await server.transformRequest("/@slidebreeze/styles.css");
      expect(changed?.code).toContain("#123456");
      expect(changed?.code).not.toContain(".badge {\\n  padding-inline");
      write("@theme { --color-x: red; }\n", "change");
      await expect(server.transformRequest("/@slidebreeze/styles.css")).rejects.toThrow(
        "styles/global.css:1:1: @theme is not allowed here",
      );
    } finally {
      rmSync(join(root, "styles"), { recursive: true, force: true });
      server.watcher.emit("unlink", global);
    }
    const last = await server.transformRequest("/@slidebreeze/styles.css");
    expect(last?.code).not.toContain(".badge");
  });
});
