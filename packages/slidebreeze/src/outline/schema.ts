/**
 * The schema of the optional `outline.yaml` (wow-capabilities.md S3): the editorial plan of a deck
 * before or while its slides are made. It is a planning aid for the person and the AI writing the
 * deck; nothing in it reaches the final HTML, and `presentation.json` and `text.yaml` keep their
 * formats. Build-time only, like the presentation schema.
 */
import { z } from "zod";
import { didYouMean, formatPath, issuesFromZod, ProjectFileError } from "../schema/errors.ts";
import { isValidId } from "../schema/presentation.ts";

/** The name of the file, at the root of the project. */
export const OUTLINE_FILE = "outline.yaml";

/**
 * The kinds of composition a slide can plan. A closed list, so a typo is caught and repetition can
 * be measured; each names a layout idea, not a template.
 */
export const COMPOSITIONS = [
  "cover",
  "section",
  "statement",
  "big-number",
  "list",
  "split",
  "comparison",
  "matrix",
  "chart",
  "diagram",
  "timeline",
  "process",
  "table",
  "code",
  "quote",
  "image",
  "scene",
  "interactive",
  "demo",
  "summary",
  "closing",
] as const;
export type Composition = (typeof COMPOSITIONS)[number];

const NOT_BLANK = /\S/;

/** "is missing: add …" when the key is absent, "must be …" when the value is wrong. */
const expected =
  (what: string) =>
  (issue: { input?: unknown }): string =>
    issue.input === undefined ? `is missing: add ${what}` : `must be ${what}`;

const text = (what: string) =>
  z.string({ error: expected(what) }).regex(NOT_BLANK, { error: expected(what), abort: true });

const id = (example: string) =>
  z
    .string({ error: expected(`an id made of letters, digits, "-" or "_", like "${example}"`) })
    .refine(isValidId, {
      error: `must be an id made of letters, digits, "-" or "_", like "${example}"`,
      abort: true,
    });

const count = (what: string) =>
  z
    .number({ error: expected(what) })
    .int({ error: `must be ${what}` })
    .min(1, { error: `must be ${what}` });

const composition = z.enum(COMPOSITIONS, {
  error: (issue) => {
    if (issue.input === undefined) return 'is missing: add a composition like "split"';
    const suggestion =
      typeof issue.input === "string" ? didYouMean(issue.input, COMPOSITIONS) : undefined;
    return suggestion
      ? `is not a composition. Did you mean \`${suggestion}\`?`
      : `is not a composition: use one of ${COMPOSITIONS.map((name) => `\`${name}\``).join(", ")}.`;
  },
});

const sourceSchema = z.strictObject(
  {
    id: id("spec"),
    title: text('the title of the source, like "Quarterly report"'),
    ref: text('where the source is, like "docs/report.md" or a web address').optional(),
    required: z.boolean({ error: expected("true or false") }).optional(),
  },
  { error: expected('a source like { id: "spec", title: "Specification" }') },
);

const slideSchema = z.strictObject(
  {
    id: id("intro"),
    intent: text('the one idea of the slide, like "Revenue tripled in a year"'),
    composition,
    sources: z
      .array(id("spec"), { error: expected("a list of source ids, like [spec]") })
      .optional(),
  },
  { error: expected('a slide like { id: "intro", intent: "…", composition: "cover" }') },
);

const chapterSchema = z.strictObject(
  {
    id: id("why"),
    title: text('the title of the chapter, like "Why it matters"'),
    slides: z
      .array(slideSchema, { error: expected("a list of planned slides") })
      .min(1, { error: "must plan at least one slide" }),
  },
  { error: expected('a chapter like { id: "why", title: "Why it matters", slides: [] }') },
);

const targetSchema = z
  .strictObject(
    {
      min: count("a whole number of slides of 1 or more, like 12"),
      max: count("a whole number of slides of 1 or more, like 16"),
      reason: text(
        "why this many slides, like the person asked for a detailed deck or the sources cover many topics",
      ),
    },
    { error: expected("an object with min, max and reason") },
  )
  .superRefine((target, ctx) => {
    if (target.max < target.min) {
      ctx.addIssue({
        code: "custom",
        path: ["max"],
        message: `must be at least \`target.min\` (${target.min})`,
      });
    }
  });

export const outlineSchema = z
  .strictObject(
    {
      audience: text('who the deck is for, like "Engineering leads new to the product"'),
      purpose: text('what the audience should know or decide, like "Approve the pilot"'),
      duration: z
        .number({ error: expected("the length of the talk in minutes, like 20") })
        .positive({ error: "must be the length of the talk in minutes, like 20" }),
      target: targetSchema.optional(),
      sources: z.array(sourceSchema, { error: expected("a list of sources") }).optional(),
      chapters: z
        .array(chapterSchema, {
          error: expected(
            'a list of chapters, like [{ id: "why", title: "Why it matters", slides: [] }]',
          ),
        })
        .min(1, { error: "must have at least one chapter" }),
    },
    { error: expected("keys: audience, purpose, duration and chapters") },
  )
  .superRefine((outline, ctx) => {
    // Ids name things other parts cite, so each must be unique in its kind.
    const unique = (kind: string, entries: { id: string; at: (string | number)[] }[]): void => {
      const seen = new Map<string, (string | number)[]>();
      for (const { id, at } of entries) {
        const first = seen.get(id);
        if (first === undefined) seen.set(id, at);
        else {
          ctx.addIssue({
            code: "custom",
            path: [...at, "id"],
            message: `repeats the id "${id}" of ${formatPath(first)}: every ${kind} needs its own id`,
          });
        }
      }
    };
    unique(
      "source",
      (outline.sources ?? []).map((source, index) => ({ id: source.id, at: ["sources", index] })),
    );
    unique(
      "chapter",
      outline.chapters.map((chapter, index) => ({ id: chapter.id, at: ["chapters", index] })),
    );
    unique(
      "slide",
      outline.chapters.flatMap((chapter, index) =>
        chapter.slides.map((slide, position) => ({
          id: slide.id,
          at: ["chapters", index, "slides", position],
        })),
      ),
    );
  });

/** A valid `outline.yaml`. */
export type Outline = z.output<typeof outlineSchema>;
export type PlannedSlide = Outline["chapters"][number]["slides"][number];

/**
 * Checks the parsed content of `outline.yaml`. Throws a `ProjectFileError` that lists every
 * problem with its field path and a hint.
 */
export function parseOutline(data: unknown): Outline {
  const result = outlineSchema.safeParse(data);
  if (!result.success) {
    throw new ProjectFileError(OUTLINE_FILE, issuesFromZod(result.error, outlineSchema));
  }
  return result.data;
}
