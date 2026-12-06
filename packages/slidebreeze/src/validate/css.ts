import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SLIDE_STYLE_FILE, scopeCss, scopeSlideCss } from "../build/slide-css.ts";
import { GLOBAL_STYLE_FILE } from "../build/styles.ts";
import type { ReportIssue } from "../cli/report.ts";
import type { SlideRef } from "./manifest.ts";

/** `file:line:column: message`, as `scopeCss` writes its errors. */
const LOCATED = /^(.+?):(\d+):(\d+): ([\s\S]*)$/;

/** A short name for each kind of error `scopeCss` raises. */
function cssRule(message: string): string {
  if (message.startsWith("@theme")) return "css-theme";
  if (message.includes("reaches outside")) return "css-scope";
  return "css-syntax";
}

/** Runs `scope` and turns its error, if any, into a report issue with the same message. */
function reviewCss(file: string, scope: () => unknown, slide?: string): ReportIssue[] {
  try {
    scope();
    return [];
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    const match = LOCATED.exec(text);
    const message = match?.[4] ?? text;
    return [
      {
        severity: "error",
        rule: cssRule(message),
        file,
        ...(match ? { line: Number(match[2]), column: Number(match[3]) } : {}),
        ...(slide === undefined ? {} : { slide }),
        message,
      },
    ];
  }
}

/**
 * A slide's `style.css` stays inside its slide (spec §12): no `html`, `body` or `:root`, no
 * `@theme`, and valid CSS. Same check and message as `dev` and `build`.
 */
export function checkSlideCss(root: string, slide: SlideRef): ReportIssue[] {
  const file = `${slide.dir}/${SLIDE_STYLE_FILE}`;
  const path = resolve(root, file);
  if (!existsSync(path)) return [];
  const css = readFileSync(path, "utf8");
  return reviewCss(file, () => scopeSlideCss(css, { id: slide.id, file }), slide.id);
}

/** `styles/global.css` stays inside the canvas, with the options the build uses (styles.ts). */
export function checkGlobalCss(root: string): ReportIssue[] {
  const path = resolve(root, GLOBAL_STYLE_FILE);
  if (!existsSync(path)) return [];
  const css = readFileSync(path, "utf8");
  return reviewCss(GLOBAL_STYLE_FILE, () =>
    scopeCss(css, {
      file: GLOBAL_STYLE_FILE,
      prefix: "[data-slidebreeze-canvas]",
      inside: "the slides",
    }),
  );
}
