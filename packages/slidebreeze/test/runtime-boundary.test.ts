// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const runtimeDir = fileURLToPath(new URL("../src/runtime/", import.meta.url));

function sources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.isFile() && entry.name.endsWith(".ts") ? [path] : [];
  });
}

describe("runtime boundary", () => {
  it("runtime/ only imports other runtime files (including optional nested modules)", () => {
    for (const file of sources(runtimeDir)) {
      const name = relative(runtimeDir, file);
      const source = readFileSync(file, "utf8");
      // Cover static, side-effect and literal dynamic imports, not just imports with `from`.
      const specifiers = [
        ...source.matchAll(/\b(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g),
      ];
      for (const [, specifier = ""] of specifiers) {
        // Lucide icon data remains the sole external runtime import.
        if (name === "icons.ts" && specifier === "lucide") continue;
        expect(specifier, `${name} imports ${specifier}`).toMatch(/^\.\.?\//);
        expect(specifier, `${name} imports ${specifier}`).toMatch(/\.ts$/);
        const target = resolve(dirname(file), specifier);
        const path = relative(runtimeDir, target);
        expect(isAbsolute(path) || path === ".." || path.startsWith(`..${sep}`), name).toBe(false);
        expect(existsSync(target), `${name} imports missing ${specifier}`).toBe(true);
      }
    }
  });
});
