// @vitest-environment node
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { copyFixture, runBin } from "./cli-helpers.ts";

/**
 * `slidebreeze outline` (wow-capabilities.md S1, S3, S8): the deterministic review of an optional
 * `outline.yaml`, through the public command only.
 */

const projects: string[] = [];
/** A fresh copy of the one-slide fixture (`intro`), removed after each test. */
const project = (outline?: string): string => {
  const root = copyFixture("deck");
  projects.push(root);
  if (outline !== undefined) writeFileSync(join(root, "outline.yaml"), outline);
  return root;
};

afterEach(() => {
  for (const root of projects.splice(0)) rmSync(root, { recursive: true, force: true });
});

const hash = (file: string): string =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

/** Every file of the project with its hash, to prove a run changed nothing. */
const snapshot = (root: string): Record<string, string> =>
  Object.fromEntries(
    (readdirSync(root, { recursive: true, withFileTypes: true }) as import("node:fs").Dirent[])
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const file = join(entry.parentPath, entry.name);
        return [file.slice(root.length + 1), hash(file)] as const;
      })
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );

/** A plan of five slides for 45 minutes: three of them do not exist yet. */
const PLAN = `audience: Engineering leads new to SlideBreeze
purpose: Decide whether to try it for the next review
duration: 45
sources:
  - id: spec
    title: SlideBreeze specification
    ref: docs/spec/SlideBreeze.md
    required: true
  - id: cli
    title: CLI reference
    ref: docs/en/cli.md
chapters:
  - id: why
    title: Why it matters
    slides:
      - id: intro
        intent: One file that works offline
        composition: cover
      - id: problem
        intent: Thin decks lose the audience
        composition: big-number
        sources: [spec]
  - id: how
    title: How it works
    slides:
      - id: loop
        intent: The write, validate, check loop
        composition: diagram
        sources: [spec, cli]
      - id: demo
        intent: A live run of the loop
        composition: demo
        sources: [cli]
      - id: close
        intent: What to try next week
        composition: closing
`;

const withTarget = (min: number, max: number): string =>
  PLAN.replace(
    "duration: 45\n",
    `duration: 45\ntarget:\n  min: ${min}\n  max: ${max}\n  reason: The person asked for a long, detailed deck\n`,
  );

describe("slidebreeze outline: a valid plan", () => {
  it("reviews a draft plan whose slides do not exist yet, without errors, warnings or writes", () => {
    const root = project(PLAN);
    const before = snapshot(root);
    const result = runBin(["outline"], { cwd: root });
    expect(result.stderr).toBe("");
    expect(result.stdout).toBe(
      "No problems found.\nPlan: 5 slides in 2 chapters for 45 minutes, without a slide-count target.\n",
    );
    expect(result.status).toBe(0);
    expect(snapshot(root)).toEqual(before);
  });

  it("does not force a minimum of slides: five slides for 45 minutes is not a warning", () => {
    const root = project(PLAN);
    const result = runBin(["outline", "--json"], { cwd: root });
    expect(result.stderr).toBe("");
    expect(JSON.parse(result.stdout)).toEqual({
      ok: true,
      errors: 0,
      warnings: 0,
      issues: [],
      plan: { chapters: 2, slides: 5, duration: 45 },
    });
    expect(result.status).toBe(0);
  });

  it("reviews the folder given on the command line", () => {
    const root = project(PLAN);
    const result = runBin(["outline", root], { cwd: join(root, "slides") });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
  });

  it("accepts a plan within its explicit target", () => {
    const root = project(withTarget(4, 6));
    const result = runBin(["outline"], { cwd: root });
    expect(result.stdout).toBe(
      "No problems found.\nPlan: 5 slides in 2 chapters for 45 minutes, target 4 to 6 slides.\n",
    );
    expect(result.status).toBe(0);
  });
});

