// @vitest-environment node
import { describe, expect, it } from "vitest";
import { issuesOf } from "./validate-helpers.ts";

const PHOTO_SLIDE = `import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section>
    <h1>{text.title}</h1>
    <img src={text.photo} alt="" />
  </section>
));
`;

const COUNT_SLIDE = `import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <dl>
    {text.metrics.map((metric) => (
      <div>
        <dd animate="count">{metric.value}</dd>
        <dt>{metric.label}</dt>
      </div>
    ))}
  </dl>
));
`;

describe("validate: files that do not exist (validate.md S5)", () => {
  it("reports an image path of text.yaml that does not exist, with file and key", () => {
    const issues = issuesOf({
      "slides/02-data/slide.tsx": PHOTO_SLIDE,
      "slides/02-data/text.yaml": "title: Data\nphoto: images/nope.jpg\n",
    });
    expect(issues).toEqual([
      {
        severity: "error",
        rule: "missing-file",
        file: "slides/02-data/text.yaml",
        line: 2,
        column: 8,
        key: "photo",
        slide: "data",
        message: "Image not found: `images/nope.jpg`.",
        hint: "Check the path, which starts at the slide folder, or add the image.",
      },
    ]);
  });

  it("accepts images that exist, URLs and data URIs", () => {
    const issues = issuesOf({
      "slides/02-data/slide.tsx": PHOTO_SLIDE,
      "slides/02-data/text.yaml": "title: Data\nphoto: ./images/hero.png\n",
      "slides/02-data/images/hero.png": "png",
    });
    expect(issues).toEqual([]);
    const remote = issuesOf({
      "slides/02-data/slide.tsx": PHOTO_SLIDE,
      "slides/02-data/text.yaml": "title: Data\nphoto: data:image/png;base64,AAAA.png\n",
    });
    expect(remote.filter((issue) => issue.rule === "missing-file")).toEqual([]);
  });
});

describe("validate: count numbers (validate.md S9)", () => {
  const countIssues = (yaml: string) =>
    issuesOf({ "slides/02-data/slide.tsx": COUNT_SLIDE, "slides/02-data/text.yaml": yaml }).filter(
      (issue) => issue.rule === "count-number",
    );

  it("accepts numbers written with the separators of lang", () => {
    const yaml =
      'metrics:\n  - value: "12 %"\n    label: a\n  - value: "+12.500"\n    label: b\n  - value: 4\n    label: c\n';
    expect(countIssues(yaml)).toEqual([]);
  });

  it("reports a value it cannot read as a number, with file and key", () => {
    const yaml = 'metrics:\n  - value: "12 %"\n    label: a\n  - value: doce\n    label: b\n';
    expect(countIssues(yaml)).toEqual([
      {
        severity: "error",
        rule: "count-number",
        file: "slides/02-data/text.yaml",
        line: 4,
        column: 12,
        key: "metrics[1].value",
        slide: "data",
        message: '`count` cannot read a number in "doce" with lang "es".',
        hint: 'Write the number as it should look, with the separators of "es": "12.500", "4,8", "98 %" (spec §11.2).',
      },
    ]);
  });

  it("reads numbers with the lang of the presentation", () => {
    // In `es`, "12.5" has a group of one digit: it is not a number (spec §11.2).
    const yaml = 'metrics:\n  - value: "12.5"\n    label: a\n';
    expect(countIssues(yaml).map((issue) => issue.key)).toEqual(["metrics[0].value"]);
  });
});
