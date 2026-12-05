import { z } from "zod";
import { presentationSchema } from "./presentation.ts";

/** Where the package publishes the JSON Schema; `$schema` in presentation.json points here. */
export const JSON_SCHEMA_PATH = "schema/presentation.schema.json";

/**
 * The JSON Schema of `presentation.json`, generated from the Zod schema so the two never drift.
 * Draft 7 for the widest editor support. It describes what may be written (defaults are not
 * required); rules across fields (unique ids, consecutive sections) are only checked by SlideBreeze.
 */
export function presentationJsonSchema(): string {
  const schema = z.toJSONSchema(presentationSchema, { target: "draft-7", io: "input" });
  return `${JSON.stringify(schema, null, 2)}\n`;
}
