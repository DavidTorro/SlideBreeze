// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { presentationSchema } from "../src/schema/presentation.ts";

/** The example of spec §7.2. */
const specExample = {
  $schema: "./node_modules/slidebreeze/schema/presentation.schema.json",
  id: "demo-slidebreeze",
  title: "Una nueva forma de presentar",
  lang: "es",
  theme: {
    colors: { bg: "#14141F", text: "#F1EFE8", accent: "#5DCAA5", muted: "#B4B2A9" },
    fonts: { heading: "Fraunces", body: "Inter" },
    letterbox: "#0B0B12",
  },
  transition: "fade",
  progress: true,
  slides: [
    { id: "intro", dir: "slides/01-intro", section: "Apertura" },
    { id: "datos", dir: "slides/02-datos", section: "Contexto", transition: "zoom" },
  ],
};

const minimal = { id: "talk", title: "Talk", slides: [{ id: "intro", dir: "slides/01-intro" }] };

/** The paths of the fields that fail, e.g. `["slides.0.dir"]`. */
const failingPaths = (input: unknown): string[] => {
  const result = presentationSchema.safeParse(input);
  if (result.success) return [];
  return result.error.issues.map((issue) => issue.path.join("."));
};

const withSlide = (slide: Record<string, unknown>) => ({ ...minimal, slides: [slide] });

