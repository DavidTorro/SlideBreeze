// @vitest-environment node
import { describe, expect, it } from "vitest";
import { deriveLetterbox } from "../src/build/letterbox.ts";

/** WCAG relative luminance, computed independently from the code under test. */
function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("deriveLetterbox", () => {
  it.each([
    ["#10131A", "#07090E"], // dark → tinted near-black
    ["#F5F0E6", "#D8D4CD"], // light → a slightly muted version
    ["#3C3489", "#29245F"], // saturated → darker and a bit less saturated
    ["#14141F", "#090911"], // showcase background
  ])("%s → %s, darker than the background and never pure black", (bg, expected) => {
    const letterbox = deriveLetterbox(bg);
    expect(letterbox).toBe(expected);
    expect(letterbox).not.toBe("#000000");
    expect(luminance(letterbox)).toBeLessThan(luminance(bg));
  });

  it("keeps the hue: a blue-violet background gives blue-violet bands", () => {
    const value = Number.parseInt(deriveLetterbox("#3C3489").slice(1), 16);
    const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
    expect(b).toBeGreaterThan(r);
    expect(r).toBeGreaterThan(g);
  });

  it("keeps grays gray", () => {
    expect(deriveLetterbox("#808080")).toBe("#636363");
  });

  it("is not pure black even for a pure black background", () => {
    expect(deriveLetterbox("#000000")).not.toBe("#000000");
  });

  it("accepts short and lowercase hex colors", () => {
    expect(deriveLetterbox("#fff")).toBe(deriveLetterbox("#FFFFFF"));
    expect(deriveLetterbox("#10131a")).toBe("#07090E");
  });

  it("explains which colors it can derive from", () => {
    expect(() => deriveLetterbox("navy")).toThrow(
      'Cannot derive the letterbox color from "navy": theme.colors.bg must be a hex color like #14141F, or set theme.letterbox.',
    );
  });
});