describe("slidebreeze outline: warnings", () => {
  it("warns when the plan is outside the slide-count target it chose, and exits with 0", () => {
    const root = project(withTarget(30, 50));
    const before = hash(join(root, "outline.yaml"));
    const json = runBin(["outline", "--json"], { cwd: root });
    expect(json.stderr).toBe("");
    expect(JSON.parse(json.stdout)).toEqual({
      ok: true,
      errors: 0,
      warnings: 1,
      issues: [
        {
          severity: "warning",
          rule: "slide-count",
          file: "outline.yaml",
          line: 5,
          column: 3,
          key: "target",
          message: "The outline plans 5 slides, outside its target of 30 to 50.",
          hint: "Add slides only where the material needs them and merge or cut where it does not, or change `target` and its `reason`.",
        },
      ],
      plan: { chapters: 2, slides: 5, duration: 45, target: { min: 30, max: 50 } },
    });
    expect(json.status).toBe(0);

    const text = runBin(["outline"], { cwd: root });
    expect(text.stdout).toBe(
      [
        "warning outline.yaml:5:3 [slide-count]",
        "  The outline plans 5 slides, outside its target of 30 to 50.",
        "  key: target",
        "  hint: Add slides only where the material needs them and merge or cut where it does not, or change `target` and its `reason`.",
        "",
        "0 errors, 1 warning.",
        "Plan: 5 slides in 2 chapters for 45 minutes, target 30 to 50 slides.",
        "",
      ].join("\n"),
    );
    expect(text.status).toBe(0);
    expect(hash(join(root, "outline.yaml"))).toBe(before);
  });

  it("warns about a required source no slide cites", () => {
    const root = project(
      PLAN.replace("        sources: [spec]\n", "").replace("[spec, cli]", "[cli]"),
    );
    const result = runBin(["outline", "--json"], { cwd: root });
    const report = JSON.parse(result.stdout);
    expect(report.issues).toEqual([
      {
        severity: "warning",
        rule: "unused-source",
        file: "outline.yaml",
        line: 5,
        column: 5,
        key: "sources[0]",
        message: "The required source `spec` is not cited by any slide.",
        hint: "Cite it in the `sources` of the slides that use it, or remove `required: true` if the deck does not need it.",
      },
    ]);
    expect(result.status).toBe(0);
  });

  it("warns once about three or more slides in a row with the same composition", () => {
    const root = project(
      PLAN.replace("composition: big-number", "composition: diagram").replace(
        "composition: demo",
        "composition: diagram",
      ),
    );
    const result = runBin(["outline", "--json"], { cwd: root });
    expect(JSON.parse(result.stdout).issues).toEqual([
      {
        severity: "warning",
        rule: "repeated-composition",
        file: "outline.yaml",
        line: 21,
        column: 22,
        key: "chapters[0].slides[1].composition",
        message: "3 slides in a row use the composition `diagram`: `problem`, `loop`, `demo`.",
        hint: "Change the composition of some of them so the rhythm varies, or merge slides that say the same. Ignore it when the repetition is deliberate.",
      },
    ]);
    expect(result.status).toBe(0);
  });
});

const INVALID = `audience: Engineering leads
purpose: Decide whether to try it
duration: 45
sources:
  - id: spec
    title: Specification
    ref: docs/spec/SlideBreeze.md
chapters:
  - id: why
    title: Why
    slides:
      - id: intro
        intent: One offline file
        composition: bignumber
      - id: next
        intent: Again
        composition: cover
        colour: red
`;

