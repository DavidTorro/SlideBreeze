/**
 * Writes the `text.yaml` types of a presentation: `node scripts/write-text-types.ts [root]`.
 * `dev` does this on its own; this repo script covers the showcase type check without `dev` (CI,
 * fresh clones) until the `validate` command generates the types and retires it.
 */
import { resolve } from "node:path";
import { writeTextTypes } from "../src/build/text-types.ts";

const root = resolve(process.argv[2] ?? ".");
const written = writeTextTypes(root);
console.log(`slidebreeze: ${written.length} text type file(s) updated in ${root}`);
