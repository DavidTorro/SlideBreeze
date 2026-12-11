import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** The deck's folder and the `slidebreeze` command of the framework package (its `bin`). */
export const DECK = fileURLToPath(new URL("..", import.meta.url));
export const CLI = fileURLToPath(
  new URL("../../../packages/slidebreeze/src/cli/bin.ts", import.meta.url),
);

/** Playwright global setup: writes `output/adapter-lab.html` fresh before the tests run. */
export default function buildDeck(): void {
  execFileSync(process.execPath, [CLI, "build", DECK], { stdio: "inherit" });
}
