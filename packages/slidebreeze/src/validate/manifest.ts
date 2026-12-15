import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { checkSlideFolders } from "../build/project.ts";
import type { ReportIssue } from "../cli/report.ts";
import { formatPath, type Issue, ProjectFileError } from "../schema/errors.ts";
import {
  isInsideProject,
  isLanguageTag,
  isValidId,
  normalizeDir,
  PRESENTATION_FILE,
  type Presentation,
  parsePresentation,
} from "../schema/presentation.ts";
import { locateKey } from "./positions.ts";

/** A slide the review can look into: its id and its folder, which exists and has both files. */
export interface SlideRef {
  readonly id: string;
  /** Folder relative to the root, in POSIX form: `slides/01-intro`. */
  readonly dir: string;
}

export interface ManifestResult {
  readonly issues: ReportIssue[];
  /** Every slide id listed, for `--slide`, even those whose folder is broken. */
  readonly ids: string[];
  /** The slides whose folder can be reviewed. */
  readonly slides: SlideRef[];
  /** Language of `count` numbers (spec §11.2); "en" when the manifest does not say. */
  readonly lang: string;
  /** `theme.colors`, for hints about colors written by hand. */
  readonly colors: Readonly<Record<string, string>>;
  /** Whether `theme.dark` exists, so `dark:` variants generate CSS (spec §12). */
  readonly dark: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The same message `dev` and `build` give, without the file name the report already shows. */
function toReportIssue(issue: Issue, source: string): ReportIssue {
  const position = locateKey(source, issue.path);
  const hasPath = issue.path.length > 0;
  return {
    severity: "error",
    rule: "manifest",
    file: PRESENTATION_FILE,
    ...position,
    ...(hasPath ? { key: formatPath(issue.path) } : {}),
    message: hasPath
      ? `\`${formatPath(issue.path)}\` ${issue.message}`
      : `${PRESENTATION_FILE} ${issue.message}`,
  };
}

/**
 * What can still be read from a manifest that breaks the schema, so the slides are reviewed
 * anyway: the entries of `slides` with a valid id and a folder inside the project.
 */
function salvage(data: unknown): Pick<Presentation, "slides" | "lang"> & {
  colors: Record<string, string>;
} {
  const raw = isRecord(data) ? data : {};
  const seen = new Set<string>();
  const folders = new Set<string>();
  const slides = (Array.isArray(raw.slides) ? raw.slides : []).flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const { id, dir } = entry;
    if (typeof id !== "string" || typeof dir !== "string") return [];
    if (!isValidId(id) || !isInsideProject(dir)) return [];
    if (seen.has(id) || folders.has(normalizeDir(dir))) return [];
    seen.add(id);
    folders.add(normalizeDir(dir));
    return [{ id, dir }];
  });
  const lang = typeof raw.lang === "string" && isLanguageTag(raw.lang) ? raw.lang : "en";
  const theme = isRecord(raw.theme) ? raw.theme : {};
  const colors = Object.fromEntries(
    Object.entries(isRecord(theme.colors) ? theme.colors : {}).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  return { slides: slides as Presentation["slides"], lang, colors };
}

/**
 * `presentation.json` against its schema and the slide folders on disk (spec §7.2, §7.3, §19),
 * with the messages of `dev` and `build`. A broken manifest is reported and its slides are still
 * reviewed as far as they can be.
 */
export function checkManifest(root: string): ManifestResult {
  const source = readFileSync(resolve(root, PRESENTATION_FILE), "utf8");
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch (error) {
    const issue = { path: [], message: `is not valid JSON: ${(error as Error).message}` };
    return {
      issues: [toReportIssue(issue, source)],
      ids: [],
      slides: [],
      lang: "en",
      colors: {},
      dark: false,
    };
  }

  const issues: ReportIssue[] = [];
  let presentation: Pick<Presentation, "slides" | "lang">;
  let colors: Record<string, string>;
  try {
    const parsed = parsePresentation(data);
    presentation = parsed;
    colors = { ...parsed.theme?.colors };
  } catch (error) {
    if (!(error instanceof ProjectFileError)) throw error;
    issues.push(...error.issues.map((issue) => toReportIssue(issue, source)));
    ({ colors, ...presentation } = salvage(data));
  }

  const folderIssues = checkSlideFolders(root, presentation as Presentation);
  issues.push(...folderIssues.map((issue) => toReportIssue(issue, source)));
  const broken = new Set(folderIssues.map((issue) => issue.path[1]));
  const slides = presentation.slides
    .filter((_, index) => !broken.has(index))
    .map(({ id, dir }) => ({ id, dir: normalizeDir(dir) }));
  return {
    issues,
    ids: presentation.slides.map((slide) => slide.id),
    slides,
    lang: presentation.lang,
    colors,
    dark: isRecord(data) && isRecord(data.theme) && isRecord(data.theme.dark),
  };
}
