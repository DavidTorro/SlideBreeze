/**
 * The schema of `presentation.json` (spec §7.2). Build-time only: Zod never ships in the final
 * HTML (spec §13), so nothing under `runtime/` may import this file.
 */
import { z } from "zod";
import { groupSections } from "../runtime/sections.ts";
import { issuesFromZod, ProjectFileError } from "./errors.ts";

/** Transitions between slides (spec §11.1). Validated here; `animations` gives them behavior. */
export const TRANSITIONS = ["none", "fade", "slide", "zoom"] as const;
export type Transition = (typeof TRANSITIONS)[number];

/** Presentation and slide ids: they name files and folders, so only safe characters. */
const ID = /^[A-Za-z0-9][\w-]*$/;
/** Whether a value can be the id of a presentation or a slide (spec §7.2). */
export const isValidId = (value: string): boolean => ID.test(value);
/** Keys of `theme.colors` and `theme.fonts`: they become CSS variable and class names. */
const SIMPLE_NAME = /^[A-Za-z][\w-]*$/;
/** Font family names end up inside CSS strings, so they are kept to plain characters. */
const FONT_FAMILY = /^[A-Za-z0-9][A-Za-z0-9 -]*$/;
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const NOT_BLANK = /\S/;

/**
 * An error message for a field: "is missing: add …" when the key is absent, "must be …" when the
 * value is wrong. The error formatter puts the file and the field path in front.
 */
const expected =
  (what: string) =>
  (issue: { input?: unknown }): string =>
    issue.input === undefined ? `is missing: add ${what}` : `must be ${what}`;

/** A string matching `pattern`, with the same message for every way it can be wrong. */
const text = (what: string, pattern = NOT_BLANK) =>
  z.string({ error: expected(what) }).regex(pattern, { error: expected(what), abort: true });

export const isLanguageTag = (value: string): boolean => {
  try {
    return Intl.getCanonicalLocales(value).length === 1;
  } catch {
    return false;
  }
};

/** A relative folder path that stays inside the project (spec §19). */
export const isInsideProject = (dir: string): boolean => {
  const path = dir.replace(/\\/g, "/");
  if (/^(?:\/|[A-Za-z]:)/.test(path)) return false;
  const parts = path.split("/").filter((part) => part !== "" && part !== ".");
  return parts.length > 0 && !parts.includes("..");
};

/** A slide folder as a clean POSIX path relative to the root: `./slides\\01-intro/` → `slides/01-intro`. */
export const normalizeDir = (dir: string): string =>
  dir
    .split(/[\\/]/)
    .filter((part) => part !== "" && part !== ".")
    .join("/");

const transition = z
  .enum(TRANSITIONS, { error: expected('one of "none", "fade", "slide" or "zoom"') })
  .meta({ description: "Transition into a slide (spec §11.1)." });

const colorsSchema = z
  .record(text('a simple name like "accent"', SIMPLE_NAME), text('a CSS color like "#5DCAA5"'), {
    error: expected('an object of colors, like { "bg": "#14141F", "text": "#F1EFE8" }'),
  })
  .meta({
    description:
      "Theme colors by name. Each one becomes a `--color-<name>` CSS variable. `bg` is the canvas background.",
  });

const fontsSchema = z
  .record(
    text('a simple name like "body"', SIMPLE_NAME),
    text('a font name made of letters, digits, spaces or "-", like "Inter"', FONT_FAMILY),
    { error: expected('an object of font names, like { "heading": "Fraunces", "body": "Inter" }') },
  )
  .meta({
    description: "Font family by role (heading, body…). Files go in assets/fonts (spec §12.1).",
  });

export const themeSchema = z
  .strictObject(
    {
      dark: z
        .strictObject({
          colors: colorsSchema.optional(),
          fonts: fontsSchema.optional(),
          letterbox: text('a CSS color like "#0B0B12"').optional(),
        })
        .optional()
        .meta({ description: "Optional dark token overrides; enables the player theme toggle." }),
      colors: colorsSchema.optional(),
      fonts: fontsSchema.optional(),
      letterbox: text('a CSS color like "#0B0B12"').optional().meta({
        description:
          "Color of the bands around the canvas. Derived from colors.bg when left out (spec §9).",
      }),
    },
    { error: expected("an object with colors, fonts or letterbox") },
  )
  .superRefine((theme, ctx) => {
    const darkBg = theme.dark?.colors?.bg;
    if (
      theme.dark?.letterbox === undefined &&
      theme.letterbox === undefined &&
      darkBg !== undefined &&
      !HEX_COLOR.test(darkBg.trim())
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["dark", "colors", "bg"],
        message:
          'must be a hex color like "#14141F" to derive the band color from it, or set theme.dark.letterbox',
      });
    }
    const bg = theme.colors?.bg;
    // The band color is derived from `bg` at build time, which needs a hex color (spec §9).
    if (theme.letterbox === undefined && bg !== undefined && !HEX_COLOR.test(bg.trim())) {
      ctx.addIssue({
        code: "custom",
        path: ["colors", "bg"],
        message:
          'must be a hex color like "#14141F" to derive the band color from it, or set theme.letterbox',
      });
    }
  });

export const slideSchema = z.strictObject(
  {
    id: text('an id made of letters, digits, "-" or "_", like "intro"', ID).meta({
      description: "Stable id of the slide. Letters, digits, - and _.",
    }),
    dir: text('a folder path like "slides/02-data"')
      .refine(isInsideProject, {
        error:
          'must be a folder inside the project, like "slides/02-data" (no "..", no absolute paths)',
      })
      .meta({ description: "Folder with slide.tsx and text.yaml, relative to the project." }),
    section: text('a section name like "Opening"')
      .optional()
      .meta({ description: "Consecutive slides with the same section form a group." }),
    transition: transition.optional(),
  },
  { error: expected('a slide like { "id": "intro", "dir": "slides/01-intro" }') },
);

