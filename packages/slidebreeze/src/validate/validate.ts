import { createReport, type Report, type ReportIssue } from "../cli/report.ts";
import { didYouMean } from "../schema/errors.ts";
import { checkManifest } from "./manifest.ts";

/**
 * `slidebreeze validate` (spec §14.1): the static review of a presentation. It reads the files and
 * parses them, without a browser and without starting Vite, so it takes about a second. It is the
 * first step of the self-correction loop of §14.2: write → validate → check → fix.
 */

export interface ValidateOptions {
  /** Review only this slide (and the manifest). */
  readonly slide?: string;
}

/** `--slide` names a slide that is not in `presentation.json`. */
export class UnknownSlideError extends Error {
  constructor(id: string, ids: readonly string[]) {
    const suggestion = didYouMean(id, ids);
    super(
      `There is no slide \`${id}\` in presentation.json. ` +
        (suggestion
          ? `Did you mean \`${suggestion}\`?`
          : `Its slides are: ${ids.map((each) => `\`${each}\``).join(", ")}.`),
    );
    this.name = "UnknownSlideError";
  }
}

/**
 * Reviews the presentation at `root` and returns every problem found.
 *
 * @throws UnknownSlideError when `options.slide` is not a slide of the presentation.
 */
export function validateProject(root: string, options: ValidateOptions = {}): Report {
  const manifest = checkManifest(root);
  const issues: ReportIssue[] = [...manifest.issues];
  const only = options.slide;
  if (only !== undefined && !manifest.slides.some((slide) => slide.id === only)) {
    throw new UnknownSlideError(
      only,
      manifest.slides.map((slide) => slide.id),
    );
  }
  return createReport(issues);
}
