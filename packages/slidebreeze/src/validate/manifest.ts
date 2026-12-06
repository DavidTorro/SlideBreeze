import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReportIssue } from "../cli/report.ts";
import { formatPath, ProjectFileError } from "../schema/errors.ts";
import { PRESENTATION_FILE, parsePresentation } from "../schema/presentation.ts";

/** A slide of the manifest, as far as the review can trust it. */
export interface SlideRef {
  readonly id: string;
  readonly dir: string;
}

export interface ManifestResult {
  readonly issues: ReportIssue[];
  readonly slides: SlideRef[];
}

/** `presentation.json` against its schema (spec §7.2), with the messages of `dev` and `build`. */
export function checkManifest(root: string): ManifestResult {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(resolve(root, PRESENTATION_FILE), "utf8"));
  } catch (error) {
    return {
      issues: [
        {
          severity: "error",
          rule: "manifest",
          file: PRESENTATION_FILE,
          message: `is not valid JSON: ${(error as Error).message}`,
        },
      ],
      slides: [],
    };
  }
  try {
    const presentation = parsePresentation(data);
    return { issues: [], slides: presentation.slides.map(({ id, dir }) => ({ id, dir })) };
  } catch (error) {
    if (!(error instanceof ProjectFileError)) throw error;
    return {
      issues: error.issues.map((issue) => ({
        severity: "error",
        rule: "manifest",
        file: PRESENTATION_FILE,
        ...(issue.path.length > 0 ? { key: formatPath(issue.path) } : {}),
        message:
          issue.path.length > 0 ? `\`${formatPath(issue.path)}\` ${issue.message}` : issue.message,
      })),
      slides: [],
    };
  }
}
