/**
 * Writes the `text.yaml` types of a presentation: `node write-text-types.ts [root]`.
 * `dev` does this on its own; this script covers type checks without `dev` (CI, fresh clones)
 * until the `validate` command arrives in phase 2.
 */
import { resolve } from "node:path";
import { writeTextTypes } from "../build/text-types.ts";

const root = resolve(process.argv[2] ?? ".");
const written = writeTextTypes(root);
console.log(`slidebreeze: ${written.length} text type file(s) updated in ${root}`);
