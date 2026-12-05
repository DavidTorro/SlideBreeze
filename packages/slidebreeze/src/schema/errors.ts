import { z } from "zod";

/** Where a problem is: keys and list positions from the root of the file. */
export type IssuePath = readonly (string | number)[];

/** One problem in a project file. `message` reads after the path: "must be …", "is missing: …". */
export interface Issue {
  readonly path: IssuePath;
  readonly message: string;
}

/**
 * A project file with problems. The message has one line per problem, each naming the file, the
 * field and what to do, e.g. «presentation.json: `slides[1].dir` must be a folder path like
 * "slides/02-data"». `dev` shows it in Vite's overlay; `validate` (phase 2) reuses it.
 */
export class ProjectFileError extends Error {
  readonly file: string;
  readonly issues: readonly Issue[];

  constructor(file: string, issues: readonly Issue[]) {
    super(issues.map((issue) => formatIssue(file, issue)).join("\n"));
    this.name = "ProjectFileError";
    this.file = file;
    this.issues = issues;
  }
}

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** `["slides", 1, "dir"]` → `slides[1].dir`; keys with spaces are quoted: `colors["bg color"]`. */
export function formatPath(path: IssuePath): string {
  return path
    .map((part, index) => {
      if (typeof part === "number") return `[${part}]`;
      if (!IDENTIFIER.test(part)) return `[${JSON.stringify(part)}]`;
      return index === 0 ? part : `.${part}`;
    })
    .join("");
}

export const formatIssue = (file: string, issue: Issue): string =>
  issue.path.length === 0
    ? `${file} ${issue.message}`
    : `${file}: \`${formatPath(issue.path)}\` ${issue.message}`;

/** Edit distance between two words (insertions, deletions and substitutions). */
function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}

/** The candidate closest to a misspelled word, if one is close enough to be a typo. */
export function didYouMean(word: string, candidates: readonly string[]): string | undefined {
  const limit = Math.max(2, Math.floor(word.length / 3));
  let best: { candidate: string; score: number } | undefined;
  for (const candidate of candidates) {
    const score = distance(word.toLowerCase(), candidate.toLowerCase());
    if (score <= limit && (best === undefined || score < best.score)) best = { candidate, score };
  }
  return best?.candidate;
}

/** The keys an object accepts at `path` inside `schema`, for "Did you mean" hints. */
function keysAt(schema: z.ZodType, path: IssuePath): string[] {
  let current: z.ZodType | undefined = schema;
  for (const part of [...path, undefined]) {
    while (current instanceof z.ZodOptional || current instanceof z.ZodDefault) {
      current = current.unwrap() as z.ZodType;
    }
    if (part === undefined) break;
    if (current instanceof z.ZodArray) current = current.element as z.ZodType;
    else if (current instanceof z.ZodObject) current = current.shape[part] as z.ZodType;
    else return [];
  }
  return current instanceof z.ZodObject ? Object.keys(current.shape) : [];
}

const list = (keys: readonly string[]): string => keys.map((key) => `\`${key}\``).join(", ");

/** Turns Zod's issues into project file issues with a clear message and a hint. */
export function issuesFromZod(error: z.ZodError, schema: z.ZodType): Issue[] {
  return error.issues.flatMap((issue): Issue[] => {
    if (issue.code === "unrecognized_keys") {
      const known = keysAt(schema, issue.path as IssuePath);
      return issue.keys.map((key) => {
        const suggestion = didYouMean(key, known);
        return {
          path: [...(issue.path as IssuePath), key],
          message: suggestion
            ? `is not a known key. Did you mean \`${suggestion}\`?`
            : `is not a known key: remove it or use one of ${list(known)}.`,
        };
      });
    }
    if (issue.code === "invalid_key") {
      // A record key that breaks its rule: the message names the key, the path its parent.
      const key = issue.path.at(-1);
      return issue.issues.map((inner) => ({
        path: issue.path.slice(0, -1) as IssuePath,
        message: `key ${JSON.stringify(key)} ${inner.message}`,
      }));
    }
    return [{ path: issue.path as IssuePath, message: issue.message }];
  });
}
