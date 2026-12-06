import type { ReportIssue } from "../cli/report.ts";
import { parseCount, separators } from "../runtime/count.ts";
import { formatPath } from "../schema/errors.ts";
import { type AstNode, jsxName, literalAttribute, walk } from "./code.ts";
import type { LoadedSlide } from "./slide.ts";
import { resolveAccess } from "./text-keys.ts";

/** Whether a JSX element has `animate="count"`. */
function counts(element: AstNode): boolean {
  const opening = element.openingElement as AstNode;
  return (opening.attributes as AstNode[]).some(
    (attribute) =>
      attribute.type === "JSXAttribute" &&
      jsxName(attribute.name) === "animate" &&
      literalAttribute(attribute.value) === "count",
  );
}

/**
 * A `count` whose number in `text.yaml` cannot be read with the presentation's `lang` is an error
 * (spec §11.2), checked with the runtime's own `parseCount`.
 */
export function checkCountNumbers(slide: LoadedSlide, lang: string): ReportIssue[] {
  const { yaml, usage, main, ref, yamlFile } = slide;
  if (yaml === undefined || usage === undefined || main === undefined) return [];
  const issues: ReportIssue[] = [];
  const { group, decimal } = separators(lang);
  walk(main.ast, (node) => {
    if (node.type !== "JSXElement" || !counts(node)) return;
    walk(node.children, (inner) => {
      if (inner.type !== "JSXExpressionContainer") return;
      const path = usage.pathOf(inner.expression as AstNode);
      if (path === undefined) return;
      for (const { path: at, value } of resolveAccess(yaml.data, path).values) {
        if (typeof value !== "string" || parseCount(value, lang) !== undefined) continue;
        const position = yaml.positionOf(at);
        issues.push({
          severity: "error",
          rule: "count-number",
          file: yamlFile,
          ...(position ? { line: position.line, column: position.col } : {}),
          key: formatPath(at),
          slide: ref.id,
          message: `\`count\` cannot read a number in ${JSON.stringify(value)} with lang "${lang}".`,
          hint: `Write the number as it should look, with the separators of "${lang}": "12${group}500", "4${decimal}8", "98 %" (spec §11.2).`,
        });
      }
    });
    return false;
  });
  return issues;
}
