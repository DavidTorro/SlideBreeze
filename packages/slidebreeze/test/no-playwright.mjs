// Preloaded with `node --import` in tests: prints a marker and exits as soon as anything loads
// Playwright, to prove that a command never does (spec §14.2: only check needs Chromium).
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/(^|\/)playwright(-core)?($|\/)/.test(specifier)) {
      process.stderr.write(`loaded Playwright: ${specifier}\n`);
      process.exit(3);
    }
    return nextResolve(specifier, context);
  },
});
