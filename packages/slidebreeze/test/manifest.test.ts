// @vitest-environment node
import { describe, expect, it } from "vitest";
import { type PresentationManifest, readStageTheme } from "../src/build/manifest.ts";

const manifest = (theme: unknown): PresentationManifest =>
  ({ slides: [{ id: "intro", dir: "slides/01-intro" }], theme }) as PresentationManifest;

describe("readStageTheme", () => {
  it("derives the letterbox color from theme.colors.bg", () => {
    expect(readStageTheme(manifest({ colors: { bg: "#14141F", text: "#F1EFE8" } }))).toEqual({
      colors: { bg: "#14141F", text: "#F1EFE8" },
      letterbox: "#090911",
    });
  });

  it("uses theme.letterbox instead of the derived color when it exists", () => {
    const theme = readStageTheme(manifest({ colors: { bg: "#14141F" }, letterbox: "#1B1030" }));
    expect(theme.letterbox).toBe("#1B1030");
  });

  it("accepts any CSS color in theme.letterbox, even when bg is not hex", () => {
    const theme = readStageTheme(manifest({ colors: { bg: "navy" }, letterbox: "midnightblue" }));
    expect(theme.letterbox).toBe("midnightblue");
  });

  it("uses a white canvas and derives the bands from white when there is no theme", () => {
    expect(readStageTheme(manifest(undefined))).toEqual({
      colors: { bg: "#FFFFFF" },
      letterbox: "#E4E4E4",
    });
  });

  it.each([
    [{ colors: "dark" }, "theme.colors must be an object"],
    [{ colors: { bg: 20 } }, "theme.colors.bg must be a string"],
    [{ colors: { "bg color": "#000" } }, 'theme.colors key "bg color" must be a simple name'],
    [{ letterbox: "" }, "theme.letterbox must be a non-empty string"],
    [{ colors: { bg: "navy" } }, "theme.colors.bg must be a hex color"],
  ])("explains a wrong theme: %j", (theme, message) => {
    expect(() => readStageTheme(manifest(theme))).toThrow(message);
  });
});
