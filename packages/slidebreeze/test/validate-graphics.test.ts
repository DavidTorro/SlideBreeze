// @vitest-environment node
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { copyFixture, runBin } from "./cli-helpers.ts";
import { issuesOf } from "./validate-helpers.ts";

/** A slide of the `data` folder: a title from its YAML, then `body` from line 6. */
const slide = (body: string): string => `import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section>
    <h1>{text.title}</h1>
${body}
  </section>
));
`;

/** The `data` slide with `body`; its YAML has every key the bodies below use. */
const files = (body: string): Record<string, string> => ({
  "slides/02-data/slide.tsx": slide(body),
  "slides/02-data/text.yaml": `title: Data\n${body.includes("text.alt") ? "alt: A chart\n" : ""}`,
});

const graphics = (body: string) =>
  issuesOf(files(body)).filter((issue) => issue.rule === "graphic-alt");

const HINTS = {
  svg: 'Name it with aria-label={text.chartAlt} (its text in text.yaml) or a <title>{text.chartAlt}</title> child, or add aria-hidden="true" if it is only decorative (spec §18).',
  canvas:
    'Name it with aria-label={text.chartAlt} (its text in text.yaml) or put fallback content inside <canvas>, or add aria-hidden="true" if it is only decorative (spec §18).',
  role: 'Name it with aria-label={text.chartAlt} (its text in text.yaml) or aria-labelledby, or remove role="img" if it is not an image (spec §18).',
};

const warning = (line: number, column: number, message: string, hint: string) => ({
  severity: "warning",
  rule: "graphic-alt",
  file: "slides/02-data/slide.tsx",
  line,
  column,
  slide: "data",
  message,
  hint,
});

const NO_ALT = "has no text alternative: screen readers cannot tell what it shows.";

describe("validate: graphic-alt (framework-capabilities S5)", () => {
  it("warns at an <svg>, a <canvas> and a role=img element with no text alternative", () => {
    const body = [
      '    <svg viewBox="0 0 10 10"><path d="M0 0" /></svg>',
      "    <canvas />",
      '    <div role="img" class="size-8" />',
      '    <span role="img presentation" />',
    ].join("\n");
    expect(issuesOf(files(body))).toEqual([
      warning(6, 5, `<svg> ${NO_ALT}`, HINTS.svg),
      warning(7, 5, `<canvas> ${NO_ALT}`, HINTS.canvas),
      warning(8, 5, `<div role="img"> ${NO_ALT}`, HINTS.role),
      warning(9, 5, `<span role="img"> ${NO_ALT}`, HINTS.role),
    ]);
  });

  it("warns at an empty or bare naming attribute, not at the element", () => {
    const body = [
      '    <svg role="img" aria-label="" />',
      '    <canvas aria-labelledby=" " />',
      "    <div role=\"img\" aria-label={''} />",
      '    <i role="img" title />',
    ].join("\n");
    expect(graphics(body)).toEqual([
      warning(
        6,
        21,
        '<svg role="img"> has an empty aria-label: screen readers cannot tell what it shows.',
        HINTS.svg,
      ),
      warning(
        7,
        13,
        "<canvas> has an empty aria-labelledby: screen readers cannot tell what it shows.",
        HINTS.canvas,
      ),
      warning(
        8,
        21,
        '<div role="img"> has an empty aria-label: screen readers cannot tell what it shows.',
        HINTS.role,
      ),
      warning(
        9,
        19,
        '<i role="img"> has an empty title: screen readers cannot tell what it shows.',
        HINTS.role,
      ),
    ]);
  });

  it("still warns when an alternative is empty, not read or not hidden", () => {
    const body = [
      "    <svg><title></title><desc> </desc></svg>",
      "    <figure><svg /><figcaption>{''}</figcaption></figure>",
      "    <figure><svg /></figure>",
      '    <svg aria-hidden="false" />',
      '    <canvas role="img"><p>{text.alt}</p></canvas>',
    ].join("\n");
    expect(graphics(body).map(({ line, column, message }) => [line, column, message])).toEqual([
      [6, 5, `<svg> ${NO_ALT}`],
      [7, 13, `<svg> ${NO_ALT}`],
      [8, 13, `<svg> ${NO_ALT}`],
      [9, 5, `<svg> ${NO_ALT}`],
      [10, 5, `<canvas role="img"> ${NO_ALT}`],
    ]);
  });

  it("passes graphics that are decorative or presentational", () => {
    const body = [
      '    <svg aria-hidden="true" />',
      "    <svg aria-hidden />",
      "    <canvas aria-hidden={true} />",
      '    <svg role="presentation" />',
      '    <canvas role="none" />',
    ].join("\n");
    expect(issuesOf(files(body))).toEqual([]);
  });

  it("passes graphics named by a title attribute, as browsers read it", () => {
    expect(graphics("    <svg title={text.alt} />\n    <canvas title={text.alt} />")).toEqual([]);
  });

  it("passes graphics named by aria-label, aria-labelledby, title, <title>, <desc> or fallback", () => {
    const body = [
      '    <svg role="img" aria-label={text.alt} />',
      '    <svg aria-labelledby="chart-caption" />',
      '    <div role="img" title={text.alt} />',
      "    <svg><title>{text.alt}</title><path /></svg>",
      "    <svg><><desc>{text.alt}</desc></></svg>",
      "    <canvas><p>{text.alt}</p></canvas>",
    ].join("\n");
    expect(issuesOf(files(body))).toEqual([]);
  });

  it("passes a graphic in a captioned or named <figure>", () => {
    const body = [
      "    <figure><svg /><figcaption>{text.alt}</figcaption></figure>",
      "    <figure aria-label={text.alt}><div><canvas /></div></figure>",
    ].join("\n");
    expect(issuesOf(files(body))).toEqual([]);
  });

  it("passes graphics inside a hidden ancestor or a named image (their content is not read)", () => {
    const body = [
      '    <div aria-hidden="true"><svg /></div>',
      '    <div role="img" aria-label={text.alt}><svg /><canvas /></div>',
      '    <svg role="img" aria-label={text.alt}><svg /></svg>',
    ].join("\n");
    expect(issuesOf(files(body))).toEqual([]);
  });

  it("says nothing when spread or computed attributes may change the answer", () => {
    const body = [
      "    <svg {...text.props} />",
      "    <div {...text.props}><canvas /></div>",
      "    <svg role={text.kind} />",
      "    <canvas aria-hidden={text.hide} />",
      "    <div aria-hidden={text.hide}><svg /></div>",
    ].join("\n");
    expect(graphics(body)).toEqual([]);
  });

  it("does not take components, custom tags or <img> for graphics", () => {
    const body = [
      '    <Chart role="img" />',
      "    <Icons.Wind />",
      "    <my-chart />",
      '    <img src="a.png" alt="" role="img" />',
    ].join("\n");
    expect(graphics(body)).toEqual([]);
  });

  it("checks graphics inside a component's children and inside expressions", () => {
    const body = "    <Frame>{[1, 2].map(() => <canvas />)}</Frame>";
    expect(graphics(body).map(({ line, column }) => [line, column])).toEqual([[6, 30]]);
  });

  it("keeps img-alt as an error before the warning, and --slide filters it", () => {
    const body = "    <img src={text.alt} />\n    <svg />";
    const all = issuesOf({
      ...files(body),
      "slides/01-intro/slide.tsx": slide("    <canvas />"),
      "slides/01-intro/text.yaml": "title: Hello\n",
    });
    expect(all.map(({ severity, rule, slide }) => [severity, rule, slide])).toEqual([
      ["error", "img-alt", "data"],
      ["warning", "graphic-alt", "intro"],
      ["warning", "graphic-alt", "data"],
    ]);
    const only = issuesOf(
      { ...files(body), "slides/01-intro/slide.tsx": slide("    <canvas />") },
      { slide: "data" },
    );
    expect(only.map(({ rule, slide }) => [rule, slide])).toEqual([
      ["img-alt", "data"],
      ["graphic-alt", "data"],
    ]);
  });
});

