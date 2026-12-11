import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadPresentation } from "../build/project.ts";
import { parseYaml, TextYamlError } from "../build/yaml-module.ts";
import { createReport, type Report, type ReportIssue } from "../cli/report.ts";
import { didYouMean, formatPath, ProjectFileError } from "../schema/errors.ts";
import { PRESENTATION_FILE } from "../schema/presentation.ts";
import { locateKey } from "../validate/positions.ts";
import { OUTLINE_FILE, type Outline, parseOutline } from "./schema.ts";

/**
 * `slidebreeze outline` (wow-capabilities.md S3): a deterministic review of the editorial plan in
 * `outline.yaml`. It reads files and never writes them, never uses the network, and judges only
 * the structure of the plan: it cannot tell whether a fact is true or a slide looks good.
 */

/** Three or more slides in a row with one composition read as a template, not a rhythm. */
const REPEAT_LIMIT = 3;

export interface OutlineSummary {
  readonly chapters: number;
  readonly slides: number;
  /** Minutes. */
  readonly duration: number;
  readonly target?: { readonly min: number; readonly max: number };
}

export interface OutlineReview {
  readonly report: Report;
  /** What the plan holds; null when `outline.yaml` cannot be read as a plan. */
  readonly plan: OutlineSummary | null;
}

export interface OutlineOptions {
  /** Also compare the plan with the slides of `presentation.json` (`--deck`). */
  readonly deck?: boolean;
}

type Path = (string | number)[];

/** Whether the project has an `outline.yaml`. */
export const hasOutline = (root: string): boolean => existsSync(resolve(root, OUTLINE_FILE));

