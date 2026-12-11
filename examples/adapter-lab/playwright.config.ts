import { defineConfig } from "@playwright/test";

/**
 * Browser tests of the Adapter Lab. They open the single HTML file that `slidebreeze build` writes,
 * by file:// and with the network blocked, exactly as people open a shared deck: no dev server and
 * no port is shared with the showcase's tests.
 */
export default defineConfig({
  testDir: "tests",
  globalSetup: "./tests/build-html.ts",
  outputDir: "test-results",
  // The PDF tests rewrite output/adapter-lab.html with the same content; one worker keeps the
  // file stable for the tests that read it.
  workers: 1,
  reporter: "list",
  use: {
    browserName: "chromium",
    viewport: { width: 1920, height: 1080 },
  },
});
