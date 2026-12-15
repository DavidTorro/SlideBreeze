// @vitest-environment node
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("exposes optional visuals without a browser or import-time scene registration", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      'const v = await import("slidebreeze/visuals"); console.log(["Diagram", "BarChart", "Matrix", "sequence", "zoomFrom", "sceneElement", "createScene", "direct", "directedStage", "createContinuity", "continuityElement", "Interactive", "updateInteractive", "ProgressBar", "Timeline", "Hotspot", "Compare", "ZoomPan"].every(name => typeof v[name] === "function")); console.log(typeof globalThis.document);',
    ],
    { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8", timeout: 10_000 },
  );
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
  expect(result.stdout).toBe("true\nundefined\n");
});
