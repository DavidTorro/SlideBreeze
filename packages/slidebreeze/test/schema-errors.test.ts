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
      "presentation.json: `theme.music` is not a known key: remove it or use one of `colors`, `fonts`, `letterbox`.",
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
