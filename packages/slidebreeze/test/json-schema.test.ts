// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { JSON_SCHEMA_PATH, presentationJsonSchema } from "../src/schema/json-schema.ts";

const read = (path: string): string =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

describe("presentation.schema.json", () => {
  it("matches the Zod schema (run `pnpm --filter slidebreeze schema` to update it)", () => {
    expect(read(`../${JSON_SCHEMA_PATH}`)).toBe(presentationJsonSchema());
  });

  it("describes every field of spec §7.2 and rejects unknown keys", () => {
    const schema = JSON.parse(presentationJsonSchema());
    expect(Object.keys(schema.properties)).toEqual([
      "$schema",
      "id",
      "title",
      "lang",
      "theme",
      "sections",
      "showSectionProgress",
      "sectionBreak",
      "transition",
      "progress",
      "slides",
    ]);
    expect(schema.required).toEqual(["id", "title", "slides"]);
    expect(schema.additionalProperties).toBe(false);
    const slide = schema.properties.slides.items;
    expect(Object.keys(slide.properties)).toEqual(["id", "dir", "section", "transition"]);
    expect(slide.additionalProperties).toBe(false);
    expect(slide.properties.transition.enum).toEqual(["none", "fade", "slide", "zoom"]);
  });

  it("is published with the package, where the showcase's $schema points", () => {
    const pkg = JSON.parse(read("../package.json"));
    expect(pkg.files).toContain("schema");
    const showcase = JSON.parse(read("../../../examples/showcase/presentation.json"));
    expect(showcase.$schema).toBe(`./node_modules/slidebreeze/${JSON_SCHEMA_PATH}`);
  });
});