describe("slidebreeze outline: errors leave the plan untouched", () => {
  it("rejects typos of keys and compositions with exact messages, in text and JSON", () => {
    const root = project(INVALID);
    const before = snapshot(root);
    const text = runBin(["outline"], { cwd: root });
    expect(text.stderr).toBe("");
    expect(text.stdout).toBe(
      [
        "error outline.yaml:14:22 [outline]",
        "  `chapters[0].slides[0].composition` is not a composition. Did you mean `big-number`?",
        "  key: chapters[0].slides[0].composition",
        "",
        "error outline.yaml:18:17 [outline]",
        "  `chapters[0].slides[1].colour` is not a known key: remove it or use one of `id`, `intent`, `composition`, `sources`.",
        "  key: chapters[0].slides[1].colour",
        "",
        "2 errors, 0 warnings.",
        "",
      ].join("\n"),
    );
    expect(text.status).toBe(1);

    const json = runBin(["outline", "--json"], { cwd: root });
    expect(json.stderr).toBe("");
    expect(JSON.parse(json.stdout)).toEqual({
      ok: false,
      errors: 2,
      warnings: 0,
      issues: [
        {
          severity: "error",
          rule: "outline",
          file: "outline.yaml",
          line: 14,
          column: 22,
          key: "chapters[0].slides[0].composition",
          message:
            "`chapters[0].slides[0].composition` is not a composition. Did you mean `big-number`?",
        },
        {
          severity: "error",
          rule: "outline",
          file: "outline.yaml",
          line: 18,
          column: 17,
          key: "chapters[0].slides[1].colour",
          message:
            "`chapters[0].slides[1].colour` is not a known key: remove it or use one of `id`, `intent`, `composition`, `sources`.",
        },
      ],
      plan: null,
    });
    expect(json.status).toBe(1);
    expect(snapshot(root)).toEqual(before);
  });

  it("rejects a misspelled top-level key and says what is missing", () => {
    const root = project(PLAN.replace("chapters:", "chapter:"));
    const result = runBin(["outline", "--json"], { cwd: root });
    const report = JSON.parse(result.stdout);
    expect(report.issues.map((issue: { message: string }) => issue.message)).toEqual([
      '`chapters` is missing: add a list of chapters, like [{ id: "why", title: "Why it matters", slides: [] }]',
      "`chapter` is not a known key. Did you mean `chapters`?",
    ]);
    expect(report).toMatchObject({ ok: false, errors: 2, warnings: 0, plan: null });
    expect(result.status).toBe(1);
  });

  it("rejects repeated ids of slides, chapters and sources", () => {
    const root = project(
      PLAN.replace("id: loop", "id: problem")
        .replace("id: how", "id: why")
        .replace("id: cli", "id: spec")
        .replace("[spec, cli]", "[spec]")
        .replace("[cli]", "[spec]"),
    );
    const result = runBin(["outline", "--json"], { cwd: root });
    const report = JSON.parse(result.stdout);
    expect(
      report.issues.map((issue: { key: string; message: string }) => [issue.key, issue.message]),
    ).toEqual([
      [
        "sources[1].id",
        '`sources[1].id` repeats the id "spec" of sources[0]: every source needs its own id',
      ],
      [
        "chapters[1].id",
        '`chapters[1].id` repeats the id "why" of chapters[0]: every chapter needs its own id',
      ],
      [
        "chapters[1].slides[0].id",
        '`chapters[1].slides[0].id` repeats the id "problem" of chapters[0].slides[1]: every slide needs its own id',
      ],
    ]);
    expect(result.status).toBe(1);
  });

  it("rejects a source a slide cites but the outline does not declare", () => {
    const root = project(PLAN.replace("sources: [spec]", "sources: [spce]"));
    const result = runBin(["outline", "--json"], { cwd: root });
    expect(JSON.parse(result.stdout)).toEqual({
      ok: false,
      errors: 1,
      warnings: 0,
      issues: [
        {
          severity: "error",
          rule: "unknown-source",
          file: "outline.yaml",
          line: 22,
          column: 19,
          key: "chapters[0].slides[1].sources[0]",
          message: "Slide `problem` cites the source `spce`, which is not in `sources`.",
          hint: "Did you mean `spec`?",
        },
      ],
      plan: { chapters: 2, slides: 5, duration: 45 },
    });
    expect(result.status).toBe(1);
  });

  it("rejects a target whose minimum is above its maximum, and one without a reason", () => {
    const root = project(
      withTarget(50, 30).replace("  reason: The person asked for a long, detailed deck\n", ""),
    );
    const result = runBin(["outline", "--json"], { cwd: root });
    expect(
      JSON.parse(result.stdout).issues.map((issue: { message: string }) => issue.message),
    ).toEqual([
      "`target.reason` is missing: add why this many slides, like the person asked for a detailed deck or the sources cover many topics",
    ]);
    expect(result.status).toBe(1);

    const reasoned = project(withTarget(50, 30));
    const second = runBin(["outline", "--json"], { cwd: reasoned });
    expect(JSON.parse(second.stdout).issues).toEqual([
      {
        severity: "error",
        rule: "outline",
        file: "outline.yaml",
        line: 6,
        column: 8,
        key: "target.max",
        message: "`target.max` must be at least `target.min` (50)",
      },
    ]);
    expect(second.status).toBe(1);
  });

  it("reports YAML that cannot be read", () => {
    const root = project("audience: [unclosed\n");
    const result = runBin(["outline", "--json"], { cwd: root });
    const report = JSON.parse(result.stdout);
    expect(report).toMatchObject({ ok: false, errors: 1, warnings: 0, plan: null });
    expect(report.issues[0]).toMatchObject({
      severity: "error",
      rule: "yaml-syntax",
      file: "outline.yaml",
    });
    expect(report.issues[0].message).toMatch(/^Invalid YAML: /);
    expect(result.status).toBe(1);
  });

  it("fails with a clear message when the project has no outline.yaml", () => {
    const root = project();
    const result = runBin(["outline"], { cwd: root });
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(
      `Error: No outline.yaml in ${root}.\n` +
        "An outline is optional: write one to plan the deck before its slides (audience, purpose, duration, sources and chapters of slides), then run `slidebreeze outline` again.\n",
    );
    expect(result.status).toBe(1);
    expect(existsSync(join(root, "outline.yaml"))).toBe(false);
  });

  it("fails outside a project like the other commands", () => {
    const root = project(PLAN);
    const result = runBin(["outline"], { cwd: join(root, "slides") });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("No presentation.json in");
  });
});

