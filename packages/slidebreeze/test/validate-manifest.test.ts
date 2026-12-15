// @vitest-environment node
import { describe, expect, it } from "vitest";
import { issuesOf, manifest } from "./validate-helpers.ts";

describe("validate: presentation.json and the slide folders (validate.md S3)", () => {
  it("validates complete top-level membership and reports unknown, duplicated and orphaned IDs", () => {
    const input = (sections: unknown) => ({
      "presentation.json": manifest((data) => {
        data.sections = sections;
      }),
    });
    expect(issuesOf(input([{ title: "Opening", slides: ["intro", "data"] }]))).toEqual([]);
    const issues = issuesOf(input([{ title: "Opening", slides: ["intro", "intro", "missing"] }]));
    expect(issues.map((issue) => issue.key)).toEqual([
      "slides[1].id",
      "sections[0].slides[1]",
      "sections[0].slides[2]",
    ]);
    expect(issues.every((issue) => issue.rule === "manifest" && issue.severity === "error")).toBe(
      true,
    );
    expect(issues.map((issue) => issue.message)).toEqual([
      '`slides[1].id` is not in any section: add "data" to exactly one section',
      '`sections[0].slides[1]` repeats slide "intro": every slide must belong to exactly one section',
      '`sections[0].slides[2]` references unknown slide "missing": use an id from slides',
    ]);
  });

  it("finds nothing wrong in a clean project", () => {
    expect(issuesOf()).toEqual([]);
  });

  it("reports JSON that cannot be read", () => {
    const [issue] = issuesOf({ "presentation.json": '{ "id": "talk", }' });
    expect(issue).toMatchObject({ severity: "error", rule: "manifest", file: "presentation.json" });
    expect(issue?.message).toMatch(/^presentation\.json is not valid JSON: /);
  });

  it("reports an unknown key with the message of §7.2 and its line", () => {
    const issues = issuesOf({
      "presentation.json": manifest((data) => {
        data.transtion = "fade";
      }),
    });
    expect(issues).toEqual([
      {
        severity: "error",
        rule: "manifest",
        file: "presentation.json",
        line: 21,
        column: 16,
        key: "transtion",
        message: "`transtion` is not a known key. Did you mean `transition`?",
      },
    ]);
  });

  it("reports repeated slide ids", () => {
    const [issue] = issuesOf({
      "presentation.json": manifest((data) => {
        (data.slides as { id: string }[])[1] = { id: "intro", dir: "slides/02-data" } as never;
      }),
    });
    expect(issue).toMatchObject({ rule: "manifest", key: "slides[1].id", line: 17 });
    expect(issue?.message).toBe(
      '`slides[1].id` repeats the id "intro" of slides[0]: every slide needs its own id',
    );
  });

  it("reports a folder outside the project", () => {
    const [issue] = issuesOf({
      "presentation.json": manifest((data) => {
        (data.slides as { dir: string }[])[1] = { id: "data", dir: "../data" } as never;
      }),
    });
    expect(issue).toMatchObject({ rule: "manifest", key: "slides[1].dir" });
    expect(issue?.message).toContain("must be a folder inside the project");
  });

  it("reports a folder that does not exist", () => {
    const issues = issuesOf({
      "slides/02-data/slide.tsx": null,
      "slides/02-data/text.yaml": null,
    });
    expect(issues).toEqual([
      expect.objectContaining({
        rule: "manifest",
        key: "slides[1].dir",
        message:
          '`slides[1].dir` points to "slides/02-data", which does not exist: create it or fix the path',
      }),
    ]);
  });

  it("reports a folder without text.yaml", () => {
    const [issue] = issuesOf({ "slides/02-data/text.yaml": null });
    expect(issue?.message).toBe(
      '`slides[1].dir` points to "slides/02-data", which has no text.yaml: every slide folder needs slide.tsx and text.yaml',
    );
  });

  it("keeps reviewing the slides when the manifest breaks the schema", () => {
    const issues = issuesOf({
      "presentation.json": manifest((data) => {
        data.transtion = "fade";
      }),
      "slides/02-data/style.css": "body { color: red }\n",
    });
    expect(issues.map((issue) => issue.rule)).toEqual(["manifest", "css-scope"]);
  });
});

describe("validate: isolated CSS (validate.md S7)", () => {
  it("reports body in a slide's style.css with the message of dev", () => {
    const issues = issuesOf({
      "slides/02-data/style.css": ".card { color: red }\nbody { color: red }\n",
    });
    expect(issues).toEqual([
      {
        severity: "error",
        rule: "css-scope",
        file: "slides/02-data/style.css",
        line: 2,
        column: 1,
        slide: "data",
        message:
          '"body" reaches outside the slide. This file only styles elements inside the canvas: html, body and :root are not allowed (spec §12).',
      },
    ]);
  });

  it("reports @theme", () => {
    const [issue] = issuesOf({ "slides/01-intro/style.css": "@theme { --color-x: red; }\n" });
    expect(issue).toMatchObject({ rule: "css-theme", line: 1, column: 1, slide: "intro" });
    expect(issue?.message).toMatch(/^@theme is not allowed here/);
  });

  it("reports CSS that cannot be read", () => {
    const [issue] = issuesOf({ "slides/01-intro/style.css": ".card {\n  color: red;\n" });
    expect(issue).toMatchObject({ rule: "css-syntax", file: "slides/01-intro/style.css", line: 1 });
    expect(issue?.message).toBe("Unclosed block");
  });

  it("reports :root in styles/global.css", () => {
    const [issue] = issuesOf({ "styles/global.css": ":root { --x: 1px; }\n" });
    expect(issue).toMatchObject({ rule: "css-scope", file: "styles/global.css", line: 1 });
    expect(issue?.message).toContain('":root" reaches outside the slides');
    expect(issue?.slide).toBeUndefined();
  });
});

describe("validate --slide", () => {
  it("reports only that slide and the manifest", () => {
    const files = {
      "presentation.json": manifest((data) => {
        data.transtion = "fade";
      }),
      "slides/01-intro/style.css": "body { color: red }\n",
      "slides/02-data/style.css": "html { color: red }\n",
      "styles/global.css": ":root { --x: 1px; }\n",
    };
    expect(issuesOf(files, { slide: "data" }).map((issue) => issue.file)).toEqual([
      "presentation.json",
      "slides/02-data/style.css",
    ]);
  });

  it("names the closest slide when the id is wrong", () => {
    expect(() => issuesOf({}, { slide: "dta" })).toThrow("Did you mean `data`?");
  });
});
