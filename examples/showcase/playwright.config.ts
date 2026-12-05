import { defineConfig } from "@playwright/test";

const port = 5199;

/** Visual tests of the showcase deck in a real browser (spec §20). */
export default defineConfig({
  testDir: "tests",
  // Writes output/showcase.html fresh, for the tests of the single HTML file.
  globalSetup: "./tests/build-html.ts",
  outputDir: "test-results",
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: "chromium",
  },
  webServer: {
    command: `pnpm exec vite --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
  },
});
