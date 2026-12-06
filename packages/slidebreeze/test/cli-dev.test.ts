// @vitest-environment node
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { copyFixture, type DevProcess, runBin, startDev } from "./cli-helpers.ts";

let root: string;
let dev: DevProcess;

beforeAll(async () => {
  root = copyFixture("deck");
  dev = await startDev(root, ["--port", "0"]);
}, 60_000);

afterAll(async () => {
  await dev?.stop();
  rmSync(root, { recursive: true, force: true });
});

describe("slidebreeze dev", () => {
  it("prints the address it serves", () => {
    expect(dev.url).toMatch(/^http:\/\/localhost:\d+\/$/);
  });

  it("serves the presentation without a vite.config.ts", async () => {
    expect(existsSync(join(root, "vite.config.ts"))).toBe(false);
    const page = await (await fetch(dev.url)).text();
    expect(page).toContain("<title>Fixture &lt;deck&gt;</title>");
    expect(page).toContain('src="/@slidebreeze/entry"');
  });

  it("serves the runtime from the framework package, outside the project", async () => {
    const entry = await (await fetch(new URL("/@slidebreeze/entry", dev.url))).text();
    const runtime = entry.match(/from "([^"]*runtime\/internal\.ts)"/)?.[1];
    expect(runtime).toBeDefined();
    const response = await fetch(new URL(runtime as string, dev.url));
    expect(response.status).toBe(200);
  });

  it("writes the text types when it starts", () => {
    expect(existsSync(join(root, ".slidebreeze/types/slides/01-intro/text.d.yaml.ts"))).toBe(true);
  });

  it("shows a slide added with add slide, without a restart", async () => {
    expect(runBin(["add", "slide", "extra"], { cwd: root }).status).toBe(0);
    await expect
      .poll(
        async () =>
          (await (await fetch(new URL("/@slidebreeze/entry", dev.url))).text()).includes(
            "/slides/02-extra/slide.tsx",
          ),
        { timeout: 10_000 },
      )
      .toBe(true);
    const page = await (await fetch(dev.url)).text();
    expect(page).toContain('src="/@slidebreeze/entry"');
  });

  it("refuses a port that is not a number", () => {
    const result = runBin(["dev", "--port", "abc"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("--port must be a number");
  });
});
