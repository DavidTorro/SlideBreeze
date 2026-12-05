import { existsSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import type { Issue } from "../schema/errors.ts";
import { normalizeDir, type Presentation } from "../schema/presentation.ts";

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
