// @vitest-environment node
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, normalizePath, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import slidebreeze from "../src/build/vite-plugin.ts";

const fixture = fileURLToPath(new URL("./fixtures/deck", import.meta.url));

describe.each(["direct", "alias"])("dev watcher paths through a %s root", (kind) => {
  let scratch: string;
  let root: string;
  let server: ViteDevServer;
  let original: string;

  beforeAll(async () => {
    scratch = realpathSync.native(mkdtempSync(join(tmpdir(), "slidebreeze-dev-paths-")));
    const target = join(scratch, "deck");
    cpSync(fixture, target, { recursive: true, filter: (path) => !path.includes(".slidebreeze") });
    root = kind === "alias" ? join(scratch, "alias") : target;
    if (kind === "alias") symlinkSync(target, root, "junction");
    original = readFileSync(join(root, "presentation.json"), "utf8");
    server = await createServer({
      root,
      configFile: false,
      logLevel: "silent",
      plugins: [slidebreeze()],
      server: { port: 0, host: "127.0.0.1", ws: false, watch: null },
      optimizeDeps: { noDiscovery: true },
    });
    await server.listen();
  });

  afterAll(async () => {
    await server?.close();
    if (scratch) rmSync(scratch, { recursive: true, force: true });
  });

  const save = (content: string): void => {
    const path = join(root, "presentation.json");
    writeFileSync(path, content);
    server.watcher.emit("change", path);
  };

  it("reloads generated modules when watcher and resolved root spell the same folder differently", async () => {
    // Vite resolves the root with native realpath. A watcher can retain the original alias.
    expect(server.config.root).toBe(normalizePath(realpathSync.native(root)));
    expect(normalizePath(root) === server.config.root).toBe(kind === "direct");
    const first = await server.transformRequest("/@slidebreeze/entry");
    expect(first?.code).toContain('"letterbox":"#E4E4E4"');
    await server.transformRequest("/@slidebreeze/styles.css");
    try {
      save(JSON.stringify({ ...JSON.parse(original), transtion: "fade" }));
      await expect(server.transformRequest("/@slidebreeze/entry")).rejects.toThrow(
        "presentation.json: `transtion` is not a known key. Did you mean `transition`?",
      );
      save(
        JSON.stringify({
          ...JSON.parse(original),
          theme: { colors: { bg: "#14141F", accent: "#123456" } },
        }),
      );
      const entry = await server.transformRequest("/@slidebreeze/entry");
      expect(entry?.code).toContain('"letterbox":"#090911"');
      const styles = await server.transformRequest("/@slidebreeze/styles.css");
      expect(styles?.code).toContain("--color-accent: #123456;");
    } finally {
      save(original);
    }
  });

  it("keeps updating public text types after a YAML save", () => {
    const yaml = join(root, "slides", "01-intro", "text.yaml");
    const content = readFileSync(yaml, "utf8");
    try {
      writeFileSync(yaml, `${content}\naliasField: Saved\n`);
      server.watcher.emit("change", yaml);
      const types = readFileSync(
        join(root, ".slidebreeze", "types", "slides", "01-intro", "text.d.yaml.ts"),
        "utf8",
      );
      expect(types).toContain("readonly aliasField: RichText;");
    } finally {
      writeFileSync(yaml, content);
      server.watcher.emit("change", yaml);
    }
  });

  it("keeps refreshing the entry when a slide stylesheet disappears and returns", async () => {
    const style = join(root, "slides", "01-intro", "style.css");
    const content = readFileSync(style, "utf8");
    const first = await server.transformRequest("/@slidebreeze/entry");
    expect(first?.code).toContain("/slides/01-intro/style.css");
    try {
      rmSync(style);
      server.watcher.emit("unlink", style);
      const removed = await server.transformRequest("/@slidebreeze/entry");
      expect(removed?.code).not.toContain("/slides/01-intro/style.css");
    } finally {
      writeFileSync(style, content);
      server.watcher.emit("add", style);
    }
    const restored = await server.transformRequest("/@slidebreeze/entry");
    expect(restored?.code).toContain("/slides/01-intro/style.css");
  });

  it("reloads global CSS even when unlink removes its parent directory", async () => {
    await server.transformRequest("/@slidebreeze/styles.css");
    const directory = join(root, "styles");
    const file = join(directory, "global.css");
    mkdirSync(directory, { recursive: true });
    try {
      writeFileSync(file, ".alias-badge { color: #123456; }\n");
      server.watcher.emit("add", file);
      const added = await server.transformRequest("/@slidebreeze/styles.css");
      expect(added?.code).toContain("[data-slidebreeze-canvas] .alias-badge {");
      writeFileSync(file, ".alias-badge { color: #654321; }\n");
      server.watcher.emit("change", file);
      const changed = await server.transformRequest("/@slidebreeze/styles.css");
      expect(changed?.code).toContain("#654321");
      expect(changed?.code).not.toContain("#123456");
    } finally {
      rmSync(directory, { recursive: true, force: true });
      server.watcher.emit("unlink", file);
    }
    const removed = await server.transformRequest("/@slidebreeze/styles.css");
    expect(removed?.code).not.toContain("alias-badge");
  });
});
