import { type Browser, chromium } from "playwright-core";

/**
 * Starts the headless Chromium that `check` drives. Only `check` (and, in phase 3, `pdf`) loads
 * this module, so `dev` and `build` never load Playwright.
 */
export async function launchChromium(): Promise<Browser> {
  return chromium.launch({ headless: true });
}
