// @vitest-environment node
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type CheckResult, runCheck } from "../src/check/run.ts";
import { SHOWCASE, slide, writeProject } from "./check-helpers.ts";

const TEMPLATE = fileURLToPath(new URL("../../../templates/default", import.meta.url));

const HINT =
  'Give the slide a title in an <h1>–<h6>, with its text in text.yaml; if the design shows none, add one with class="sr-only" (spec §18).';

const titleIssues = (result: CheckResult) =>
  result.issues.filter((issue) => issue.rule === "slide-title");

describe("check: one title per slide (a11y-performance S5)", () => {
  let root: string;
  let result: CheckResult;

  beforeAll(async () => {
    root = writeProject([
      // No heading at all: a warning at its last (and only) step.
      slide("plain", "  <p>{text.body}</p>", "body: Just a paragraph\n"),
      // The heading arrives with the last step: fine.
      slide(
        "stepped",
        "  <section><p>{text.body}</p><h2 step={1}>{text.title}</h2></section>",
        "body: First\ntitle: Then a title\n",
      ),
      // A heading only for screen readers: fine.
      slide(
        "reader",
        '  <section><h1 class="sr-only">{text.title}</h1><p>{text.body}</p></section>',
        "title: Read aloud\nbody: Shown\n",
      ),
      // Headings nobody can see or hear: a warning at the last of its two steps.
      slide(
        "hidden",
        '  <section><h1 aria-hidden="true">{text.title}</h1><h2 style={{ display: "none" }}>{text.title}</h2><p step={1}>{text.body}</p><p step={2}>{text.body}</p></section>',
        "title: Hidden\nbody: Text\n",
      ),
      slide("titled", "  <h1>{text.title}</h1>", "title: A title\n"),
      // A slide that fails shows its error box: slide-error says it, slide-title adds nothing.
      slide("broken", "  <h1>{text.missing}</h1>", "title: Broken\n"),
    ]);
    result = await runCheck(root);
  }, 120_000);

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("warns about a slide with no heading at its last step, seen or read aloud", () => {
    expect(titleIssues(result)).toEqual([
      {
        severity: "warning",
        rule: "slide-title",
        file: "slides/plain/slide.tsx",
        slide: "plain",
        step: 0,
        message:
          'Slide "plain" has no heading (h1–h6) that people can see or screen readers can read.',
        hint: HINT,
      },
      {
        severity: "warning",
        rule: "slide-title",
        file: "slides/hidden/slide.tsx",
        slide: "hidden",
        step: 2,
        message:
          'Slide "hidden" has no heading (h1–h6) that people can see or screen readers can read.',
        hint: HINT,
      },
    ]);
  });

  it("is only a warning, and says nothing about a slide that shows its error box", () => {
    expect(
      result.issues
        .filter((issue) => issue.severity === "error")
        .map((issue) => [issue.rule, issue.slide]),
    ).toEqual([["slide-error", "broken"]]);
  });

  it("with --slide, warns only about that slide", async () => {
    const only = await runCheck(root, { slide: "hidden" });
    expect(titleIssues(only).map((issue) => issue.slide)).toEqual(["hidden"]);
  }, 120_000);
});

describe("check: the showcase and the template have a title on every slide", () => {
  it.each([
    ["showcase", SHOWCASE],
    ["template", TEMPLATE],
  ])(
    "%s gives no slide-title warning",
    async (_name, project) => {
      expect(titleIssues(await runCheck(project))).toEqual([]);
    },
    120_000,
  );
});
