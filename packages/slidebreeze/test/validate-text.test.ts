// @vitest-environment node
import { describe, expect, it } from "vitest";
import { issuesOf } from "./validate-helpers.ts";

const slide = (body: string): string => `import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
${body}
));
`;

/** The issues of one rule, in a project whose `data` slide has this design and text. */
const ruleIssues = (rule: string, tsx: string, yaml: string) =>
  issuesOf({ "slides/02-data/slide.tsx": tsx, "slides/02-data/text.yaml": yaml }).filter(
    (issue) => issue.rule === rule,
  );

describe("validate: files that cannot be read (validate.md S4)", () => {
  it("reports a YAML that cannot be read, with its line", () => {
    const [issue] = issuesOf({ "slides/02-data/text.yaml": "title: Data\ntitle: Again\n" });
    expect(issue).toMatchObject({
      severity: "error",
      rule: "yaml-syntax",
      file: "slides/02-data/text.yaml",
      line: 2,
      slide: "data",
    });
    expect(issue?.message).toBe("Invalid YAML: Map keys must be unique");
  });

  it("reports a slide.tsx that does not parse, with the parser's message", () => {
    const [issue] = issuesOf({ "slides/02-data/slide.tsx": "export default <div>;\n" });
    expect(issue).toEqual({
      severity: "error",
      rule: "syntax",
      file: "slides/02-data/slide.tsx",
      line: 1,
      column: 21,
      slide: "data",
      message: "Unexpected token",
    });
  });
});
