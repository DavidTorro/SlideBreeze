// @vitest-environment node
import { describe, expect, it } from "vitest";
import { didYouMean, formatPath, ProjectFileError } from "../src/schema/errors.ts";
import { parsePresentation } from "../src/schema/presentation.ts";

const slides = [{ id: "intro", dir: "slides/01-intro" }];
const minimal = { id: "talk", title: "Talk", slides };

/** The message `parsePresentation` throws for `input`. */
const messageFor = (input: unknown): string => {
  try {
    parsePresentation(input);
  } catch (error) {
    expect(error).toBeInstanceOf(ProjectFileError);
    return (error as Error).message;
  }
  throw new Error("expected presentation.json to be rejected");
};

describe("presentation.json errors", () => {
  it("names the file, the field path and what to write (spec example)", () => {
    const input = { ...minimal, slides: [...slides, { id: "data", dir: "" }] };
    expect(messageFor(input)).toBe(
      'presentation.json: `slides[1].dir` must be a folder path like "slides/02-data"',
    );
  });

  it("says when a required field is missing", () => {
    expect(messageFor({ id: "talk", slides })).toBe(
      'presentation.json: `title` is missing: add a title like "A new way to present"',
    );
  });

  it("says what progress must be", () => {
    expect(messageFor({ ...minimal, progress: "yes" })).toBe(
      "presentation.json: `progress` must be true or false",
    );
  });

  it("suggests the right key for a misspelled one", () => {
    expect(messageFor({ ...minimal, transtion: "fade" })).toBe(
      "presentation.json: `transtion` is not a known key. Did you mean `transition`?",
    );
    expect(messageFor({ ...minimal, slides: [{ ...slides[0], Section: "A" }] })).toBe(
      "presentation.json: `slides[0].Section` is not a known key. Did you mean `section`?",
    );
    expect(messageFor({ ...minimal, theme: { colours: {} } })).toBe(
      "presentation.json: `theme.colours` is not a known key. Did you mean `colors`?",
    );
  });

  it("lists the valid keys when nothing is close", () => {
    expect(messageFor({ ...minimal, theme: { music: "on" } })).toBe(
      "presentation.json: `theme.music` is not a known key: remove it or use one of `dark`, `colors`, `fonts`, `letterbox`.",
    );
  });

  it("names a wrong key of theme.colors", () => {
    expect(messageFor({ ...minimal, theme: { colors: { "bg color": "#000" } } })).toBe(
      'presentation.json: `theme.colors` key "bg color" must be a simple name like "accent"',
    );
  });

  it("explains a background color the band color cannot be derived from", () => {
    expect(messageFor({ ...minimal, theme: { colors: { bg: "navy" } } })).toBe(
      'presentation.json: `theme.colors.bg` must be a hex color like "#14141F" to derive the band color from it, or set theme.letterbox',
    );
  });

  it("explains a dark background that needs an explicit band color", () => {
    expect(messageFor({ ...minimal, theme: { dark: { colors: { bg: "navy" } } } })).toBe(
      'presentation.json: `theme.dark.colors.bg` must be a hex color like "#14141F" to derive the band color from it, or set theme.dark.letterbox',
    );
  });

  it("explains a file that is not an object", () => {
    expect(messageFor([])).toBe(
      "presentation.json must be a JSON object with id, title and slides",
    );
  });

  it("lists every problem, one per line", () => {
    const lines = messageFor({ id: "a b", title: "", slides: [] }).split("\n");
    expect(lines).toEqual([
      'presentation.json: `id` must be an id made of letters, digits, "-" or "_", like "my-talk"',
      'presentation.json: `title` must be a title like "A new way to present"',
      'presentation.json: `slides` must have at least one slide, like { "id": "intro", "dir": "slides/01-intro" }',
    ]);
  });

  it("keeps the issues for tools (validate, phase 2)", () => {
    try {
      parsePresentation({ ...minimal, lang: "??" });
    } catch (error) {
      expect((error as ProjectFileError).file).toBe("presentation.json");
      expect((error as ProjectFileError).issues).toEqual([
        { path: ["lang"], message: 'must be a language tag like "en" or "es-ES"' },
      ]);
    }
    expect.assertions(2);
  });
});

describe("formatPath", () => {
  it("writes list positions in brackets and quotes keys that are not identifiers", () => {
    expect(formatPath(["slides", 1, "dir"])).toBe("slides[1].dir");
    expect(formatPath(["theme", "colors", "bg color"])).toBe('theme.colors["bg color"]');
    expect(formatPath(["$schema"])).toBe("$schema");
  });
});

describe("didYouMean", () => {
  const keys = ["id", "title", "lang", "theme", "transition", "slides"];

  it.each([
    ["transtion", "transition"],
    ["Title", "title"],
    ["slide", "slides"],
    ["thema", "theme"],
  ])("suggests %s → %s", (word, expected) => {
    expect(didYouMean(word, keys)).toBe(expected);
  });

  it("suggests nothing for a word far from every key", () => {
    expect(didYouMean("background", keys)).toBeUndefined();
  });
});

describe("project rules in presentation.json (spec §7.3)", () => {
  const slide = (id: string, dir: string, section?: string) => ({ id, dir, section });

  it("names a repeated slide id and both positions", () => {
    const input = {
      ...minimal,
      slides: [slide("intro", "a"), slide("data", "b"), slide("intro", "c")],
    };
    expect(messageFor(input)).toBe(
      'presentation.json: `slides[2].id` repeats the id "intro" of slides[0]: every slide needs its own id',
    );
  });

  it("rejects two slides with the same folder, however it is written", () => {
    const input = { ...minimal, slides: [slide("a", "slides/a"), slide("b", "./slides/a/")] };
    expect(messageFor(input)).toBe(
      'presentation.json: `slides[1].dir` repeats the folder "slides/a" of slides[0]: every slide needs its own folder',
    );
  });

  it("rejects a section that comes back after another one (A, B, A)", () => {
    const input = {
      ...minimal,
      slides: [slide("a", "a", "A"), slide("b", "b", "B"), slide("c", "c", "A")],
    };
    expect(messageFor(input)).toBe(
      'presentation.json: `slides[2].section` repeats the section "A" of slides[0] with other slides in between: keep the slides of a section together',
    );
  });

  it("also counts a slide without section as a break (A, none, A)", () => {
    const input = {
      ...minimal,
      slides: [slide("a", "a", "A"), slide("b", "b"), slide("c", "c", "A")],
    };
    expect(messageFor(input)).toContain('repeats the section "A"');
  });

  it("accepts consecutive slides of one section and slides without section", () => {
    const input = {
      ...minimal,
      slides: [slide("a", "a", "A"), slide("b", "b", "A"), slide("c", "c"), slide("d", "d", "B")],
    };
    expect(() => parsePresentation(input)).not.toThrow();
  });
});
