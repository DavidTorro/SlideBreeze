import { styleText } from "node:util";

/**
 * The report of `validate` and `check` (spec §14.1, §14.2): readable text with colors for people,
 * one JSON object for agents (`--json`). Errors end the command with exit code 1, warnings with 0.
 */

export type Severity = "error" | "warning";

/** One problem. Only `severity`, `rule`, `file` and `message` are always there. */
export interface ReportIssue {
  readonly severity: Severity;
  /** Short, stable name of the rule that found it: `missing-key`, `vw-vh`… */
  readonly rule: string;
  /** Path relative to the project root, with forward slashes. */
  readonly file: string;
  /** 1-based line. */
  readonly line?: number;
  /** 1-based column. */
  readonly column?: number;
  /** The YAML key (`metrics[2].value`) or manifest field the problem is about. */
  readonly key?: string;
  /** Id of the slide the file belongs to. */
  readonly slide?: string;
  /** Step of the slide where it shows (`check` only). */
  readonly step?: number;
  readonly message: string;
  /** What to do about it. */
  readonly hint?: string;
}

export interface Report {
  /** True when there are no errors; warnings do not count. */
  readonly ok: boolean;
  readonly errors: number;
  readonly warnings: number;
  readonly issues: readonly ReportIssue[];
}

export function createReport(issues: readonly ReportIssue[]): Report {
  const errors = issues.filter((issue) => issue.severity === "error").length;
  return { ok: errors === 0, errors, warnings: issues.length - errors, issues: [...issues] };
}

/** 1 when the report has errors, 0 otherwise (spec §14.2). */
export const reportExitCode = (report: Report): number => (report.ok ? 0 : 1);

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

/** `file:line:column`, leaving out what is not known. */
export function issuePlace(issue: ReportIssue): string {
  if (issue.line === undefined) return issue.file;
  if (issue.column === undefined) return `${issue.file}:${issue.line}`;
  return `${issue.file}:${issue.line}:${issue.column}`;
}

export interface FormatOptions {
  /** Color the severity and the summary (ANSI codes). */
  readonly color: boolean;
}

/**
 * The report as text: one block per issue (severity, place, rule; message; key; hint) and a final
 * count, or "No problems found.".
 */
export function formatReport(report: Report, { color }: FormatOptions): string {
  const paint = (format: Parameters<typeof styleText>[0], text: string): string =>
    color ? styleText(format, text, { validateStream: false }) : text;

  if (report.issues.length === 0) return `${paint("green", "No problems found.")}\n`;

  const blocks = report.issues.map((issue) => {
    const severity =
      issue.severity === "error" ? paint(["bold", "red"], "error") : paint("yellow", "warning");
    const lines = [
      `${severity} ${paint("bold", issuePlace(issue))} ${paint("dim", `[${issue.rule}]`)}`,
      `  ${issue.message}`,
    ];
    if (issue.key !== undefined) lines.push(`  ${paint("dim", "key:")} ${issue.key}`);
    if (issue.hint !== undefined) lines.push(`  ${paint("dim", "hint:")} ${issue.hint}`);
    return lines.join("\n");
  });
  const summary = `${plural(report.errors, "error")}, ${plural(report.warnings, "warning")}.`;
  const painted = report.errors > 0 ? paint(["bold", "red"], summary) : paint("yellow", summary);
  return `${blocks.join("\n\n")}\n\n${painted}\n`;
}

/** Whether the text report should be colored: a terminal that has not asked for no colors. */
export const useColor = (stream: NodeJS.WriteStream = process.stdout): boolean =>
  stream.isTTY === true && !process.env.NO_COLOR && process.env.TERM !== "dumb";
