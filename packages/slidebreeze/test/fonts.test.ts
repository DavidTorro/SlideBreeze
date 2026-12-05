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
  it("reads theme.fonts, or nothing when the theme has none", () => {
    expect(themeFonts({})).toEqual({});
    expect(themeFonts({ theme: { fonts: { heading: "Fraunces", body: "Inter" } } })).toEqual({
      heading: "Fraunces",
      body: "Inter",
    });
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
      },
      {
        family: "Inter",
        file: "Inter-700-italic.woff2",
        weight: 700,
        style: "italic",
        extension: "woff2",
      },
      {
        family: "Playfair Display",
        file: "PlayfairDisplay-600.ttf",
        weight: 600,
        style: "normal",
        extension: "ttf",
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
});

describe("theme font CSS", () => {
  it("declares each file, the role variables, the canvas font and the font-<role> classes", () => {
    addFont("Inter-400.woff2");
    const fonts = { heading: "Inter", body: "Inter" };
    const css = themeFontCss(fonts, findFontFaces(root, fonts), fontDevUrl);
    expect(css).toBe(
      [
        '@font-face{font-family:"Inter";src:url("/assets/fonts/Inter-400.woff2") format("woff2");font-weight:400;font-style:normal;font-display:block}',
        '[data-slidebreeze-canvas]{--font-heading:"Inter";--font-body:"Inter";font-family:var(--font-body)}',
        "[data-slidebreeze-canvas] .font-heading{font-family:var(--font-heading)}",
        "[data-slidebreeze-canvas] .font-body{font-family:var(--font-body)}",
      ].join("\n"),
    );
  });

  it("embeds the file as a data URI for the final HTML", () => {
    addFont("Inter-400.woff2", "abc");
    const [face] = findFontFaces(root, { body: "Inter" });
    expect(face && fontDataUri(root, face)).toBe("data:font/woff2;base64,YWJj");
  });

  it("is empty without theme fonts", () => {
    expect(themeFontCss({}, [], fontDevUrl)).toBe("");
  });
});
