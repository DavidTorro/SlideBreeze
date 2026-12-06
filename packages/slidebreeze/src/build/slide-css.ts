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

/**
 * Applies a slide's `style.css` only to its own slide (spec §12): every selector gets the slide's
 * container selector in front (`[data-slide="<id>"] .card`), and its `@keyframes` are renamed
 * (`slide-<id>--<name>`), together with the `animation` and `animation-name` values that use them,
 * so two slides never clash. Rules nested inside another rule follow their parent. Rules for
 * `html`, `body` or `:root` are errors with the file and line, as is broken CSS.
 *
 * The rules stay outside Tailwind's layers, so they win over its classes on the same element.
 */
export function scopeSlideCss(css: string, { id, file }: SlideCssOptions): string {
  let root: postcss.Root;
  try {
    root = postcss.parse(css);
  } catch (error) {
    if (error instanceof CssSyntaxError) {
      throw new Error(`${file}:${error.line ?? 1}:${error.column ?? 1}: ${error.reason}`);
    }
    throw error;
  }

  const prefix = `[data-slide="${id}"]`;
  const keyframes = new Map<string, string>();
  root.walkAtRules((node) => {
    if (!isKeyframes(node)) return;
    const name = node.params.trim();
    const scoped = `slide-${id}--${name}`;
    keyframes.set(name, scoped);
    node.params = scoped;
  });

  root.walkRules((rule: Rule) => {
    const parent = rule.parent;
    if (parent?.type === "rule") return;
    if (parent?.type === "atrule" && isKeyframes(parent as AtRule)) return;
    const selectors = selectorParser().astSync(rule.selector);
    rule.selector = selectors.nodes
      .map((selector) => {
        const text = selector.toString().trim();
        if (reachesPage(selector)) {
          throw new Error(
            `${position(file, rule)}: "${text}" reaches outside the slide. A slide's ${SLIDE_STYLE_FILE} ` +
              "only styles its own elements: html, body and :root are not allowed (spec §12).",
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
