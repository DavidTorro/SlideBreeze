/**
 * Regenerates `schema/presentation.schema.json` from the Zod schema: `pnpm --filter slidebreeze schema`.
 * A test fails when the saved file is out of date.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { JSON_SCHEMA_PATH, presentationJsonSchema } from "../src/schema/json-schema.ts";

const target = fileURLToPath(new URL(`../${JSON_SCHEMA_PATH}`, import.meta.url));
writeFileSync(target, presentationJsonSchema());
console.log(`slidebreeze: wrote ${JSON_SCHEMA_PATH}`);
