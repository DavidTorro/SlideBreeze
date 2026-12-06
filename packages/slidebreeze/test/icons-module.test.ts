// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ICONS_MODULE_PATH, iconsModule, lucideIconNames } from "../src/build/icons-module.ts";

describe("src/runtime/icons.ts", () => {
  it("matches the installed Lucide (run `pnpm --filter slidebreeze icons` to update it)", () => {
    const saved = readFileSync(
      fileURLToPath(new URL(`../${ICONS_MODULE_PATH}`, import.meta.url)),
      "utf8",
    );
    expect(saved).toBe(iconsModule());
  });

  it("names only icon drawings, not Lucide's helpers", () => {
    const names = lucideIconNames();
    expect(names).toContain("ArrowRight");
    expect(names).not.toContain("createElement");
    expect(names).not.toContain("icons");
  });
});
