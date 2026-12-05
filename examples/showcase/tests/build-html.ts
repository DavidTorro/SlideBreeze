import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** The multi-slide fixture of the framework, used by the navigation tests. */
export const NAVIGATION_FIXTURE = fileURLToPath(
  new URL("../../../packages/slidebreeze/test/fixtures/three-slides", import.meta.url),
);

/**
 * Playwright global setup: builds `output/showcase.html` and the navigation fixture's HTML fresh
 * before the tests run.
 */
export default function buildShowcase(): void {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const cli = fileURLToPath(
    new URL("../../../packages/slidebreeze/src/cli/build.ts", import.meta.url),
  );
  for (const project of [root, NAVIGATION_FIXTURE]) {
    execFileSync(process.execPath, [cli, project], { stdio: "inherit" });
  }
}
