// @vitest-environment node
import { describe, expect, it } from "vitest";
import { issuesOf } from "./validate-helpers.ts";

const slide = (body: string): string => `import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section>
    <h1>{text.title}</h1>
${body}
  </section>
));
`;

const only = (rule: string, files: Record<string, string>) =>
  issuesOf(files).filter((issue) => issue.rule === rule);

describe("validate: links and remote resources (validate.md S8)", () => {
  it("warns about a link to an external site, without an error", () => {
    const files = {
      "slides/02-data/slide.tsx": slide('    <a href="https://example.com">{text.more}</a>'),
      "slides/02-data/text.yaml": "title: Data\nmore: More\n",
    };
    expect(issuesOf(files)).toEqual([
      {
        severity: "warning",
        rule: "external-link",
        file: "slides/02-data/slide.tsx",
        line: 6,
        column: 8,
        slide: "data",
        message: "Link to an external site: https://example.com",
        hint: "Links are allowed: nothing is loaded until someone clicks. Without internet the link will not open (spec §13).",
      },
    ]);
  });

  it("warns at the YAML key when the link comes from text.yaml", () => {
    const issues = only("external-link", {
      "slides/02-data/slide.tsx": slide("    <a href={text.site}>{text.title}</a>"),
      "slides/02-data/text.yaml": "title: Data\nsite: https://slidebreeze.com\n",
    });
    expect(issues).toEqual([
      expect.objectContaining({
        file: "slides/02-data/text.yaml",
        line: 2,
        column: 7,
        key: "site",
      }),
    ]);
  });

  it("warns about a remote image, in the code and in text.yaml", () => {
    const issues = only("remote-resource", {
      "slides/02-data/slide.tsx": slide(
        '    <img src="https://example.com/a.png" alt="" />\n    <img src={text.photo} alt="" />',
      ),
      "slides/02-data/text.yaml": "title: Data\nphoto: https://example.com/b.jpg\n",
    });
    expect(issues.map((issue) => [issue.file, issue.line, issue.message])).toEqual([
      ["slides/02-data/slide.tsx", 6, "https://example.com/a.png is loaded from the internet."],
      ["slides/02-data/text.yaml", 2, "https://example.com/b.jpg is loaded from the internet."],
    ]);
    expect(issues[0]).toMatchObject({ severity: "warning" });
  });

  it("warns about url() with an address, in classes and in CSS", () => {
    const issues = only("remote-resource", {
      "slides/02-data/slide.tsx": slide('    <div class="bg-[url(https://example.com/a.png)]" />'),
      "slides/02-data/style.css": '.hero {\n  background: url("https://example.com/b.png");\n}\n',
    });
    expect(issues.map((issue) => [issue.file, issue.line])).toEqual([
      ["slides/02-data/slide.tsx", 6],
      ["slides/02-data/style.css", 2],
    ]);
  });

  it("reports a remote @import in CSS as an error", () => {
    const issues = only("remote-import", {
      "styles/global.css":
        '@import url("https://fonts.googleapis.com/css2?family=Inter");\n@import "./local.css";\n',
    });
    expect(issues).toEqual([
      {
        severity: "error",
        rule: "remote-import",
        file: "styles/global.css",
        line: 1,
        column: 1,
        message:
          "@import of a remote stylesheet (https://fonts.googleapis.com/css2?family=Inter) is not allowed: the final HTML makes no network requests.",
        hint: "Put the font in theme.fonts of presentation.json, or copy the file into the project (spec §12.1, §13).",
      },
    ]);
  });

  it("leaves local files and plain text alone", () => {
    const files = {
      "slides/02-data/slide.tsx": slide('    <img src={text.photo} alt="" />'),
      "slides/02-data/text.yaml": "title: Data\nphoto: images/a.png\n",
      "slides/02-data/images/a.png": "png",
    };
    expect(issuesOf(files)).toEqual([]);
  });
});
