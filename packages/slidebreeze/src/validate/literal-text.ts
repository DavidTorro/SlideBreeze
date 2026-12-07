import type { ReportIssue } from "../cli/report.ts";
import { type AstNode, type CodeFile, jsxName, literalAttribute, walk } from "./code.ts";

/** Attributes whose value people read: a literal there is deck text outside `text.yaml`. */
const READABLE_ATTRIBUTES = new Set(["alt", "title", "aria-label", "placeholder", "label"]);

export interface LiteralText {
  readonly text: string;
  readonly node: AstNode;
}

/**
 * Every piece of literal text that a slide would paint or read aloud: JSX text, string literals
 * placed as children, and literal values of readable attributes (spec §16, point 5).
 */
export function literalTexts(ast: AstNode): LiteralText[] {
  const found: LiteralText[] = [];
  walk(ast, (node, parent) => {
    if (node.type === "JSXText" && String(node.value).trim() !== "") {
      found.push({ text: String(node.value).trim(), node });
    }
    if (
      node.type === "JSXExpressionContainer" &&
      (parent?.type === "JSXElement" || parent?.type === "JSXFragment")
    ) {
      const expression = node.expression as AstNode;
      if (expression.type === "Literal" && typeof expression.value === "string") {
        if (expression.value.trim() !== "") found.push({ text: expression.value, node });
      }
    }
    if (node.type === "JSXAttribute" && READABLE_ATTRIBUTES.has(jsxName(node.name))) {
      const literal = literalAttribute(node.value);
      if (literal !== undefined && literal.trim() !== "") found.push({ text: literal, node });
    }
  });
  return found;
}

const MAX_SHOWN = 60;

/** Text written in a slide's code instead of its `text.yaml` is a warning (spec §16, point 5). */
export function checkLiteralText(code: CodeFile, slide: string, yamlFile: string): ReportIssue[] {
  return literalTexts(code.ast).map(({ text, node }) => {
    const shown = text.length > MAX_SHOWN ? `${text.slice(0, MAX_SHOWN)}…` : text;
    return {
      severity: "warning",
      rule: "literal-text",
      file: code.file,
      ...code.at(node),
      slide,
      message: `Text written in the code: ${JSON.stringify(shown)}. Deck text lives in text.yaml.`,
      hint: `Move it to ${yamlFile} and use it as \`text.<key>\`, so anyone can edit it (spec §16).`,
    };
  });
}
