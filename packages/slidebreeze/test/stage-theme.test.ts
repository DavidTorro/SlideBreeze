// @vitest-environment node
import { describe, expect, it } from "vitest";
import { stageTheme } from "../src/build/project.ts";
import { parsePresentation } from "../src/schema/presentation.ts";

const presentation = (theme: unknown) =>
  parsePresentation({
    id: "talk",
    title: "Talk",
    slides: [{ id: "intro", dir: "slides/01-intro" }],
    theme,
  });

describe("stageTheme", () => {
  it("derives the letterbox color from theme.colors.bg", () => {
    expect(stageTheme(presentation({ colors: { bg: "#14141F", text: "#F1EFE8" } }))).toEqual({
      colors: { bg: "#14141F", text: "#F1EFE8" },
      letterbox: "#090911",
    });
  });

  it("uses theme.letterbox instead of the derived color when it exists", () => {
    const theme = stageTheme(presentation({ colors: { bg: "#14141F" }, letterbox: "#1B1030" }));
    expect(theme.letterbox).toBe("#1B1030");
  });

  it("accepts any CSS color in theme.letterbox, even when bg is not hex", () => {
    const theme = stageTheme(presentation({ colors: { bg: "navy" }, letterbox: "midnightblue" }));
    expect(theme.letterbox).toBe("midnightblue");
  });

  it("uses a white canvas and derives the bands from white when there is no theme", () => {
    expect(stageTheme(presentation(undefined))).toEqual({
      colors: { bg: "#FFFFFF" },
      letterbox: "#E4E4E4",
    });
  });

  it.each([
    [{ colors: "dark" }, "`theme.colors` must be an object of colors"],
    [{ colors: { bg: 20 } }, '`theme.colors.bg` must be a CSS color like "#5DCAA5"'],
    [{ colors: { "bg color": "#000" } }, '`theme.colors` key "bg color" must be a simple name'],
    [{ letterbox: "" }, '`theme.letterbox` must be a CSS color like "#0B0B12"'],
    [{ colors: { bg: "navy" } }, "`theme.colors.bg` must be a hex color"],
  ])("explains a wrong theme: %j", (theme, message) => {
    expect(() => presentation(theme)).toThrow(message);
  });
});
