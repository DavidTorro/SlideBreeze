import { execFileSync } from "node:child_process";
import { CLI, ROOT } from "./deck.ts";

/** Playwright global setup: builds `output/radar.html` with the public `slidebreeze build`. */
export default function buildRadar(): void {
  execFileSync(process.execPath, [CLI, "build", ROOT], { stdio: "inherit" });
}
