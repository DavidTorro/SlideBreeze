import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

export default defineConfig({
  oxc: {
    jsx: { runtime: "automatic", importSource: "slidebreeze" },
  },
  resolve: {
    // Tests compile JSX against this package's own source.
    alias: {
      "slidebreeze/jsx-runtime": src("runtime/jsx-runtime.ts"),
      "slidebreeze/jsx-dev-runtime": src("runtime/jsx-dev-runtime.ts"),
    },
  },
  test: {
    name: "slidebreeze",
    environment: "happy-dom",
  },
});
