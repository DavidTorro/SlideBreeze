// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const runtimeDir = fileURLToPath(new URL("../src/runtime/", import.meta.url));

describe("runtime boundary", () => {
  it("runtime/ only imports other runtime files (it ships inside the final HTML)", () => {
    for (const name of readdirSync(runtimeDir)) {
      const source = readFileSync(`${runtimeDir}${name}`, "utf8");
      const specifiers = [...source.matchAll(/\bfrom\s+["']([^"']+)["']/g)].map(
        (match) => match[1],
      );
      for (const specifier of specifiers) {
        // The icon module is the one exception: it brings Lucide's icon data, nothing else.
        if (name === "icons.ts" && specifier === "lucide") continue;
        expect(specifier, `${name} imports ${specifier}`).toMatch(/^\.\/[\w-]+\.ts$/);
      }
    }
  });
});
