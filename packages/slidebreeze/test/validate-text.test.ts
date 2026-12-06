// @vitest-environment node
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { validateProject } from "../src/validate/validate.ts";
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

describe("validate: texts the design uses (validate.md S4)", () => {
  it("reports a key the YAML does not have, at its line of slide.tsx", () => {
    const tsx = slide(`  <section>
    <h1>{text.title}</h1>
    <p>{text.subtitle}</p>
  </section>`);
    expect(ruleIssues("missing-key", tsx, "title: Data\n")).toEqual([
      {
        severity: "error",
        rule: "missing-key",
        file: "slides/02-data/slide.tsx",
        line: 6,
        column: 9,
        key: "subtitle",
        slide: "data",
        message: "Missing text `subtitle` in slides/02-data/text.yaml.",
        hint: "Add it to the YAML or remove it from slide.tsx.",
      },
    ]);
  });

  it("follows nested keys, destructuring and the items of a list", () => {
    const tsx = slide(`  <section>
    <h1>{text.a.b}</h1>
    {text.cards.map(({ title }, i) => <p>{title}{i}</p>)}
    {text.rows.map((row) => <p>{row.label}</p>)}
  </section>`);
    const yaml = "a:\n  c: 1\ncards:\n  - title: One\n  - body: Two\nrows:\n  - label: x\n";
    expect(ruleIssues("missing-key", tsx, yaml).map((issue) => issue.key)).toEqual([
      "a.b",
      "cards[1].title",
    ]);
  });

  it("does not check accesses that need the code to run", () => {
    const tsx = slide(`  <section>{["a", "b"].map((key) => <p>{text[key]}</p>)}</section>`);
    expect(ruleIssues("missing-key", tsx, "a: 1\nc: 2\n")).toEqual([]);
    expect(ruleIssues("unused-key", tsx, "a: 1\nc: 2\n")).toEqual([]);
  });

  it("warns about a key no design uses, except notes", () => {
    const tsx = slide("  <h1>{text.title}</h1>");
    const yaml = "title: Data\nextra: Unused\nnotes: Speaker notes.\n";
    expect(ruleIssues("unused-key", tsx, yaml)).toEqual([
      {
        severity: "warning",
        rule: "unused-key",
        file: "slides/02-data/text.yaml",
        line: 2,
        column: 8,
        key: "extra",
        slide: "data",
        message: "`extra` is in slides/02-data/text.yaml but slide.tsx does not use it.",
        hint: "Use it in the design or remove it from the YAML (`notes` is the place for speaker notes).",
      },
    ]);
  });

  it("warns about unused keys inside list items once", () => {
    const tsx = slide("  <ul>{text.cards.map((card) => <li>{card.title}</li>)}</ul>");
    const yaml = "cards:\n  - title: A\n    icon: x\n  - title: B\n    icon: y\n";
    expect(ruleIssues("unused-key", tsx, yaml).map((issue) => issue.key)).toEqual([
      "cards[0].icon",
    ]);
  });

  it("counts a value used whole as using everything under it", () => {
    const tsx = slide("  <Chart data={text.chart} />");
    expect(ruleIssues("unused-key", tsx, "chart:\n  a: 1\n  b: [1, 2]\n")).toEqual([]);
  });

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

describe("validate on the showcase", () => {
  it("finds no problem", () => {
    const root = fileURLToPath(new URL("../../../examples/showcase", import.meta.url));
    expect(validateProject(root).issues).toEqual([]);
  });
});
