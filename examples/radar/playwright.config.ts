import { defineConfig } from "@playwright/test";

/**
 * Real-browser tests of the Radar example. They open the built single HTML file from file://, so no
 * dev server or port is shared with the showcase suite.
 */
export default defineConfig({
  testDir: "tests",
  // Writes output/radar.html fresh before the tests read it.
  globalSetup: "./tests/build-html.ts",
  outputDir: "test-results",
  reporter: "list",
  timeout: 60_000,
  use: { browserName: "chromium" },
});
