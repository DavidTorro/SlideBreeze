// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createReport, formatReport, type ReportIssue, reportExitCode } from "../src/cli/report.ts";

const error: ReportIssue = {
  severity: "error",
  rule: "missing-key",
  file: "slides/01-intro/slide.tsx",
  line: 12,
  column: 7,
  key: "subtitle",
  slide: "intro",
  message: "The design uses `subtitle`, which is not in text.yaml.",
  hint: "Add `subtitle` to slides/01-intro/text.yaml or remove it from slide.tsx.",
};

const warning: ReportIssue = {
  severity: "warning",
  rule: "unused-key",
  file: "slides/01-intro/text.yaml",
  line: 3,
  column: 1,
  key: "extra",
  slide: "intro",
  message: "`extra` is not used by the design.",
};

describe("the report (validate.md S2)", () => {
  it("counts errors and warnings and is ok only without errors", () => {
    expect(createReport([error, warning])).toEqual({
      ok: false,
      errors: 1,
      warnings: 1,
      issues: [error, warning],
    });
    expect(createReport([warning]).ok).toBe(true);
    expect(createReport([]).ok).toBe(true);
  });

  it("exits with 1 when there are errors and 0 with warnings only", () => {
    expect(reportExitCode(createReport([error, warning]))).toBe(1);
    expect(reportExitCode(createReport([warning]))).toBe(0);
    expect(reportExitCode(createReport([]))).toBe(0);
  });

  it("serializes to one JSON object with every field of each issue", () => {
    const json = JSON.parse(JSON.stringify(createReport([error, warning])));
    expect(json).toEqual({ ok: false, errors: 1, warnings: 1, issues: [error, warning] });
  });

  it("prints each issue with its severity, place, rule, key, message and hint", () => {
    const text = formatReport(createReport([error, warning]), { color: false });
    expect(text).toBe(
      [
        "error slides/01-intro/slide.tsx:12:7 [missing-key]",
        "  The design uses `subtitle`, which is not in text.yaml.",
        "  key: subtitle",
        "  hint: Add `subtitle` to slides/01-intro/text.yaml or remove it from slide.tsx.",
        "",
        "warning slides/01-intro/text.yaml:3:1 [unused-key]",
        "  `extra` is not used by the design.",
        "  key: extra",
        "",
        "1 error, 1 warning.",
        "",
      ].join("\n"),
    );
  });

  it("leaves out the parts of the place it does not know", () => {
    const text = formatReport(
      createReport([{ severity: "warning", rule: "x", file: "a.css", line: 4, message: "m" }]),
      { color: false },
    );
    expect(text).toContain("warning a.css:4 [x]\n  m\n");
    expect(text).toContain("0 errors, 1 warning.");
  });

  it("says so when there is nothing to report", () => {
    expect(formatReport(createReport([]), { color: false })).toBe("No problems found.\n");
  });

  it("colors the severity only when asked", () => {
    const colored = formatReport(createReport([error]), { color: true });
    const esc = String.fromCharCode(27);
    expect(colored).toContain(`${esc}[`);
    expect(formatReport(createReport([error]), { color: false })).not.toContain(esc);
  });
});
