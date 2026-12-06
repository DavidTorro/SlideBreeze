import { defineConfig } from "@playwright/test";

const port = 5199;
/** `dev` for the framework's styles fixture, which has no theme fonts (spec §12.1). */
export const STYLES_DEV_PORT = 5198;

/** Visual tests of the showcase deck in a real browser (spec §20). */
export default defineConfig({
  testDir: "tests",
  // Writes output/showcase.html fresh, for the tests of the single HTML file.
  globalSetup: "./tests/build-html.ts",
  outputDir: "test-results",
  // Reference screenshots of the demo (spec §20): strict per-pixel colors, so that a theme color
  // with a similar brightness still fails the comparison (the default 0.2 lets it through).
  expect: { toHaveScreenshot: { threshold: 0.02 } },
  reporter: "list",
  use: {
    baseURL: `http://localhost:${port}`,
    browserName: "chromium",
  },
  webServer: [
    {
      command: `pnpm exec slidebreeze dev --port ${port}`,
      url: `http://localhost:${port}`,
      reuseExistingServer: false,
    },
    {
      // The framework's styles fixture, previewed with the same command.
      command: `pnpm exec slidebreeze dev ../../packages/slidebreeze/test/fixtures/styles --port ${STYLES_DEV_PORT}`,
      url: `http://localhost:${STYLES_DEV_PORT}`,
      reuseExistingServer: false,
    },
  ],
});
