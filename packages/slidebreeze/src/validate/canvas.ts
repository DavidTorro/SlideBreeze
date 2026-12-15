import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss from "postcss";
import { SLIDE_STYLE_FILE } from "../build/slide-css.ts";
import { GLOBAL_STYLE_FILE } from "../build/styles.ts";
import type { ReportIssue } from "../cli/report.ts";
import { type AstNode, type CodeFile, jsxName, walk } from "./code.ts";
import type { Position } from "./positions.ts";
import type { LoadedSlide } from "./slide.ts";

/**
 * Rules of the fixed canvas and of Tailwind (spec §9, §12): no viewport units, no variants that
 * depend on the screen, and colors written by hand in several slides belong to the theme.
 */

/** A number followed by a unit of the viewport: `50vh`, `100dvw`, `10vmin`. */
const VIEWPORT_UNIT = /\d(?:[dsl]?v(?:w|h|i|b|min|max))(?![\w-])/;
/** Tailwind utilities that measure the viewport: `h-screen` (100vh), `min-h-dvh`, `w-svw`… */
const VIEWPORT_UTILITY = /^-?(?:min-|max-)?(?:w|h|size)-(?:screen|[dsl]v[wh])$/;
/** In a template literal, a unit right after an expression: `${size}vh`. */
const UNIT_AFTER_EXPRESSION = /^(?:[dsl]?v(?:w|h|i|b|min|max))(?![\w-])/;
const SCREEN_VARIANT = /^(?:max-|min-)?(?:sm|md|lg|xl|2xl)$/;
const ARBITRARY_SCREEN_VARIANT = /^(?:min|max)-\[[^\]]+\]$/;
/** Media features that depend on the window or the device, not on the canvas. */
const DEVICE_MEDIA =
  /\b(?:(?:min-|max-)?(?:width|height|aspect-ratio|resolution)|orientation|prefers-color-scheme)\b/;
const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z])/gi;

const NO_CANVAS_HINT =
  "Use pixels or Tailwind sizes (h-full, h-[540px]): the canvas is always 1920×1080 and 1 rem is 32 px (spec §9).";
const NO_VARIANT_HINT = "Remove the variant: a slide looks the same on every screen (spec §12).";

/** One piece of text found in the code, with where it starts in the file. */
interface Found {
  readonly text: string;
  readonly offset: number;
  /** The text follows an expression of a template literal. */
  readonly afterExpression: boolean;
}

/** Every string of the code: literals and the parts of template literals. */
function strings(node: unknown): Found[] {
  const found: Found[] = [];
  walk(node, (each) => {
    // The source of an import is a path, not a class.
    if (each.type === "ImportDeclaration") return false;
    if (each.type === "Literal" && typeof each.value === "string") {
      found.push({ text: each.value, offset: each.start + 1, afterExpression: false });
    }
    if (each.type === "TemplateLiteral") {
      (each.quasis as AstNode[]).forEach((quasi, index) => {
        const text = (quasi.value as { cooked?: string | null }).cooked ?? "";
        found.push({ text, offset: quasi.start, afterExpression: index > 0 });
      });
      for (const expression of each.expressions as AstNode[]) found.push(...strings(expression));
      return false;
    }
    return undefined;
  });
  return found;
}

