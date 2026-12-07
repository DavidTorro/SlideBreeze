// @vitest-environment node
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Browser } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchChromium } from "../src/check/chromium.ts";
import { copyFixture, runBin, startDev } from "./cli-helpers.ts";

const BROWSER = { fake: "browser" } as unknown as Browser;
const MISSING = new Error(
  "browserType.launch: Executable doesn't exist at /cache/chromium_headless_shell-1255/chrome",
);

describe("Chromium the first time (spec §14.2)", () => {
  it("asks the installer once when Chromium is missing, then goes on", async () => {
    const calls: string[] = [];
    const log: string[] = [];
    const browser = await launchChromium({
      launch: async () => {
        calls.push("launch");
        if (calls.length === 1) throw MISSING;
        return BROWSER;
      },
      install: async () => {
        calls.push("install");
      },
      log: (line) => log.push(line),
    });
    expect(browser).toBe(BROWSER);
    expect(calls).toEqual(["launch", "install", "launch"]);
    expect(log.join("\n")).toMatch(/Chromium \(~150 MB\)/);
    expect(log.join("\n")).toMatch(/shared/);
  });

  it("does not install anything when Chromium is there", async () => {
    let installs = 0;
    const browser = await launchChromium({
      launch: async () => BROWSER,
      install: async () => {
        installs++;
      },
      log: () => {},
    });
    expect(browser).toBe(BROWSER);
    expect(installs).toBe(0);
  });

  it("passes other launch errors on, without installing", async () => {
    let installs = 0;
    await expect(
      launchChromium({
        launch: async () => {
          throw new Error("Target page, context or browser has been closed");
        },
        install: async () => {
          installs++;
        },
        log: () => {},
      }),
    ).rejects.toThrow("has been closed");
    expect(installs).toBe(0);
  });

  it("explains how to try again when the download fails (no connection)", async () => {
    await expect(
      launchChromium({
        launch: async () => {
          throw MISSING;
        },
        install: async () => {
          throw new Error("getaddrinfo ENOTFOUND cdn.playwright.dev");
        },
        log: () => {},
      }),
    ).rejects.toThrow(/Could not download Chromium.*run `slidebreeze check` again/s);
  });
});

/** Fails the process as soon as anything loads Playwright. */
const NO_PLAYWRIGHT = fileURLToPath(new URL("./no-playwright.mjs", import.meta.url));

describe("dev and build never load Playwright", () => {
  let root: string;

  beforeAll(() => {
    root = copyFixture("deck");
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("build", () => {
    const result = runBin(["build"], { cwd: root, nodeArgs: ["--import", NO_PLAYWRIGHT] });
    expect(result.stderr).not.toContain("loaded Playwright");
    expect(result.status, result.stderr).toBe(0);
  }, 60_000);

  it("dev", async () => {
    const dev = await startDev(root, ["--port", "0"], ["--import", NO_PLAYWRIGHT]);
    await fetch(dev.url);
    await dev.stop();
    expect(dev.output()).not.toContain("loaded Playwright");
  }, 60_000);

  it("while check does", () => {
    const result = runBin(["check", "--json"], {
      cwd: root,
      nodeArgs: ["--import", NO_PLAYWRIGHT],
    });
    expect(result.stderr).toContain("loaded Playwright");
  }, 60_000);
});
