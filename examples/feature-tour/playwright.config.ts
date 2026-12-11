import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  globalSetup: "./tests/build-html.ts",
  outputDir: "test-results",
  workers: 1,
  reporter: "list",
  timeout: 60_000,
  use: { browserName: "chromium", actionTimeout: 5000, viewport: { width: 1920, height: 1080 } },
});
