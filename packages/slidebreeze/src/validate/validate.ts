import { createReport, type Report, type ReportIssue } from "../cli/report.ts";
import { didYouMean } from "../schema/errors.ts";
import { PRESENTATION_FILE } from "../schema/presentation.ts";
import { checkMissingFiles } from "./assets.ts";
import { checkCountNumbers } from "./count.ts";
import { checkGlobalCss, checkSlideCss } from "./css.ts";
import { checkLiteralText } from "./literal-text.ts";
import { checkManifest } from "./manifest.ts";
import { loadSlide } from "./slide.ts";
import { checkTextKeys } from "./text-keys.ts";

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
 * Reviews the presentation at `root` and returns every problem found, in this order: the
 * manifest, each slide in the order of the manifest, then the shared files.
 *
 * @throws UnknownSlideError when `options.slide` is not a slide of the presentation.
 */
export function validateProject(root: string, options: ValidateOptions = {}): Report {
  const manifest = checkManifest(root);
  const only = options.slide;
  if (only !== undefined && !manifest.ids.includes(only)) {
    throw new UnknownSlideError(only, manifest.ids);
  }

  const issues: ReportIssue[] = [...manifest.issues];
  for (const ref of manifest.slides) {
    const slide = loadSlide(root, ref);
    issues.push(...slide.issues);
    issues.push(...checkSlideCss(root, ref));
    issues.push(...checkTextKeys(slide));
    issues.push(...checkMissingFiles(root, slide));
    issues.push(...checkCountNumbers(slide, manifest.lang));
    for (const code of slide.code) issues.push(...checkLiteralText(code, ref.id, slide.yamlFile));
  }
  issues.push(...checkGlobalCss(root));

  // With --slide, only that slide's files and the manifest are reported.
  return createReport(
    only === undefined
      ? issues
      : issues.filter((issue) => issue.slide === only || issue.file === PRESENTATION_FILE),
  );
}
