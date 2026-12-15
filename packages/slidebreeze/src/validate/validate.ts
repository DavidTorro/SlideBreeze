import { writeTextTypes } from "../build/text-types.ts";
import { createReport, type Report, type ReportIssue } from "../cli/report.ts";
import { didYouMean } from "../schema/errors.ts";
import { PRESENTATION_FILE } from "../schema/presentation.ts";
import { checkAccessibility } from "./accessibility.ts";
import { checkMissingFiles } from "./assets.ts";
import { checkCanvas } from "./canvas.ts";
import { checkCountNumbers } from "./count.ts";
import { checkGlobalCss, checkSlideCss } from "./css.ts";
import { checkGraphics } from "./graphics.ts";
import { checkLiteralText } from "./literal-text.ts";
import { checkManifest } from "./manifest.ts";
import { checkRemote } from "./remote.ts";
import { type LoadedSlide, loadSlide } from "./slide.ts";
import { checkTextKeys } from "./text-keys.ts";
import { checkVisualInputs } from "./visual-inputs.ts";

/**
 * `slidebreeze validate` (spec §14.1): the static review of a presentation. It reads the files and
 * parses them, without a browser and without starting Vite, so it takes about a second. It is the
 * first step of the self-correction loop of §14.2: write → validate → check → fix.
 */

export interface ValidateOptions {
  /** Review only this slide (and the manifest). */
  readonly slide?: string;
  /**
   * Write the types of every `text.yaml` that can be read to `.slidebreeze/types/` (spec §8.3),
   * whatever else the review finds, so the editor and `tsc` know the texts.
   */
  readonly writeTypes?: boolean;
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
  const slides: LoadedSlide[] = [];
  for (const ref of manifest.slides) {
    const slide = loadSlide(root, ref);
    slides.push(slide);
    issues.push(...slide.issues);
    issues.push(...checkSlideCss(root, ref));
    issues.push(...checkTextKeys(slide));
    issues.push(...checkMissingFiles(root, slide));
    issues.push(...checkVisualInputs(root, slide));
    issues.push(...checkCountNumbers(slide, manifest.lang));
    for (const code of slide.code) {
      issues.push(...checkLiteralText(code, ref.id, slide.yamlFile));
      issues.push(...checkAccessibility(code, ref.id));
      issues.push(...checkGraphics(code, ref.id));
    }
  }
  if (options.writeTypes) {
    for (const slide of slides) if (slide.yaml !== undefined) writeTextTypes(root, [slide.ref.dir]);
  }
  issues.push(...checkGlobalCss(root));
  issues.push(...checkCanvas(root, slides, manifest.colors, manifest.dark));
  issues.push(...checkRemote(root, slides));

  // With --slide, only that slide's files and the manifest are reported.
  const kept =
    only === undefined
      ? issues
      : issues.filter((issue) => issue.slide === only || issue.file === PRESENTATION_FILE);
  return createReport(sortIssues(kept, manifest.ids));
}

/** The manifest first, then each slide in the order of the manifest, then shared files; by place. */
function sortIssues(issues: readonly ReportIssue[], ids: readonly string[]): ReportIssue[] {
  const group = (issue: ReportIssue): number => {
    if (issue.file === PRESENTATION_FILE) return -1;
    const index = issue.slide === undefined ? -1 : ids.indexOf(issue.slide);
    return index === -1 ? ids.length : index;
  };
  return [...issues].sort(
    (a, b) =>
      group(a) - group(b) ||
      (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) ||
      (a.line ?? 0) - (b.line ?? 0) ||
      (a.column ?? 0) - (b.column ?? 0),
  );
}