/** Reviews `outline.yaml` at `root`, which must exist. */
export function reviewOutline(root: string, options: OutlineOptions = {}): OutlineReview {
  const source = readFileSync(resolve(root, OUTLINE_FILE), "utf8");
  const at = (path: Path): Pick<ReportIssue, "line" | "column" | "key"> => ({
    ...locateKey(source, path),
    ...(path.length > 0 ? { key: formatPath(path) } : {}),
  });

  let data: unknown;
  try {
    data = parseYaml(source, OUTLINE_FILE).data;
  } catch (error) {
    if (!(error instanceof TextYamlError)) throw error;
    const issue: ReportIssue =
      error.line === undefined
        ? {
            severity: "error",
            rule: "outline",
            file: OUTLINE_FILE,
            message: `${OUTLINE_FILE} must contain keys (audience, purpose, duration, chapters), not a list or a value.`,
          }
        : {
            severity: "error",
            rule: "yaml-syntax",
            file: OUTLINE_FILE,
            line: error.line,
            ...(error.column === undefined ? {} : { column: error.column + 1 }),
            message: error.message,
          };
    return { report: createReport([issue]), plan: null };
  }

  let outline: Outline;
  try {
    outline = parseOutline(data);
  } catch (error) {
    if (!(error instanceof ProjectFileError)) throw error;
    const issues = error.issues.map(
      (issue): ReportIssue => ({
        severity: "error",
        rule: "outline",
        file: OUTLINE_FILE,
        ...at([...issue.path]),
        message:
          issue.path.length > 0
            ? `\`${formatPath(issue.path)}\` ${issue.message}`
            : `${OUTLINE_FILE} ${issue.message}`,
      }),
    );
    return { report: createReport(sortIssues(issues)), plan: null };
  }

  const slides = outline.chapters.flatMap((chapter, index) =>
    chapter.slides.map((slide, position) => ({
      slide,
      path: ["chapters", index, "slides", position] as Path,
    })),
  );
  const issues: ReportIssue[] = [];

  // Sources: every citation names a declared source; every required source is cited.
  const sources = outline.sources ?? [];
  const declared = sources.map((each) => each.id);
  const cited = new Set<string>();
  for (const { slide, path } of slides) {
    (slide.sources ?? []).forEach((ref, index) => {
      cited.add(ref);
      if (declared.includes(ref)) return;
      const suggestion = didYouMean(ref, declared);
      issues.push({
        severity: "error",
        rule: "unknown-source",
        file: OUTLINE_FILE,
        ...at([...path, "sources", index]),
        message: `Slide \`${slide.id}\` cites the source \`${ref}\`, which is not in \`sources\`.`,
        hint: suggestion
          ? `Did you mean \`${suggestion}\`?`
          : "Declare it in `sources` with an id and a title, or fix the id.",
      });
    });
  }
  sources.forEach((each, index) => {
    if (!each.required || cited.has(each.id)) return;
    issues.push({
      severity: "warning",
      rule: "unused-source",
      file: OUTLINE_FILE,
      ...at(["sources", index]),
      message: `The required source \`${each.id}\` is not cited by any slide.`,
      hint: "Cite it in the `sources` of the slides that use it, or remove `required: true` if the deck does not need it.",
    });
  });

  // The slide count is checked only against a target the plan chose: there is no fixed minimum.
  const { target } = outline;
  if (target && (slides.length < target.min || slides.length > target.max)) {
    issues.push({
      severity: "warning",
      rule: "slide-count",
      file: OUTLINE_FILE,
      ...at(["target"]),
      message: `The outline plans ${slides.length} slides, outside its target of ${target.min} to ${target.max}.`,
      hint: "Add slides only where the material needs them and merge or cut where it does not, or change `target` and its `reason`.",
    });
  }

  // Runs of the same composition, reported once at the first slide of the run.
  for (let start = 0; start < slides.length; ) {
    let end = start + 1;
    const kind = slides[start]?.slide.composition;
    while (end < slides.length && slides[end]?.slide.composition === kind) end++;
    const run = slides.slice(start, end);
    if (run.length >= REPEAT_LIMIT && run[0]) {
      issues.push({
        severity: "warning",
        rule: "repeated-composition",
        file: OUTLINE_FILE,
        ...at([...run[0].path, "composition"]),
        message: `${run.length} slides in a row use the composition \`${kind}\`: ${run.map(({ slide }) => `\`${slide.id}\``).join(", ")}.`,
        hint: "Change the composition of some of them so the rhythm varies, or merge slides that say the same. Ignore it when the repetition is deliberate.",
      });
    }
    start = end;
  }

  if (options.deck) issues.push(...compareDeck(root, slides, at));

  return {
    report: createReport(sortIssues(issues)),
    plan: {
      chapters: outline.chapters.length,
      slides: slides.length,
      duration: outline.duration,
      ...(target ? { target: { min: target.min, max: target.max } } : {}),
    },
  };
}

/** `--deck`: planned slides that `presentation.json` lacks, and deck slides the plan lacks. */
function compareDeck(
  root: string,
  slides: readonly { slide: { id: string }; path: Path }[],
  at: (path: Path) => Pick<ReportIssue, "line" | "column" | "key">,
): ReportIssue[] {
  const deck = loadPresentation(root).slides.map((slide) => slide.id);
  const manifest = readFileSync(resolve(root, PRESENTATION_FILE), "utf8");
  const planned = new Set(slides.map(({ slide }) => slide.id));
  const issues: ReportIssue[] = [];
  for (const { slide, path } of slides) {
    if (deck.includes(slide.id)) continue;
    issues.push({
      severity: "error",
      rule: "slide-not-built",
      file: OUTLINE_FILE,
      ...at([...path, "id"]),
      message: `The planned slide \`${slide.id}\` is not in presentation.json yet.`,
      hint: `Create it with \`slidebreeze add slide ${slide.id}\`, or remove it from the outline.`,
    });
  }
  deck.forEach((id, index) => {
    if (planned.has(id)) return;
    issues.push({
      severity: "warning",
      rule: "slide-not-planned",
      file: PRESENTATION_FILE,
      ...locateKey(manifest, ["slides", index]),
      key: formatPath(["slides", index]),
      message: `The slide \`${id}\` of presentation.json is not in the outline.`,
      hint: "Add it to a chapter of outline.yaml with its intent, or remove it from the deck.",
    });
  });
  return issues;
}

/** `outline.yaml` first, then `presentation.json`; each by place in the file. */
function sortIssues(issues: readonly ReportIssue[]): ReportIssue[] {
  const order = (file: string): number => (file === OUTLINE_FILE ? 0 : 1);
  return [...issues].sort(
    (a, b) =>
      order(a.file) - order(b.file) ||
      (a.line ?? 0) - (b.line ?? 0) ||
      (a.column ?? 0) - (b.column ?? 0),
  );
}

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

/** One line that says what the plan holds, after the text report. */
export function formatPlan(plan: OutlineSummary): string {
  const target = plan.target
    ? `target ${plan.target.min} to ${plan.target.max} slides`
    : "without a slide-count target";
  return `Plan: ${plural(plan.slides, "slide")} in ${plural(plan.chapters, "chapter")} for ${plural(plan.duration, "minute")}, ${target}.\n`;
}
