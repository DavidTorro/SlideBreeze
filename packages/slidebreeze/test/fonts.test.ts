// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  findFontFaces,
  fontDataUri,
  fontDevUrl,
  themeFontCss,
  themeFonts,
} from "../src/build/fonts.ts";
import { parsePresentation } from "../src/schema/presentation.ts";

const slides = [{ id: "a", dir: "slides/a" }];
let root: string;

const addFont = (name: string, bytes = "font-bytes"): void => {
  mkdirSync(join(root, "assets/fonts"), { recursive: true });
  writeFileSync(join(root, "assets/fonts", name), bytes);
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "slidebreeze-fonts-"));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("themeFonts", () => {
  it("reads theme.fonts; body is Inter unless the theme sets it, other roles only if set", () => {
    expect(themeFonts({})).toEqual({ body: "Inter" });
    expect(themeFonts({ theme: { fonts: { heading: "Fraunces" } } })).toEqual({
      heading: "Fraunces",
      body: "Inter",
    });
    expect(themeFonts({ theme: { fonts: { body: "Fraunces" } } })).toEqual({ body: "Fraunces" });
  });

  it("rejects names that could break out of the CSS (checked by the schema)", () => {
    const parse = (fonts: unknown) =>
      parsePresentation({ id: "t", title: "T", slides, theme: { fonts } });
    expect(() => parse({ body: 'Inter";}body{color:red' })).toThrow(
      "`theme.fonts.body` must be a font name",
    );
    expect(() => parse({ "bo dy": "Inter" })).toThrow('`theme.fonts` key "bo dy"');
  });
});

describe("findFontFaces", () => {
  it("finds <Family>-<weight>[-italic] files in assets/fonts", () => {
    addFont("Inter-400.woff2");
    addFont("Inter-700-italic.woff2");
    addFont("PlayfairDisplay-600.ttf");
    addFont("OFL-Inter.txt");
    const faces = findFontFaces(root, { body: "Inter", heading: "Playfair Display" });
    expect(faces).toEqual([
      {
        family: "Inter",
        file: "Inter-400.woff2",
        weight: 400,
        style: "normal",
        extension: "woff2",
        source: "project",
      },
      {
        family: "Inter",
        file: "Inter-700-italic.woff2",
        weight: 700,
        style: "italic",
        extension: "woff2",
        source: "project",
      },
      {
        family: "Playfair Display",
        file: "PlayfairDisplay-600.ttf",
        weight: 600,
        style: "normal",
        extension: "ttf",
        source: "project",
      },
    ]);
  });

  it("fails when a theme font has no file, instead of falling back to a system font", () => {
    addFont("Inter-400.woff2");
    expect(() => findFontFaces(root, { body: "Inter", heading: "Fraunces" })).toThrow(
      'Font "Fraunces" from presentation.json has no files in assets/fonts/. Add one named like assets/fonts/Fraunces-400.woff2',
    );
  });

  it("needs no folder when the theme has no fonts", () => {
    expect(findFontFaces(root, {})).toEqual([]);
  });

  it("uses the Inter bundled with SlideBreeze when the project has no Inter files", () => {
    const faces = findFontFaces(root, { body: "Inter" });
    expect(faces.every((face) => face.source === "bundled" && face.family === "Inter")).toBe(true);
    expect(new Set(faces.map((face) => `${face.weight}-${face.style}`))).toEqual(
      new Set(["400-normal", "600-normal", "700-normal", "400-italic"]),
    );
    // Two subsets per face: latin and latin-ext, each limited to its characters.
    expect(faces).toHaveLength(8);
    expect(faces.every((face) => face.unicodeRange?.startsWith("U+"))).toBe(true);
  });

  it("prefers the project's own Inter files", () => {
    addFont("Inter-400.woff2");
    expect(findFontFaces(root, { body: "Inter" }).map((face) => face.source)).toEqual(["project"]);
  });
});

describe("theme font CSS", () => {
  it("declares each file; the role variables and classes come from Tailwind's theme", () => {
    addFont("Inter-400.woff2");
    const fonts = { heading: "Inter", body: "Inter" };
    const css = themeFontCss(findFontFaces(root, fonts), fontDevUrl);
    expect(css).toBe(
      [
        '@font-face{font-family:"Inter";src:url("/assets/fonts/Inter-400.woff2") format("woff2");font-weight:400;font-style:normal;font-display:block}',
      ].join("\n"),
    );
  });

  it("serves and embeds the bundled Inter, with each face's unicode-range", () => {
    const [face] = findFontFaces(root, { body: "Inter" }).filter(
      (candidate) => candidate.file === "inter-latin-400-normal.woff2",
    );
    if (!face) throw new Error("no bundled latin 400 face");
    expect(fontDevUrl(face)).toBe("/@slidebreeze/fonts/inter-latin-400-normal.woff2");
    const uri = fontDataUri(root, face);
    expect(uri.startsWith("data:font/woff2;base64,")).toBe(true);
    expect(uri.length).toBeGreaterThan(10_000);
    expect(themeFontCss([face], fontDevUrl)).toContain("unicode-range:U+0000-00FF,");
  });

  it("embeds the file as a data URI for the final HTML", () => {
    addFont("Inter-400.woff2", "abc");
    const [face] = findFontFaces(root, { body: "Inter" });
    expect(face && fontDataUri(root, face)).toBe("data:font/woff2;base64,YWJj");
  });

  it("is empty without theme fonts", () => {
    expect(themeFontCss([], fontDevUrl)).toBe("");
  });
});
