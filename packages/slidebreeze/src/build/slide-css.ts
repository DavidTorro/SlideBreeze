import postcss, { type AtRule, CssSyntaxError, type Node, type Rule } from "postcss";
import selectorParser from "postcss-selector-parser";

/** The optional stylesheet of a slide folder (spec §7.1, §12). */
export const SLIDE_STYLE_FILE = "style.css";

/** Elements outside every slide: a slide's stylesheet may not style them (spec §12). */
const PAGE_TAGS = new Set(["html", "body"]);
const PAGE_PSEUDOS = new Set([":root"]);

const ANIMATION_PROPERTIES = /^(?:-webkit-)?animation(?:-name)?$/i;
const isKeyframes = (node: AtRule): boolean => /^(?:-webkit-)?keyframes$/i.test(node.name);

export interface SlideCssOptions {
  /** The slide id from `presentation.json`: its container has `data-slide="<id>"`. */
  readonly id: string;
  /** The file, relative to the project root, for error messages. */
  readonly file: string;
}

export interface ScopeOptions {
  /** The file, relative to the project root, for error messages. */
  readonly file: string;
  /** Selector put in front of every top-level selector. */
  readonly prefix: string;
  /** What the rules must stay inside, for the error message: "the slide", "the slides". */
  readonly inside: string;
  /** When given, `@keyframes x` becomes `<keyframes>x` along with the animations that use it. */
  readonly keyframes?: string;
}

/** At-rules whose content is not a list of rules to scope: frames, Tailwind definitions. */
const UNSCOPED_AT_RULES = /^(?:-webkit-)?keyframes$|^utility$|^custom-variant$|^variant$/i;

const position = (file: string, node: Node): string =>
  `${file}:${node.source?.start?.line ?? 1}:${node.source?.start?.column ?? 1}`;

/** Whether the selector reaches `html`, `body` or `:root`, also inside `:is()`, `:not()`… */
function reachesPage(selector: selectorParser.Selector): boolean {
  let found = false;
  selector.walk((node) => {
    if (node.type === "tag" && PAGE_TAGS.has(node.value.toLowerCase())) found = true;
    if (node.type === "pseudo" && PAGE_PSEUDOS.has(node.value.toLowerCase())) found = true;
  });
  return found;
}

/** Rules nested in another rule follow their parent; frames and Tailwind definitions are left. */
function isScoped(rule: Rule): boolean {
  for (let parent = rule.parent; parent && parent.type !== "root"; parent = parent.parent) {
    if (parent.type === "rule") return false;
    if (parent.type === "atrule" && UNSCOPED_AT_RULES.test((parent as AtRule).name)) return false;
  }
  return true;
}

/**
 * Keeps a stylesheet inside part of the page (spec §12): every top-level selector gets `prefix` in
 * front, also inside `@media`, `@supports` or `@layer`. Rules for `html`, `body` or `:root`, and
 * `@theme` (the theme lives in `presentation.json`), are errors with the file and line, as is
 * broken CSS.
 */
export function scopeCss(css: string, options: ScopeOptions): string {
  const { file, prefix, inside } = options;
  let root: postcss.Root;
  try {
    root = postcss.parse(css);
  } catch (error) {
    if (error instanceof CssSyntaxError) {
      throw new Error(`${file}:${error.line ?? 1}:${error.column ?? 1}: ${error.reason}`);
    }
    throw error;
  }

  root.walkAtRules("import", (node) => {
    if (!/(?:^|["'(\s])(?:https?:)?\/\//i.test(node.params)) return;
    throw new Error(
      `${position(file, node)}: @import of a stylesheet on the internet: the final HTML makes no ` +
        'network requests (spec §13). For a font, put its name in "theme.fonts" of ' +
        "presentation.json (SlideBreeze downloads it once); for anything else, copy the file into " +
        "the project.",
    );
  });

  root.walkAtRules("theme", (node) => {
    throw new Error(
      `${position(file, node)}: @theme is not allowed here: put theme values in the "theme" of presentation.json (spec §12).`,
    );
  });

  const keyframes = new Map<string, string>();
  if (options.keyframes !== undefined) {
    const rename = options.keyframes;
    root.walkAtRules((node) => {
      if (!isKeyframes(node)) return;
      const name = node.params.trim();
      keyframes.set(name, `${rename}${name}`);
      node.params = `${rename}${name}`;
    });
  }

  root.walkRules((rule: Rule) => {
    if (!isScoped(rule)) return;
    const selectors = selectorParser().astSync(rule.selector);
    rule.selector = selectors.nodes
      .map((selector) => {
        const text = selector.toString().trim();
        if (reachesPage(selector)) {
          throw new Error(
            `${position(file, rule)}: "${text}" reaches outside ${inside}. This file only styles ` +
              "elements inside the canvas: html, body and :root are not allowed (spec §12).",
          );
        }
        return `${prefix} ${text}`;
      })
      .join(", ");
  });

  if (keyframes.size > 0) {
    root.walkDecls(ANIMATION_PROPERTIES, (declaration) => {
      declaration.value = postcss.list
        .comma(declaration.value)
        .map((animation) =>
          postcss.list
            .space(animation)
            .map((token) => keyframes.get(token) ?? token)
            .join(" "),
        )
        .join(", ");
    });
  }

  return root.toString();
}

/**
 * Applies a slide's `style.css` only to its own slide (spec §12): every selector gets the slide's
 * container selector in front (`[data-slide="<id>"] .card`), and its `@keyframes` are renamed
 * (`slide-<id>--<name>`), together with the `animation` and `animation-name` values that use them,
 * so two slides never clash. Rules nested inside another rule follow their parent.
 *
 * The rules stay outside Tailwind's layers, so they win over its classes on the same element.
 */
export function scopeSlideCss(css: string, { id, file }: SlideCssOptions): string {
  return scopeCss(css, {
    file,
    prefix: `[data-slide="${id}"]`,
    inside: "the slide",
    keyframes: `slide-${id}--`,
  });
}
