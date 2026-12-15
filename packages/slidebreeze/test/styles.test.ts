// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { stylesCss } from "../src/build/styles.ts";
import type { Theme } from "../src/schema/presentation.ts";

const slides = [{ id: "intro", dir: "slides/01-intro" }];
const css = (theme?: Theme): string => stylesCss("/deck", { slides, theme });
const themeBlock = (theme?: Theme): string =>
  css(theme).match(/@theme static \{[^}]*\}/)?.[0] ?? "";

describe("presentation stylesheet", () => {
  it("uses explicit dark class overrides only for decks with theme.dark", () => {
    const result = css({
      colors: { bg: "#fff" },
      dark: { colors: { bg: "#111" }, fonts: { body: "Inter" }, letterbox: "#000" },
    });
    expect(result).toContain("@custom-variant dark (&:where(.dark, .dark *));");
    expect(result).toContain(":root.dark");
    expect(result).toContain("--color-bg: #111;");
    expect(result).toContain("--slidebreeze-letterbox: #000;");
    expect(() => css({ dark: { colors: { text: "red;}" } } })).toThrow("theme.dark.colors.text");
  });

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

  it("always declares the canvas background, white by default, and the body font, Inter", () => {
    expect(themeBlock()).toContain("--color-bg: #FFFFFF;");
    expect(themeBlock()).toContain('--font-body: "Inter";');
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
    // Match the suffix only: on Windows resolve() prepends the drive letter (C:/deck/...)
    expect(css()).toMatch(/@source "[^"]*\/slides\/01-intro\/\*\*\/\*\.\{tsx,ts,jsx,js\}";/);
  });

  it("refuses a color that would break out of the stylesheet", () => {
    expect(() => css({ colors: { accent: "red; } body { color: red" } })).toThrow(
      "`theme.colors.accent` is not a CSS color",
    );
  });
});

describe("styles/global.css", () => {
  let root: string | undefined;
  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true });
    root = undefined;
  });

  /** The stylesheet of a project whose styles/global.css holds `global`. */
  const withGlobal = (global: string): string => {
    root = mkdtempSync(join(tmpdir(), "slidebreeze-global-"));
    mkdirSync(join(root, "styles"));
    writeFileSync(join(root, "styles", "global.css"), global);
    return stylesCss(root, { slides });
  };

  it("goes through Tailwind, applied inside the canvas", () => {
    const result = withGlobal(
      ".badge { @apply px-2 rounded-full; }\n" +
        "@layer components { .chip { @apply px-1; } }\n" +
        "@utility tag { padding: 4px; }",
    );
    expect(result).toContain("[data-slidebreeze-canvas] .badge { @apply px-2 rounded-full; }");
    expect(result).toContain("@layer components { [data-slidebreeze-canvas] .chip {");
    expect(result).toContain("@utility tag { padding: 4px; }");
    // After Tailwind's own imports, so @apply and @utility know the whole theme.
    expect(result.indexOf("[data-slidebreeze-canvas] .badge")).toBeGreaterThan(
      result.indexOf("utilities.css"),
    );
  });

  it("refuses rules for html, body or :root, with the file and line", () => {
    expect(() => withGlobal(".a { color: red; }\n:root { --x: 1; }")).toThrow(
      'styles/global.css:2:1: ":root" reaches outside the slides.',
    );
  });

  it("refuses @theme: the theme lives in presentation.json", () => {
    expect(() => withGlobal(".a { color: red; }\n@theme { --color-x: red; }")).toThrow(
      'styles/global.css:2:1: @theme is not allowed here: put theme values in the "theme" of presentation.json (spec §12).',
    );
  });
});
