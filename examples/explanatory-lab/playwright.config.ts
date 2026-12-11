import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  globalSetup: "./tests/build-html.ts",
  outputDir: "test-results",
  workers: 1,
  reporter: "list",
  timeout: 60000,
  use: { browserName: "chromium", viewport: { width: 1920, height: 1080 }, actionTimeout: 5000 },
});