export const presentationSchema = z
  .strictObject(
    {
      $schema: z
        .string({ error: expected("the path of the JSON Schema file") })
        .optional()
        .meta({ description: "Path of this JSON Schema, for editor autocompletion." }),
      id: text('an id made of letters, digits, "-" or "_", like "my-talk"', ID).meta({
        description: "Names the output file: output/<id>.html. Letters, digits, - and _.",
      }),
      title: text('a title like "A new way to present"').meta({
        description: "Title of the document.",
      }),
      lang: z
        .string({ error: expected('a language tag like "en" or "es-ES"') })
        .refine(isLanguageTag, { error: expected('a language tag like "en" or "es-ES"') })
        .default("en")
        .meta({ description: "Language of the document and of number formats." }),
      theme: themeSchema.optional(),
      sections: z
        .array(
          z.strictObject({
            title: text('a section title like "Opening"'),
            slides: z.array(text('a slide id like "intro"', ID)).min(1),
          }),
        )
        .min(1)
        .optional(),
      showSectionProgress: z.boolean().optional(),
      sectionBreak: z.literal("pause").optional(),
      transition: transition.default("fade").meta({ description: "Default transition." }),
      progress: z
        .boolean({ error: expected("true or false") })
        .default(false)
        .meta({
          description: "Shows a thin progress bar at the bottom of the canvas (spec §10.2).",
        }),
      slides: z
        .array(slideSchema, {
          error: expected('a list of slides, like [{ "id": "intro", "dir": "slides/01-intro" }]'),
        })
        .min(1, {
          error: 'must have at least one slide, like { "id": "intro", "dir": "slides/01-intro" }',
        })
        .meta({ description: "The slides, in presentation order." }),
    },
    { error: expected("a JSON object with id, title and slides") },
  )
  .superRefine((presentation, ctx) => {
    // What one field cannot know alone: ids and folders are unique, sections are consecutive.
    const firstIndex = (key: (slide: { id: string; dir: string }) => string) => {
      const seen = new Map<string, number>();
      return (slide: { id: string; dir: string }, index: number): number | undefined => {
        const value = key(slide);
        const first = seen.get(value);
        if (first === undefined) seen.set(value, index);
        return first;
      };
    };
    const sameId = firstIndex((slide) => slide.id);
    const sameDir = firstIndex((slide) => normalizeDir(slide.dir));
    presentation.slides.forEach((slide, index) => {
      const idIndex = sameId(slide, index);
      if (idIndex !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["slides", index, "id"],
          message: `repeats the id "${slide.id}" of slides[${idIndex}]: every slide needs its own id`,
        });
      }
      const dirIndex = sameDir(slide, index);
      if (dirIndex !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["slides", index, "dir"],
          message: `repeats the folder "${normalizeDir(slide.dir)}" of slides[${dirIndex}]: every slide needs its own folder`,
        });
      }
    });
    if (presentation.sections) {
      const ids = new Set(presentation.slides.map((slide) => slide.id));
      const assigned = new Set<string>();
      presentation.slides.forEach((slide, index) => {
        if (slide.section !== undefined)
          ctx.addIssue({
            code: "custom",
            path: ["slides", index, "section"],
            message: "cannot be used together with top-level sections",
          });
      });
      presentation.sections.forEach((section, index) => {
        section.slides.forEach((id, member) => {
          if (!ids.has(id))
            ctx.addIssue({
              code: "custom",
              path: ["sections", index, "slides", member],
              message: `references unknown slide "${id}": use an id from slides`,
            });
          if (assigned.has(id))
            ctx.addIssue({
              code: "custom",
              path: ["sections", index, "slides", member],
              message: `repeats slide "${id}": every slide must belong to exactly one section`,
            });
          assigned.add(id);
        });
      });
      presentation.slides.forEach((slide, index) => {
        if (!assigned.has(slide.id))
          ctx.addIssue({
            code: "custom",
            path: ["slides", index, "id"],
            message: `is not in any section: add "${slide.id}" to exactly one section`,
          });
      });
    }
    const seenSections = new Map<string, number>();
    for (const section of groupSections(presentation.slides)) {
      const start = section.slides[0] ?? 0;
      const earlier = seenSections.get(section.name);
      if (earlier === undefined) seenSections.set(section.name, start);
      else {
        ctx.addIssue({
          code: "custom",
          path: ["slides", start, "section"],
          message: `repeats the section "${section.name}" of slides[${earlier}] with other slides in between: keep the slides of a section together`,
        });
      }
    }
  })
  .meta({
    title: "SlideBreeze presentation",
    description: "presentation.json of a SlideBreeze presentation (spec §7.2).",
  });

/** A valid `presentation.json`, with defaults filled in. */
export type Presentation = z.output<typeof presentationSchema>;
/** What may be written in `presentation.json`. */
export type PresentationInput = z.input<typeof presentationSchema>;
export type SlideEntry = Presentation["slides"][number];
export type Theme = NonNullable<Presentation["theme"]>;

/** The name used in error messages. */
export const PRESENTATION_FILE = "presentation.json";

/**
 * Checks the parsed content of `presentation.json` and fills in defaults. Throws a
 * `ProjectFileError` that lists every problem with its field path and a hint.
 */
export function parsePresentation(data: unknown, file = PRESENTATION_FILE): Presentation {
  const result = presentationSchema.safeParse(data);
  if (!result.success) {
    throw new ProjectFileError(file, issuesFromZod(result.error, presentationSchema));
  }
  return result.data;
}
