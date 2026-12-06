/**
 * Regenerates `src/runtime/icons.ts` from the installed Lucide: `pnpm --filter slidebreeze icons`.
 * A test fails when the saved file is out of date.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ICONS_MODULE_PATH, iconsModule } from "../src/build/icons-module.ts";

const target = fileURLToPath(new URL(`../${ICONS_MODULE_PATH}`, import.meta.url));
writeFileSync(target, iconsModule());
console.log(`slidebreeze: wrote ${ICONS_MODULE_PATH}`);