describe("slidebreeze outline --deck: the optional completion check", () => {
  it("errors on planned slides the deck lacks and warns about deck slides the plan lacks", () => {
    const root = project(PLAN.replace("id: intro", "id: opening"));
    const before = snapshot(root);
    const result = runBin(["outline", "--deck", "--json"], { cwd: root });
    expect(result.stderr).toBe("");
    const report = JSON.parse(result.stdout);
    expect(report).toMatchObject({ ok: false, errors: 5, warnings: 1 });
    expect(report.issues[0]).toEqual({
      severity: "error",
      rule: "slide-not-built",
      file: "outline.yaml",
      line: 16,
      column: 13,
      key: "chapters[0].slides[0].id",
      message: "The planned slide `opening` is not in presentation.json yet.",
      hint: "Create it with `slidebreeze add slide opening`, or remove it from the outline.",
    });
    expect(report.issues.at(-1)).toEqual({
      severity: "warning",
      rule: "slide-not-planned",
      file: "presentation.json",
      line: 5,
      column: 14,
      key: "slides[0]",
      message: "The slide `intro` of presentation.json is not in the outline.",
      hint: "Add it to a chapter of outline.yaml with its intent, or remove it from the deck.",
    });
    expect(result.status).toBe(1);
    expect(snapshot(root)).toEqual(before);
  });
});

describe("slidebreeze outline keeps the other commands as they were", () => {
  it("is listed in --help after the existing commands, which keep their order", () => {
    const result = runBin(["--help"]);
    expect(result.status).toBe(0);
    const names = [...result.stdout.matchAll(/^ {2}(\w+)/gm)].map((match) => match[1]);
    expect(names.slice(0, 7)).toEqual([
      "dev",
      "build",
      "add",
      "validate",
      "check",
      "pdf",
      "outline",
    ]);
    const help = runBin(["outline", "--help"]);
    expect(help.status).toBe(0);
    expect(help.stdout).toContain("slidebreeze outline [folder]");
    expect(help.stdout).toContain("--deck");
    expect(help.stdout).toContain("--json");
  }, 60_000);

  it("suggests outline for a typo", () => {
    const result = runBin(["outlne"]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Did you mean `outline`?");
  });

  it("leaves validate unchanged by an outline.yaml at the root", () => {
    const plain = runBin(["validate", "--json"], { cwd: project() });
    const planned = runBin(["validate", "--json"], { cwd: project(INVALID) });
    expect(planned.stdout).toBe(plain.stdout);
    expect(planned.stderr).toBe(plain.stderr);
    expect(planned.status).toBe(plain.status);
  });
});
