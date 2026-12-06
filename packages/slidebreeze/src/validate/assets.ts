import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { IMAGE_PATH, NOT_LOCAL } from "../build/yaml-module.ts";
import type { ReportIssue } from "../cli/report.ts";
import { formatPath } from "../schema/errors.ts";
import type { LoadedSlide } from "./slide.ts";

/**
 * Values of `text.yaml` that are files of the slide folder (spec §8.3): relative paths ending in an
 * image extension. Video paths join them when the build embeds video (full-build, S6).
 */
const isLocalFile = (value: unknown): value is string =>
  typeof value === "string" && IMAGE_PATH.test(value) && !NOT_LOCAL.test(value);

/** Calls `visit` with every value of the YAML data and its path. */
export function eachValue(
  value: unknown,
  visit: (value: unknown, path: (string | number)[]) => void,
  path: (string | number)[] = [],
): void {
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) eachValue(item, visit, [...path, index]);
  } else if (typeof value === "object" && value !== null) {
    for (const [key, item] of Object.entries(value)) eachValue(item, visit, [...path, key]);
  } else {
    visit(value, path);
  }
}

/** Every image path of a slide's `text.yaml` that does not exist is an error (spec §8.3). */
export function checkMissingFiles(root: string, slide: LoadedSlide): ReportIssue[] {
  const { yaml, ref, yamlFile } = slide;
  if (yaml === undefined) return [];
  const issues: ReportIssue[] = [];
  eachValue(yaml.data, (value, path) => {
    if (!isLocalFile(value) || existsSync(resolve(root, ref.dir, value))) return;
    const position = yaml.positionOf(path);
    issues.push({
      severity: "error",
      rule: "missing-file",
      file: yamlFile,
      ...(position ? { line: position.line, column: position.col } : {}),
      key: formatPath(path),
      slide: ref.id,
      message: `Image not found: \`${value}\`.`,
      hint: "Check the path, which starts at the slide folder, or add the image.",
    });
  });
  return issues;
}
