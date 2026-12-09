import { expect, test } from "vitest";
import * as visuals from "../src/runtime/visuals/index.ts";

test("the optional visuals entry exposes the reusable explanation APIs", () => {
  const entry = visuals as unknown as Record<string, unknown>;
  for (const name of ["matrixProduct", "MatrixProduct", "cueStage", "CodePanel"]) {
    expect(typeof entry[name], name).toBe("function");
  }
});