describe("slidebreeze validate --json: graphic-alt", () => {
  const roots: string[] = [];
  afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  /** Every authored file of a project (not `.slidebreeze/`), with its content. */
  const authored = (root: string): Record<string, string> => {
    const found: Record<string, string> = {};
    for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
      const path = join(entry.parentPath, entry.name);
      const name = relative(root, path);
      if (entry.isFile() && !name.startsWith(".slidebreeze"))
        found[name] = readFileSync(path, "utf8");
    }
    return found;
  };

  const deck = (addition: string): string => {
    const root = copyFixture("deck");
    roots.push(root);
    const file = join(root, "slides/01-intro/slide.tsx");
    const source = readFileSync(file, "utf8");
    const image = '    <img class="photo" src={text.photo} alt="" />';
    writeFileSync(file, source.replace(image, `${image}\n${addition}`));
    return root;
  };

  it("reports the warning with every field, exits 0 and changes no authored file", () => {
    const root = deck('    <svg viewBox="0 0 10 10" />');
    const before = authored(root);
    const result = runBin(["validate", "--json"], { cwd: root });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      ok: true,
      errors: 0,
      warnings: 1,
      issues: [
        {
          severity: "warning",
          rule: "graphic-alt",
          file: "slides/01-intro/slide.tsx",
          line: 9,
          column: 5,
          slide: "intro",
          message: `<svg> ${NO_ALT}`,
          hint: HINTS.svg,
        },
      ],
    });
    expect(authored(root)).toEqual(before);
  });

  it("still exits 1 when an error comes with it", () => {
    const root = deck("    <svg />\n    <img src={text.photo} />");
    const result = runBin(["validate", "--json"], { cwd: root });
    expect(result.status).toBe(1);
    const report = JSON.parse(result.stdout);
    expect(report).toMatchObject({ ok: false, errors: 1, warnings: 1 });
    expect(report.issues.map((issue: { rule: string }) => issue.rule)).toEqual([
      "img-alt",
      "graphic-alt",
    ]);
  });
});
