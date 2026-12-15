import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { expandSections } from "../runtime/sections.ts";
import { type Issue, ProjectFileError } from "../schema/errors.ts";
import {
  normalizeDir,
  PRESENTATION_FILE,
  type Presentation,
  parsePresentation,
} from "../schema/presentation.ts";
import { deriveLetterbox } from "./letterbox.ts";

/** Playback entries include generated covers (empty dir, cover title), unlike authored slide folders. */
export function playbackSlides(presentation: Pick<Presentation, "slides" | "sections">) {
  return expandSections<Presentation["slides"][number] & { cover?: string }>(
    presentation.slides,
    presentation.sections,
    (title, id) => ({ id, dir: "", cover: title }),
  );
}

/** A slide folder as a clean POSIX path relative to the root, e.g. `slides/01-intro`. */
export const slideDir = normalizeDir;

/** Files every slide folder has (spec §7.1). */
export const SLIDE_FILES = ["slide.tsx", "text.yaml"] as const;

const isInside = (root: string, path: string): boolean => {
  const rel = relative(root, path);
  return rel !== "" && rel.split(sep)[0] !== ".." && !isAbsolute(rel);
};

/**
 * What the schema cannot know without the disk: each slide folder exists, stays inside the project
 * once links are followed (spec §19) and has `slide.tsx` and `text.yaml` (spec §7.1).
 */
export function checkSlideFolders(root: string, presentation: Presentation): Issue[] {
  const realRoot = realpathSync(root);
  return presentation.slides.flatMap((slide, index): Issue[] => {
    const dir = normalizeDir(slide.dir);
    const path: Issue["path"] = ["slides", index, "dir"];
    const folder = resolve(root, dir);
    if (!existsSync(folder)) {
      return [
        { path, message: `points to "${dir}", which does not exist: create it or fix the path` },
      ];
    }
    if (!statSync(folder).isDirectory()) {
      return [{ path, message: `points to "${dir}", which is a file, not a folder` }];
    }
    if (!isInside(realRoot, realpathSync(folder))) {
      return [{ path, message: `points to "${dir}", which links outside the project` }];
    }
    const missing = SLIDE_FILES.filter((file) => !existsSync(resolve(folder, file)));
    if (missing.length === 0) return [];
    return [
      {
        path,
        message: `points to "${dir}", which has no ${missing.join(" and no ")}: every slide folder needs slide.tsx and text.yaml`,
      },
    ];
  });
}

/**
 * Reads `presentation.json` from the project root, checks it against the schema and the slide
 * folders on disk, and fills in defaults. Throws a `ProjectFileError` listing every problem.
 */
export function loadPresentation(root: string): Presentation {
  const path = resolve(root, PRESENTATION_FILE);
  if (!existsSync(path)) {
    throw new ProjectFileError(PRESENTATION_FILE, [
      { path: [], message: `was not found in ${root}: every presentation needs one (spec §7.2)` },
    ]);
  }
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new ProjectFileError(PRESENTATION_FILE, [
      { path: [], message: `is not valid JSON: ${(error as Error).message}` },
    ]);
  }
  const presentation = parsePresentation(data);
  const issues = checkSlideFolders(root, presentation);
  if (issues.length > 0) throw new ProjectFileError(PRESENTATION_FILE, issues);
  return presentation;
}

/** What the stage needs from the theme: canvas colors and the band color (spec §9). */
export interface StageTheme {
  /** Theme colors; always has `bg`. */
  colors: Record<string, string>;
  letterbox: string;
}

/** Canvas background when the theme sets none: the browser default, white. */
const DEFAULT_BG = "#FFFFFF";

/** The stage colors of a valid presentation: `bg` defaults to white, the bands derive from it. */
export function stageTheme(presentation: Pick<Presentation, "theme">): StageTheme {
  const colors = { bg: DEFAULT_BG, ...presentation.theme?.colors };
  const letterbox = presentation.theme?.letterbox ?? deriveLetterbox(colors.bg);
  return { colors, letterbox };
}
