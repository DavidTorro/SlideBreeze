import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import type { Presentation } from "../schema/presentation.ts";
import { themeFonts } from "./fonts.ts";
import { slideDir, stageTheme } from "./project.ts";
import { scopeCss } from "./slide-css.ts";

/** The optional stylesheet shared by every slide, relative to the project root (spec §7.1, §12). */
export const GLOBAL_STYLE_FILE = "styles/global.css";

/** Folder of the `tailwindcss` package this one depends on, so users never install it. */
const TAILWIND_DIR = dirname(createRequire(import.meta.url).resolve("tailwindcss/package.json"));

/** A path as a CSS string: forward slashes on every system, quotes and backslashes escaped. */
const cssPath = (path: string): string => JSON.stringify(path.replaceAll("\\", "/"));

/** Files Tailwind reads classes from in each slide folder: the code, never the text. */
const SLIDE_CODE = "**/*.{tsx,ts,jsx,js}";

/**
 * Variants that would make a slide depend on the device that opens it (spec §9, §12): the screen
 * sizes (`sm:` to `2xl:`, `max-md:`…) and `dark:`, which follows the system's mode. An empty body
 * makes `dark:` generate no CSS at all. `motion-safe:` and `motion-reduce:` stay.
 */
const DEVICE_VARIANTS_OFF = [
  "@theme { --breakpoint-*: initial; }",
  "@custom-variant dark { @media not all { } }",
];

/**
 * Sizes for elements without classes (spec §12), on top of Tailwind's reset. They live in the
 * `base` layer, so any class replaces them. Normal text is 32 px because the root is (canvas.ts);
 * titles get a tighter line height than the reset's 1.5, which suits big type. Links, buttons and
 * fields reached with the keyboard get a clear ring in the theme's text color, thick enough to
 * see on the scaled canvas (spec §18).
 */
const BASE = [
  "@layer base {",
  "  h1 { font-size: 96px; line-height: 1.1; }",
  "  h2 { font-size: 72px; line-height: 1.1; }",
  "  h3 { font-size: 48px; line-height: 1.2; }",
  "  [data-slidebreeze-canvas] :focus-visible { outline: 6px solid var(--color-text, currentColor); outline-offset: 6px; }",
  "}",
];

/** Text that could end a declaration or a rule, or open a comment, inside the stylesheet. */
const UNSAFE_VALUE = /[;{}\\\r\n]|\/\*/;

/**
 * The theme of `presentation.json` as Tailwind theme variables (spec §12): `--color-<name>` for
 * each color, which also makes `text-<name>`, `bg-<name>`, `border-<name>`…, and `--font-<role>`
 * for each font, which makes `font-<role>`. `static` keeps every variable in the CSS even when no
 * class uses it, because the canvas paints itself with `--color-bg`, `--color-text` and
 * `--font-body`. A theme color named like a Tailwind color replaces it, shades included.
 */
function themeCss(presentation: Pick<Presentation, "theme">): string {
  const { colors } = stageTheme(presentation);
  const lines = Object.entries(colors).flatMap(([name, value]) => {
    if (UNSAFE_VALUE.test(value)) {
      throw new Error(`presentation.json: \`theme.colors.${name}\` is not a CSS color: "${value}"`);
    }
    return [`  --color-${name}-*: initial;`, `  --color-${name}: ${value.trim()};`];
  });
  // The schema keeps font names to letters, digits, spaces and "-": safe inside quotes.
  for (const [role, family] of Object.entries(themeFonts(presentation))) {
    lines.push(`  --font-${role}: "${family}";`);
  }
  const dark = presentation.theme?.dark;
  const overrides: string[] = [];
  if (dark) {
    for (const [name, value] of Object.entries(dark.colors ?? {})) {
      if (UNSAFE_VALUE.test(value))
        throw new Error(`presentation.json: \`theme.dark.colors.${name}\` is not a CSS color`);
      // Declare dark-only tokens as well, so Tailwind can generate their utilities.
      if (!(name in colors)) lines.push(`  --color-${name}: initial;`);
      overrides.push(`  --color-${name}: ${value.trim()};`);
    }
    for (const [role, family] of Object.entries(dark.fonts ?? {})) {
      if (!(role in themeFonts(presentation))) lines.push(`  --font-${role}: initial;`);
      overrides.push(`  --font-${role}: "${family}";`);
    }
    const letterbox = stageTheme({
      theme: {
        ...presentation.theme,
        colors: { ...presentation.theme?.colors, ...dark.colors },
        ...(dark.letterbox ? { letterbox: dark.letterbox } : {}),
      },
    }).letterbox;
    if (UNSAFE_VALUE.test(letterbox))
      throw new Error("presentation.json: theme.dark.letterbox is not a CSS color");
    overrides.push(`  --slidebreeze-letterbox: ${letterbox};`);
  }
  return [
    "@theme static {",
    ...lines,
    "}",
    ...(dark ? [":root.dark {", ...overrides, "}"] : []),
  ].join("\n");
}

/**
 * `styles/global.css`, if the project has one (spec §12): shared pieces for every slide. It goes
 * through Tailwind with the rest, so it may use `@apply` and `@utility`, and it is kept inside the
 * canvas like a slide's `style.css` is kept inside its slide.
 */
function globalCss(root: string, source?: string): string[] {
  const path = resolve(root, GLOBAL_STYLE_FILE);
  if (source === undefined && !existsSync(path)) return [];
  const css = scopeCss(source ?? readFileSync(path, "utf8"), {
    file: GLOBAL_STYLE_FILE,
    prefix: "[data-slidebreeze-canvas]",
    inside: "the slides",
  });
  return [`/* ${GLOBAL_STYLE_FILE} */`, css];
}

/**
 * The presentation's Tailwind stylesheet (spec §12): Tailwind's theme, reset and utilities, the
 * presentation theme, a minimal base and `styles/global.css`, with the classes read only from the code of every slide folder in
 * `presentation.json`. Automatic source detection is off, so classes from other files (the YAML
 * texts, `node_modules`, the output) never add CSS, and Tailwind only generates the classes the
 * slides use.
 *
 * @param root Absolute path of the presentation root.
 * @param global The text of `styles/global.css` to use instead of reading it (the build passes it
 *   with its images inlined).
 */
export function stylesCss(
  root: string,
  presentation: Pick<Presentation, "slides" | "theme">,
  global?: string,
): string {
  const sources = presentation.slides.map(
    (slide) => `@source ${cssPath(`${resolve(root, slideDir(slide.dir))}/${SLIDE_CODE}`)};`,
  );
  return [
    "@layer theme, base, components, utilities;",
    `@import ${cssPath(`${TAILWIND_DIR}/theme.css`)} layer(theme);`,
    `@import ${cssPath(`${TAILWIND_DIR}/preflight.css`)} layer(base);`,
    `@import ${cssPath(`${TAILWIND_DIR}/utilities.css`)} layer(utilities) source(none);`,
    ...sources,
    ...(presentation.theme?.dark
      ? [DEVICE_VARIANTS_OFF[0] as string, "@custom-variant dark (&:where(.dark, .dark *));"]
      : DEVICE_VARIANTS_OFF),
    themeCss(presentation),
    ...BASE,
    ...globalCss(root, global),
    "",
  ].join("\n");
}
