import type { ReportIssue } from "../cli/report.ts";
import { formatPath } from "../schema/errors.ts";
import type { LoadedSlide } from "./slide.ts";
import { ITEM, type Segment } from "./text-usage.ts";

/** Keys every slide may have without the design reading them: the speaker notes (spec §8.3). */
const UNREAD_KEYS = new Set(["notes"]);
/** Keys tools probe on any object; reading them never fails at runtime (runtime/slide.ts). */
const PROBED_KEYS = new Set(["then", "toJSON", "$$typeof", "asymmetricMatch", "nodeType"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A path with every list position written as an item (`points.0` → `points[]`), for matching. */
type Generic = readonly Segment[];
const generic = (path: readonly Segment[]): Generic =>
  path.map((part) => (typeof part === "number" ? ITEM : part));
const startsWith = (path: Generic, prefix: Generic): boolean =>
  prefix.length <= path.length && prefix.every((part, index) => path[index] === part);

export interface ResolvedAccess {
  /** Every value the access reaches, with its real path (`metrics[2].value`). */
  readonly values: { path: (string | number)[]; value: unknown }[];
  /** Real paths of keys the YAML does not have. */
  readonly missing: (string | number)[][];
  /** How much of the path names keys and items of the YAML; the rest reads a value's methods. */
  readonly depth: number;
}

/**
 * Follows an access through the YAML data. Objects must have the key (the runtime throws
 * otherwise); in lists, an item marker goes through every item; anything else on a value
 * (`.map`, `.length`) ends the access.
 */
export function resolveAccess(data: unknown, path: readonly Segment[]): ResolvedAccess {
  let current = [{ path: [] as (string | number)[], value: data }];
  const missing: (string | number)[][] = [];
  let depth = 0;
  for (const segment of path) {
    const next: typeof current = [];
    for (const { path: at, value } of current) {
      if (segment === ITEM) {
        if (Array.isArray(value)) {
          for (const [index, item] of value.entries())
            next.push({ path: [...at, index], value: item });
        }
      } else if (isRecord(value)) {
        if (Object.hasOwn(value, segment))
          next.push({ path: [...at, segment], value: value[segment] });
        else if (!PROBED_KEYS.has(String(segment))) missing.push([...at, segment]);
      } else if (Array.isArray(value) && typeof segment === "number" && segment < value.length) {
        next.push({ path: [...at, segment], value: value[segment] });
      }
    }
    if (next.length === 0) break;
    current = next;
    depth++;
  }
  return { values: current, missing, depth };
}

/**
 * The design against `text.yaml` (spec §8.3): a key the design reads and the YAML lacks is an
 * error at the line of `slide.tsx`; a key of the YAML no design reads is a warning, except `notes`.
 */
export function checkTextKeys(slide: LoadedSlide): ReportIssue[] {
  const { yaml, usage, main, ref, yamlFile } = slide;
  if (yaml === undefined || usage === undefined || main === undefined) return [];
  const issues: ReportIssue[] = [];
  const used: { path: Generic; whole: boolean }[] = [];
  const reported = new Set<string>();

  for (const access of usage.accesses) {
    const { missing, depth } = resolveAccess(yaml.data, access.path);
    for (const path of missing) {
      const key = formatPath(path);
      if (reported.has(key)) continue;
      reported.add(key);
      issues.push({
        severity: "error",
        rule: "missing-key",
        file: main.file,
        ...main.at(access.node),
        key,
        slide: ref.id,
        message: `Missing text \`${key}\` in ${yamlFile}.`,
        hint: "Add it to the YAML or remove it from slide.tsx.",
      });
    }
    // An access that stops early on a value (`text.list.length`) uses all it reached; one that
    // stops at a missing key uses nothing more.
    const reachedAll = depth === access.path.length;
    const whole = reachedAll ? access.whole : missing.length === 0;
    used.push({ path: generic(access.path.slice(0, depth)), whole });
  }

  const isUsed = (path: Generic): boolean =>
    used.some((use) => startsWith(use.path, path) || (use.whole && startsWith(path, use.path)));
  const seen = new Set<string>();
  const visit = (value: unknown, path: (string | number)[]): void => {
    if (Array.isArray(value)) {
      for (const [index, item] of value.entries()) visit(item, [...path, index]);
      return;
    }
    if (!isRecord(value)) return;
    for (const [key, item] of Object.entries(value)) {
      const at = [...path, key];
      if (path.length === 0 && UNREAD_KEYS.has(key)) continue;
      const shape = generic(at);
      const id = shape.map(String).join("\u0000");
      if (!isUsed(shape)) {
        if (!seen.has(id)) {
          seen.add(id);
          const position = yaml.positionOf(at);
          issues.push({
            severity: "warning",
            rule: "unused-key",
            file: yamlFile,
            ...(position ? { line: position.line, column: position.col } : {}),
            key: formatPath(at),
            slide: ref.id,
            message: `\`${formatPath(at)}\` is in ${yamlFile} but slide.tsx does not use it.`,
            hint: "Use it in the design or remove it from the YAML (`notes` is the place for speaker notes).",
          });
        }
        continue;
      }
      visit(item, at);
    }
  };
  visit(yaml.data, []);
  return issues;
}
