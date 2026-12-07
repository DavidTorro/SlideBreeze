// @vitest-environment node
import { describe, expect, it } from "vitest";
import { issuesOf } from "./validate-helpers.ts";

/** A slide of the `data` folder: a title from its YAML, then `body`. */
const slide = (body: string): string => `import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section>
    <h1>{text.title}</h1>
${body}
  </section>
));
`;

const ALT_HINT =
  'Describe the image in alt, with its text in text.yaml (alt={text.photoAlt}), or write alt="" if it is only decorative (spec §18).';
const TABINDEX_HINT =
  'Use tabindex="0" to put it in the Tab order where it is, or tabindex="-1" to focus it only from code (spec §18).';

describe("validate: accessibility (a11y-performance S5)", () => {
  it("img-alt: an <img> without alt is an error at the element", () => {
    const files = {
      "slides/02-data/slide.tsx": slide("    <img src={text.photo} />"),
      "slides/02-data/text.yaml": "title: Data\nphoto: images/a.png\n",
      "slides/02-data/images/a.png": "png",
    };
    expect(issuesOf(files)).toEqual([
      {
        severity: "error",
        rule: "img-alt",
        file: "slides/02-data/slide.tsx",
        line: 6,
        column: 5,
        slide: "data",
        message: "<img> has no alt attribute: screen readers cannot tell what it shows.",
        hint: ALT_HINT,
      },
    ]);
  });

  it('img-alt: alt="" (decorative), alt from text.yaml and a bare alt pass', () => {
    const files = {
      "slides/02-data/slide.tsx": slide(
        '    <img src={text.photo} alt="" />\n    <img src={text.photo} alt={text.alt} />\n    <img src={text.photo} alt />',
      ),
      "slides/02-data/text.yaml": "title: Data\nphoto: images/a.png\nalt: A chart\n",
      "slides/02-data/images/a.png": "png",
    };
    expect(issuesOf(files)).toEqual([]);
  });

  it("img-alt: an <img> with spread attributes is left alone (alt may come in them)", () => {
    const files = {
      "slides/02-data/slide.tsx": slide("    <img {...{ src: text.photo, alt: text.alt }} />"),
      "slides/02-data/text.yaml": "title: Data\nphoto: images/a.png\nalt: A chart\n",
      "slides/02-data/images/a.png": "png",
    };
    expect(issuesOf(files).filter((issue) => issue.rule === "img-alt")).toEqual([]);
  });

  it("tabindex: a value above 0 is a warning at the attribute, written as text or as a number", () => {
    const files = {
      "slides/02-data/slide.tsx": slide(
        '    <a href="#more" tabindex="2">{text.more}</a>\n    <button tabIndex={1}>{text.go}</button>',
      ),
      "slides/02-data/text.yaml": "title: Data\nmore: More\ngo: Go\n",
    };
    expect(issuesOf(files)).toEqual([
      {
        severity: "warning",
        rule: "tabindex",
        file: "slides/02-data/slide.tsx",
        line: 6,
        column: 21,
        slide: "data",
        message: 'tabindex="2" puts this element ahead of the rest in the Tab order.',
        hint: TABINDEX_HINT,
      },
      {
        severity: "warning",
        rule: "tabindex",
        file: "slides/02-data/slide.tsx",
        line: 7,
        column: 13,
        slide: "data",
        message: 'tabindex="1" puts this element ahead of the rest in the Tab order.',
        hint: TABINDEX_HINT,
      },
    ]);
  });

  it("tabindex: 0 and -1 pass", () => {
    const files = {
      "slides/02-data/slide.tsx": slide(
        '    <div tabindex="0">{text.more}</div>\n    <div tabIndex={-1}>{text.go}</div>',
      ),
      "slides/02-data/text.yaml": "title: Data\nmore: More\ngo: Go\n",
    };
    expect(issuesOf(files)).toEqual([]);
  });

  it("with --slide, reports only that slide's accessibility issues", () => {
    const files = {
      "slides/01-intro/slide.tsx": slide("    <img src={text.photo} />"),
      "slides/01-intro/text.yaml": "title: Hi\nphoto: images/a.png\n",
      "slides/01-intro/images/a.png": "png",
      "slides/02-data/slide.tsx": slide("    <img src={text.photo} />"),
      "slides/02-data/text.yaml": "title: Data\nphoto: images/a.png\n",
      "slides/02-data/images/a.png": "png",
    };
    expect(issuesOf(files, { slide: "data" }).map((issue) => issue.slide)).toEqual(["data"]);
  });
});
