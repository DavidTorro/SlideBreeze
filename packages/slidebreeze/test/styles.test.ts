// @vitest-environment node
import { describe, expect, it } from "vitest";
import { stylesCss } from "../src/build/styles.ts";
import type { Theme } from "../src/schema/presentation.ts";

const slides = [{ id: "intro", dir: "slides/01-intro" }];
const css = (theme?: Theme): string => stylesCss("/deck", { slides, theme });
const themeBlock = (theme?: Theme): string =>
  css(theme).match(/@theme static \{[^}]*\}/)?.[0] ?? "";

describe("presentation stylesheet", () => {
  it("turns every theme color and font into a Tailwind theme variable", () => {
    const block = themeBlock({
      colors: { bg: "#14141F", accent: "#5DCAA5" },
      fonts: { heading: "Playfair Display", body: "Inter" },
    });
    expect(block).toContain("--color-bg: #14141F;");
    expect(block).toContain("--color-accent: #5DCAA5;");
    expect(block).toContain('--font-heading: "Playfair Display";');
    expect(block).toContain('--font-body: "Inter";');
  });

  it("always declares the canvas background, white by default", () => {
    expect(themeBlock()).toContain("--color-bg: #FFFFFF;");
  });

  it("lets a theme color replace a Tailwind color of the same name, shades included", () => {
    const block = themeBlock({ colors: { red: "#E24B4A" } });
    expect(block).toContain("--color-red-*: initial;");
    expect(block).toContain("--color-red: #E24B4A;");
  });

  it("turns off the screen and dark variants, so a slide looks the same on every device", () => {
    expect(css()).toContain("--breakpoint-*: initial;");
    expect(css()).toContain("@custom-variant dark { @media not all { } }");
  });

  it("starts from Tailwind's reset and gives titles without classes a size", () => {
    expect(css()).toMatch(/@import "[^"]+\/preflight\.css" layer\(base\);/);
    expect(css()).toContain("h1 { font-size: 96px;");
    expect(css()).toContain("h2 { font-size: 72px;");
    expect(css()).toContain("h3 { font-size: 48px;");
  });

  it("reads classes from the code of every slide folder, never from its texts", () => {
    expect(css()).toContain('@source "/deck/slides/01-intro/**/*.{tsx,ts,jsx,js}";');
  });

  it("refuses a color that would break out of the stylesheet", () => {
    expect(() => css({ colors: { accent: "red; } body { color: red" } })).toThrow(
      "`theme.colors.accent` is not a CSS color",
    );
  });
});