describe("presentation.json schema", () => {
  it("accepts optional dark token overrides without changing the base theme", () => {
    const theme = {
      colors: { bg: "#fff" },
      fonts: { body: "Inter" },
      dark: { colors: { bg: "#111" }, letterbox: "#000" },
    };
    expect(presentationSchema.parse({ ...minimal, theme }).theme).toEqual(theme);
  });

  it("accepts sections and their optional controls", () => {
    expect(
      failingPaths({
        ...minimal,
        sections: [{ title: "Opening", slides: ["intro"] }],
        showSectionProgress: true,
        sectionBreak: "pause",
      }),
    ).toEqual([]);
  });

  it.each([
    [{ title: "A", slides: ["missing"] }],
    [{ title: "A", slides: [] }],
    [{ title: "A", slides: ["intro", "intro"] }],
  ])("rejects incomplete, unknown or duplicate section membership: %j", (section) => {
    expect(presentationSchema.safeParse({ ...minimal, sections: [section] }).success).toBe(false);
  });

  it("rejects mixing top-level and per-slide sections", () => {
    expect(
      presentationSchema.safeParse({
        ...specExample,
        sections: [{ title: "A", slides: ["intro", "datos"] }],
      }).success,
    ).toBe(false);
  });

  it("accepts the example of spec §7.2", () => {
    expect(presentationSchema.parse(specExample)).toEqual(specExample);
  });

  it("accepts the showcase presentation.json", () => {
    const path = fileURLToPath(
      new URL("../../../examples/showcase/presentation.json", import.meta.url),
    );
    expect(presentationSchema.safeParse(JSON.parse(readFileSync(path, "utf8"))).success).toBe(true);
  });

  it("fills in lang, transition and progress when they are left out", () => {
    expect(presentationSchema.parse(minimal)).toEqual({
      ...minimal,
      lang: "en",
      transition: "fade",
      progress: false,
    });
  });

  it("accepts progress as true or false, nothing else", () => {
    expect(failingPaths({ ...minimal, progress: true })).toEqual([]);
    expect(failingPaths({ ...minimal, progress: false })).toEqual([]);
    expect(failingPaths({ ...minimal, progress: "yes" })).toEqual(["progress"]);
    expect(failingPaths({ ...minimal, progress: 1 })).toEqual(["progress"]);
  });

  it.each([
    ["id", { title: "T", slides: minimal.slides }],
    ["title", { id: "t", slides: minimal.slides }],
    ["slides", { id: "t", title: "T" }],
  ])("requires %s", (path, input) => {
    expect(failingPaths(input)).toEqual([path]);
  });

  it("requires at least one slide", () => {
    expect(failingPaths({ ...minimal, slides: [] })).toEqual(["slides"]);
  });

  it.each(["a b", "../escape", "-dash", "", "año"])("rejects the presentation id %j", (id) => {
    expect(failingPaths({ ...minimal, id })).toEqual(["id"]);
  });

  it.each(["intro 2", "", "x/y"])("rejects the slide id %j", (id) => {
    expect(failingPaths(withSlide({ id, dir: "slides/a" }))).toEqual(["slides.0.id"]);
  });

  it("accepts ids with letters, digits, - and _", () => {
    expect(failingPaths({ ...minimal, id: "My_talk-2026" })).toEqual([]);
    expect(failingPaths(withSlide({ id: "01_intro-a", dir: "slides/a" }))).toEqual([]);
  });

  it.each(["", "   ", "../other", "/abs/path", "C:\\deck", "slides/../../x", "."])(
    "rejects the slide folder %j",
    (dir) => {
      expect(failingPaths(withSlide({ id: "a", dir }))).toEqual(["slides.0.dir"]);
    },
  );

  it.each(["es", "es-ES", "pt-BR", "zh-Hant"])("accepts the language tag %j", (lang) => {
    expect(failingPaths({ ...minimal, lang })).toEqual([]);
  });

  it.each(["", "spanish!", "es_ES", 12])("rejects the language tag %j", (lang) => {
    expect(failingPaths({ ...minimal, lang })).toEqual(["lang"]);
  });

  it("accepts the four transitions, globally and per slide", () => {
    for (const transition of ["none", "fade", "slide", "zoom"]) {
      expect(failingPaths({ ...withSlide({ id: "a", dir: "a", transition }), transition })).toEqual(
        [],
      );
    }
  });

  it("rejects an unknown transition, globally and per slide", () => {
    expect(failingPaths({ ...minimal, transition: "spin" })).toEqual(["transition"]);
    expect(failingPaths(withSlide({ id: "a", dir: "a", transition: "spin" }))).toEqual([
      "slides.0.transition",
    ]);
  });

  it("rejects an empty section name", () => {
    expect(failingPaths(withSlide({ id: "a", dir: "a", section: "" }))).toEqual([
      "slides.0.section",
    ]);
  });

  it.each([
    ["top level", { ...minimal, transtion: "fade" }, ""],
    ["theme", { ...minimal, theme: { colours: {} } }, "theme"],
    ["slide", withSlide({ id: "a", dir: "a", sectoin: "A" }), "slides.0"],
  ])("rejects an unknown key at the %s", (_, input, path) => {
    expect(failingPaths(input)).toEqual([path]);
  });

  it("allows $schema", () => {
    expect(failingPaths({ ...minimal, $schema: "./x.json" })).toEqual([]);
  });

  describe("theme (rules kept from phase 0)", () => {
    const withTheme = (theme: unknown) => ({ ...minimal, theme });

    it.each([
      [{ colors: "dark" }, "theme.colors"],
      [{ colors: { bg: 20 } }, "theme.colors.bg"],
      [{ colors: { "bg color": "#000" } }, "theme.colors.bg color"],
      [{ letterbox: "" }, "theme.letterbox"],
      [{ colors: { bg: "navy" } }, "theme.colors.bg"],
      [{ fonts: { body: 'Inter";}body{color:red' } }, "theme.fonts.body"],
      [{ fonts: { "bo dy": "Inter" } }, "theme.fonts.bo dy"],
      [{ fonts: "Inter" }, "theme.fonts"],
    ])("rejects %j", (theme, path) => {
      expect(failingPaths(withTheme(theme))).toEqual([path]);
    });

    it("accepts any CSS color as bg when theme.letterbox is set", () => {
      expect(
        failingPaths(withTheme({ colors: { bg: "navy" }, letterbox: "midnightblue" })),
      ).toEqual([]);
    });

    it("accepts a theme without bg", () => {
      expect(failingPaths(withTheme({ colors: { accent: "red" } }))).toEqual([]);
    });
  });
});
