import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { bin: "src/bin.ts" },
  outDir: "dist",
  format: "esm",
  dts: false,
  clean: true,
});
