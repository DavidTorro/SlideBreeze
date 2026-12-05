import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** Playwright global setup: builds `output/showcase.html` fresh before the tests run. */
export default function buildShowcase(): void {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const cli = fileURLToPath(
    new URL("../../../packages/slidebreeze/src/cli/build.ts", import.meta.url),
  );
  execFileSync(process.execPath, [cli, root], { stdio: "inherit" });
}
