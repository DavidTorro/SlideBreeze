import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** The multi-slide fixture of the framework, used by the navigation tests. */
export const NAVIGATION_FIXTURE = fileURLToPath(
  new URL("../../../packages/slidebreeze/test/fixtures/three-slides", import.meta.url),
);

/** The framework's styles fixture: Tailwind scale, variants, base and slide styles (spec §12). */
export const STYLES_FIXTURE = fileURLToPath(
  new URL("../../../packages/slidebreeze/test/fixtures/styles", import.meta.url),
);

/** The framework's animations fixture: every preset, steps, data presets and transitions. */
export const ANIMATIONS_FIXTURE = fileURLToPath(
  new URL("../../../packages/slidebreeze/test/fixtures/animations", import.meta.url),
);

/**
 * Playwright global setup: builds `output/showcase.html` and the HTML of the framework fixtures fresh
 * before the tests run.
 */
export default function buildShowcase(): void {
  const root = fileURLToPath(new URL("..", import.meta.url));
  // The `slidebreeze` command of the framework package (its `bin`).
  const cli = fileURLToPath(
    new URL("../../../packages/slidebreeze/src/cli/bin.ts", import.meta.url),
  );
  for (const project of [root, NAVIGATION_FIXTURE, STYLES_FIXTURE, ANIMATIONS_FIXTURE]) {
    execFileSync(process.execPath, [cli, "build", project], { stdio: "inherit" });
  }
}