/** Splits a class at the `:` of its variants, leaving those inside `[…]` and `(…)`. */
function splitVariants(token: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < token.length; index++) {
    const char = token[index];
    if (char === "[" || char === "(") depth++;
    else if (char === "]" || char === ")") depth--;
    else if (char === ":" && depth === 0) {
      parts.push(token.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(token.slice(start));
  return parts;
}

/** A hex color as one spelling: upper case, six or eight digits. */
function normalizeHex(hex: string): string {
  const digits = hex.slice(1).toUpperCase();
  const long = digits.length <= 4 ? [...digits].map((digit) => digit + digit).join("") : digits;
  return `#${long}`;
}

/** A color written by hand, for the repeated-colors rule. */
interface HandColor {
  readonly color: string;
  readonly written: string;
  readonly file: string;
  readonly position: Position;
}

interface Collected {
  readonly issues: ReportIssue[];
  readonly colors: HandColor[];
}

/** Classes of the code (Tailwind reads every string of it) and the strings of `style`. */
function checkCode(code: CodeFile, slide: string, into: Collected, dark = false): void {
  const at = (offset: number): Position => code.at({ start: offset });
  const issue = (
    rule: string,
    severity: ReportIssue["severity"],
    offset: number,
    message: string,
    hint: string,
  ): void => {
    into.issues.push({ severity, rule, file: code.file, ...at(offset), slide, message, hint });
  };

  for (const { text, offset } of strings(code.ast)) {
    for (const match of text.matchAll(/\S+/g)) {
      const token = match[0];
      const start = offset + (match.index ?? 0);
      const parts = splitVariants(token);
      const utility = (parts.at(-1) ?? "").replace(/^!/, "");
      if (
        VIEWPORT_UTILITY.test(utility) ||
        (utility.includes("[") && VIEWPORT_UNIT.test(utility))
      ) {
        issue(
          "vw-vh",
          "error",
          start,
          `\`${token}\` measures the browser window (vw, vh), not the canvas.`,
          NO_CANVAS_HINT,
        );
      }
      for (const variant of parts.slice(0, -1)) {
        if (SCREEN_VARIANT.test(variant) || (variant === "dark" && !dark)) {
          issue(
            "device-variant",
            "warning",
            start,
            `\`${token}\`: the \`${variant}:\` variant depends on the device and generates no CSS, so it does nothing.`,
            NO_VARIANT_HINT,
          );
        } else if (ARBITRARY_SCREEN_VARIANT.test(variant)) {
          issue(
            "device-variant",
            "warning",
            start,
            `\`${token}\`: the \`${variant}:\` variant depends on the size of the window, not of the canvas.`,
            NO_VARIANT_HINT,
          );
        }
      }
      for (const bracket of utility.matchAll(/\[[^\]]*\]/g)) {
        for (const hex of bracket[0].matchAll(HEX)) {
          into.colors.push({
            color: normalizeHex(hex[0]),
            written: hex[0],
            file: code.file,
            position: at(start),
          });
        }
      }
    }
  }

  walk(code.ast, (node) => {
    if (node.type !== "JSXAttribute" || jsxName(node.name) !== "style") return undefined;
    for (const { text, offset, afterExpression } of strings(node.value)) {
      if (VIEWPORT_UNIT.test(text) || (afterExpression && UNIT_AFTER_EXPRESSION.test(text))) {
        issue(
          "vw-vh",
          "error",
          offset,
          `The style ${JSON.stringify(text.trim())} measures the browser window (vw, vh), not the canvas.`,
          NO_CANVAS_HINT,
        );
      }
      for (const hex of text.matchAll(HEX)) {
        into.colors.push({
          color: normalizeHex(hex[0]),
          written: hex[0],
          file: code.file,
          position: at(offset + (hex.index ?? 0)),
        });
      }
    }
    return false;
  });
}

/** Viewport units, media queries that depend on the device and colors of a stylesheet. */
function checkCss(file: string, css: string, slide: string | undefined, into: Collected): void {
  let root: postcss.Root;
  try {
    root = postcss.parse(css);
  } catch {
    return; // Reported as css-syntax.
  }
  const place = (node: postcss.Node): Position => ({
    line: node.source?.start?.line ?? 1,
    column: node.source?.start?.column ?? 1,
  });
  const extra = slide === undefined ? {} : { slide };
  root.walkDecls((declaration) => {
    if (VIEWPORT_UNIT.test(declaration.value)) {
      into.issues.push({
        severity: "error",
        rule: "vw-vh",
        file,
        ...place(declaration),
        ...extra,
        message: `\`${declaration.prop}: ${declaration.value}\` measures the browser window (vw, vh), not the canvas.`,
        hint: NO_CANVAS_HINT,
      });
    }
    if (slide === undefined) return;
    for (const hex of declaration.value.matchAll(HEX)) {
      into.colors.push({
        color: normalizeHex(hex[0]),
        written: hex[0],
        file,
        position: place(declaration),
      });
    }
  });
  root.walkAtRules("media", (rule) => {
    if (!DEVICE_MEDIA.test(rule.params)) return;
    into.issues.push({
      severity: "warning",
      rule: "media-query",
      file,
      ...place(rule),
      ...extra,
      message: `\`@media ${rule.params}\` depends on the window or the device, not on the canvas.`,
      hint: NO_VARIANT_HINT,
    });
  });
}

/** Colors written by hand in more than one slide: one warning per slide, at its first use. */
function repeatedColors(
  colors: readonly (HandColor & { slide: string })[],
  theme: Readonly<Record<string, string>>,
): ReportIssue[] {
  const bySlide = new Map<string, Map<string, HandColor & { slide: string }>>();
  for (const each of colors) {
    const slides = bySlide.get(each.color) ?? new Map();
    if (!slides.has(each.slide)) slides.set(each.slide, each);
    bySlide.set(each.color, slides);
  }
  const themeName = (color: string): string | undefined =>
    Object.entries(theme).find(
      ([, value]) => /^#[0-9a-f]+$/i.test(value.trim()) && normalizeHex(value.trim()) === color,
    )?.[0];
  const issues: ReportIssue[] = [];
  for (const [color, slides] of bySlide) {
    if (slides.size < 2) continue;
    const ids = [...slides.keys()];
    const name = themeName(color);
    for (const first of slides.values()) {
      issues.push({
        severity: "warning",
        rule: "repeated-color",
        file: first.file,
        ...first.position,
        slide: first.slide,
        message: `The color \`${first.written}\` is written by hand in ${ids.length} slides (${ids.join(", ")}).`,
        hint:
          name === undefined
            ? "Add it to theme.colors in presentation.json and use its classes (text-<name>, bg-<name>…) or var(--color-<name>) (spec §12)."
            : `It is \`${name}\` of the theme: use text-${name}, bg-${name}… or var(--color-${name}) (spec §12).`,
      });
    }
  }
  return issues;
}

/** The canvas and Tailwind rules over every slide and `styles/global.css`. */
export function checkCanvas(
  root: string,
  slides: readonly LoadedSlide[],
  theme: Readonly<Record<string, string>>,
  dark = false,
): ReportIssue[] {
  const issues: ReportIssue[] = [];
  const colors: (HandColor & { slide: string })[] = [];
  for (const slide of slides) {
    const into: Collected = { issues, colors: [] };
    for (const code of slide.code) checkCode(code, slide.ref.id, into, dark);
    const file = `${slide.ref.dir}/${SLIDE_STYLE_FILE}`;
    if (existsSync(resolve(root, file)))
      checkCss(file, readFileSync(resolve(root, file), "utf8"), slide.ref.id, into);
    colors.push(...into.colors.map((color) => ({ ...color, slide: slide.ref.id })));
  }
  const global = resolve(root, GLOBAL_STYLE_FILE);
  if (existsSync(global))
    checkCss(GLOBAL_STYLE_FILE, readFileSync(global, "utf8"), undefined, { issues, colors: [] });
  return [...issues, ...repeatedColors(colors, theme)];
}
