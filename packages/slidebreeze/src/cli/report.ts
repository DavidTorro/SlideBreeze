/**
 * The report of `validate` and `check` (spec §14.2): readable text with colors by default, one JSON
 * object with `--json` for agents. Errors end with exit code 1; warnings alone, with 0.
 */

export type Severity = "error" | "warning";

/** One problem found in a presentation. */
export interface Issue {
  readonly severity: Severity;
  /** Short, stable name of the rule (`text-overflow`, `contrast`…). */
  readonly rule: string;
  /** Path relative to the presentation root, POSIX. */
  readonly file: string;
  /** 1-based. */
  readonly line?: number;
  /** 0-based, as in code frames. */
  readonly column?: number;
  /** The `text.yaml` key the problem comes from (`title`, `points.0`). */
  readonly key?: string;
  /** The slide id. */
  readonly slide?: string;
  /** How many steps were revealed (`check` only). */
  readonly step?: number;
  readonly message: string;
  /** How to fix it. */
  readonly hint?: string;
}

export interface Report {
  /** No errors (warnings do not count). */
  readonly ok: boolean;
  readonly errors: number;
  readonly warnings: number;
  readonly issues: readonly Issue[];
}

/** Errors first, then warnings, each in the order they were found. */
export function createReport(issues: readonly Issue[]): Report {
  const errors = issues.filter((issue) => issue.severity === "error");
  const warnings = issues.filter((issue) => issue.severity === "warning");
  return {
    ok: errors.length === 0,
    errors: errors.length,
    warnings: warnings.length,
    issues: [...errors, ...warnings],
  };
}

export const reportExitCode = (report: Report): number => (report.ok ? 0 : 1);

/** Whether to print colors: a terminal, and no `NO_COLOR` (https://no-color.org). */
export const useColor = (stream: { isTTY?: boolean }): boolean =>
  stream.isTTY === true && !process.env.NO_COLOR;

const STYLES = { red: [31, 39], yellow: [33, 39], cyan: [36, 39], dim: [2, 22], bold: [1, 22] };
type Style = keyof typeof STYLES;

/** `file:line:column`, as editors and terminals link it. */
const location = (issue: Issue): string =>
  issue.line === undefined
    ? issue.file
    : `${issue.file}:${issue.line}${issue.column === undefined ? "" : `:${issue.column}`}`;

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * The report as text: each problem with its severity, `file:line:column`, the YAML key, the slide
 * and step, the message and the hint; the count at the end.
 */
export function formatReport(report: Report, { color = false }: { color?: boolean } = {}): string {
  const paint = (style: Style, text: string): string => {
    if (!color) return text;
    const [open, close] = STYLES[style];
    return `\u001b[${open}m${text}\u001b[${close}m`;
  };
  const lines: string[] = [];
  for (const issue of report.issues) {
    const severity =
      issue.severity === "error" ? paint("red", "error  ") : paint("yellow", "warning");
    const where = [
      paint("cyan", location(issue)),
      ...(issue.key === undefined ? [] : [`key ${paint("bold", issue.key)}`]),
      ...(issue.slide === undefined
        ? []
        : [issue.step === undefined ? `slide ${issue.slide}` : `${issue.slide}@${issue.step}`]),
      paint("dim", `[${issue.rule}]`),
    ];
    lines.push(`${severity} ${where.join("  ")}`);
    for (const line of issue.message.split("\n")) lines.push(`        ${line}`);
    if (issue.hint !== undefined) lines.push(`        ${paint("dim", `Hint: ${issue.hint}`)}`);
    lines.push("");
  }
  const count = `${plural(report.errors, "error")}, ${plural(report.warnings, "warning")}`;
  lines.push(report.ok ? count : paint("red", count));
  return lines.join("\n");
}
