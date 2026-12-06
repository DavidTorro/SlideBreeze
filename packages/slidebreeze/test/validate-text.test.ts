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

describe("validate: text written in the code (validate.md S4)", () => {
  it("warns about text written in slide.tsx (spec §16, point 5)", () => {
    const tsx = slide(`  <section class="p-8" data-x="technical">
    <h1>Hello</h1>
    <img src={text.photo} alt="A photo" />
    <p aria-label={"Label"}>{"Child"}{text.title}</p>
    <path d="M0 0 L10 10" stroke-width="4" />
  </section>`);
    const issues = ruleIssues("literal-text", tsx, "title: x\nphoto: images/a.png\n");
    expect(issues.map((issue) => [issue.line, issue.message])).toEqual([
      [5, 'Text written in the code: "Hello". Deck text lives in text.yaml.'],
      [6, 'Text written in the code: "A photo". Deck text lives in text.yaml.'],
      [7, 'Text written in the code: "Label". Deck text lives in text.yaml.'],
      [7, 'Text written in the code: "Child". Deck text lives in text.yaml.'],
    ]);
    expect(issues[0]).toMatchObject({ severity: "warning", file: "slides/02-data/slide.tsx" });
  });
});
