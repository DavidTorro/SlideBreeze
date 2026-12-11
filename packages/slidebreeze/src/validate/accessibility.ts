import type { ReportIssue } from "../cli/report.ts";
import { type AstNode, type CodeFile, isNode, jsxName, literalAttribute, walk } from "./code.ts";

/**
 * What a slide's code must do for screen readers and the keyboard (spec §18): every `<img>` says
 * what it shows (`img-alt`), and nothing jumps ahead in the Tab order (`tabindex`).
 */

const ALT_HINT =
  'Describe the image in alt, with its text in text.yaml (alt={text.photoAlt}), or write alt="" if it is only decorative (spec §18).';
const TABINDEX_HINT =
  'Use tabindex="0" to put it in the Tab order where it is, or tabindex="-1" to focus it only from code (spec §18).';

/** The number a `tabindex` attribute holds when it is written literally (`"2"`, `{2}`). */
function literalNumber(value: unknown): number | undefined {
  const text = literalAttribute(value);
  if (text !== undefined) return text.trim() === "" ? undefined : Number(text);
  if (!isNode(value) || value.type !== "JSXExpressionContainer") return undefined;
  const expression = value.expression;
  if (isNode(expression) && expression.type === "Literal" && typeof expression.value === "number") {
    return expression.value;
  }
  return undefined;
}

/** `img-alt` (error) and `tabindex` (warning) in one code file of a slide. */
export function checkAccessibility(code: CodeFile, slide: string): ReportIssue[] {
  const issues: ReportIssue[] = [];
  walk(code.ast, (node) => {
    if (node.type !== "JSXOpeningElement") return undefined;
    const attributes = node.attributes as AstNode[];
    // Spread attributes may bring any of them: nothing can be said for sure.
    if (attributes.some((attribute) => attribute.type !== "JSXAttribute")) return undefined;
    const named = (name: string) =>
      attributes.find((attribute) => jsxName(attribute.name).toLowerCase() === name);
    if (jsxName(node.name) === "img" && !named("alt")) {
      issues.push({
        severity: "error",
        rule: "img-alt",
        file: code.file,
        ...code.at(node),
        slide,
        message: "<img> has no alt attribute: screen readers cannot tell what it shows.",
        hint: ALT_HINT,
      });
    }
    const tabindex = named("tabindex");
    const value = tabindex && literalNumber(tabindex.value);
    if (tabindex && value !== undefined && value > 0) {
      issues.push({
        severity: "warning",
        rule: "tabindex",
        file: code.file,
        ...code.at(tabindex),
        slide,
        message: `tabindex="${value}" puts this element ahead of the rest in the Tab order.`,
        hint: TABINDEX_HINT,
      });
    }
    return undefined;
  });
  return issues;
}
