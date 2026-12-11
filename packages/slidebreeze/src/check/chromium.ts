import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { type Browser, chromium } from "playwright-core";

export interface ChromiumOptions {
  /** Starts the browser; by default Playwright's headless Chromium. */
  readonly launch?: () => Promise<Browser>;
  /** Downloads it; by default Playwright's own installer. Tests pass a fake one. */
  readonly install?: () => Promise<void>;
  /** Where the notice about the download goes; stderr by default, so `--json` stays clean. */
  readonly log?: (line: string) => void;
  /** The command that needs the browser, named in the notice and the retry hint; `check` by default. */
  readonly command?: string;
}

/** What Playwright says when the browser of its version is not in its cache. */
const isMissing = (error: unknown): boolean =>
  error instanceof Error && /Executable doesn't exist/i.test(error.message);

/**
 * Downloads the headless Chromium of the installed Playwright into Playwright's cache, which every
 * project on the computer shares, with Playwright's own installer and its progress on stderr.
 */
function installChromium(): Promise<void> {
  const require = createRequire(import.meta.url);
  const cli = resolve(dirname(require.resolve("playwright-core/package.json")), "cli.js");
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [cli, "install", "--only-shell", "chromium"], {
      stdio: ["ignore", 2, 2],
    });
    child.once("error", fail);
    child.once("exit", (code) =>
      code === 0 ? done() : fail(new Error(`the installer exited with code ${code}`)),
    );
  });
}

/**
 * Starts the headless Chromium that `check` drives (spec §14.2). The first time it is needed it is
 * not there: it is downloaded once (~150 MB), with a notice before and the progress during. Only
 * `check` and `pdf` load this module, so `dev` and `build` never load Playwright.
 */
export async function launchChromium(options: ChromiumOptions = {}): Promise<Browser> {
  const launch = options.launch ?? (() => chromium.launch({ headless: true }));
  const log = options.log ?? ((line: string) => process.stderr.write(`${line}\n`));
  const command = options.command ?? "check";
  try {
    return await launch();
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
  log(
    `slidebreeze: ${command} needs Chromium (~150 MB), which is not on this computer yet. ` +
      "Downloading it once into Playwright's cache, shared by every project…",
  );
  try {
    await (options.install ?? installChromium)();
  } catch (error) {
    throw new Error(
      `Could not download Chromium: ${(error as Error).message}.\n` +
        `Check the internet connection and run \`slidebreeze ${command}\` again: it starts the download again. ` +
        "dev and build do not need Chromium.",
    );
  }
  log("slidebreeze: Chromium is ready.");
  return launch();
}
