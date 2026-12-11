import { defineConfig } from "tsdown";

export default defineConfig([
  // Library entries — cada export público del paquete
  {
    entry: {
      index: "src/index.ts",
      "runtime/jsx-runtime": "src/runtime/jsx-runtime.ts",
      "runtime/jsx-dev-runtime": "src/runtime/jsx-dev-runtime.ts",
      "build/vite-plugin": "src/build/vite-plugin.ts",
      "runtime/internal": "src/runtime/internal.ts",
      "runtime/icons": "src/runtime/icons.ts",
      "runtime/visuals/index": "src/runtime/visuals/index.ts",
    },
    outDir: "dist",
    format: "esm",
    dts: true,
    clean: true,
  },
  // CLI — el shebang de src/cli/bin.ts se preserva automáticamente
  {
    entry: { "cli/bin": "src/cli/bin.ts" },
    outDir: "dist",
    format: "esm",
    dts: false,
    clean: false,
  },
]);
