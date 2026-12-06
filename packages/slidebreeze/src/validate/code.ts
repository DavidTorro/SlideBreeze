import { parseAst } from "vite";
import type { ReportIssue } from "../cli/report.ts";
import { LineIndex, type Position } from "./positions.ts";

/**
 * Code files of a slide folder, parsed with Vite's parser (Oxc, the one the build uses), so the
 * review never runs them. Only syntax errors are found here: type errors are for the editor and
 * `tsc` (validate.md, out of scope).
 */

/** An ESTree node as the parser gives it: offsets are UTF-16, like JavaScript strings. */
export interface AstNode {
  readonly type: string;
  readonly start: number;
  readonly end: number;
  readonly [key: string]: unknown;
}

export interface CodeFile {
  /** Path relative to the project root, POSIX form. */
  readonly file: string;
  readonly source: string;
  readonly ast: AstNode;
  /** Where a node starts, 1-based. */
  readonly at: (node: { start: number }) => Position;
}

const LANGS = { ".tsx": "tsx", ".ts": "ts", ".jsx": "jsx", ".js": "js" } as const;

/** Extensions of the code Tailwind reads in a slide folder (styles.ts). */
export const CODE_EXTENSIONS = Object.keys(LANGS);

export const isNode = (value: unknown): value is AstNode =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { type?: unknown }).type === "string";

/**
 * Parses a code file. A syntax error becomes a `syntax` issue at its place, with the parser's
 * message, as `dev` and `build` show it.
 */
export function parseCode(
  file: string,
  source: string,
  slide?: string,
): { code: CodeFile } | { issue: ReportIssue } {
  const extension = file.slice(file.lastIndexOf(".")) as keyof typeof LANGS;
  const lines = new LineIndex(source);
  try {
    const ast = parseAst(source, { lang: LANGS[extension] ?? "tsx" }) as unknown as AstNode;
    return { code: { file, source, ast, at: (node) => lines.at(node.start) } };
  } catch (error) {
    const { pos, message } = error as { pos?: unknown; message?: unknown };
    // "Parse failed with 1 error:\nUnexpected token\n1: …": the second line is the reason.
    const reason = String(message ?? error).split("\n")[1] ?? String(message ?? error);
    return {
      issue: {
        severity: "error",
        rule: "syntax",
        file,
        ...(typeof pos === "number" ? lines.at(pos) : {}),
        ...(slide === undefined ? {} : { slide }),
        message: reason.trim(),
      },
    };
  }
}

/**
 * Calls `visit` for every node under `node`, parents first, with its parent. Returning `false`
 * skips the children of that node.
 */
export function walk(
  node: unknown,
  visit: (node: AstNode, parent: AstNode | undefined) => unknown,
  parent?: AstNode,
): void {
  if (Array.isArray(node)) {
    for (const item of node) walk(item, visit, parent);
    return;
  }
  if (!isNode(node)) return;
  if (visit(node, parent) === false) return;
  for (const [key, child] of Object.entries(node)) {
    if (key !== "type" && typeof child === "object" && child !== null) walk(child, visit, node);
  }
}

/** The name of a JSX attribute or element (`aria-label`, `svg:path`, `Icons.Wind`). */
export function jsxName(node: unknown): string {
  if (!isNode(node)) return "";
  if (node.type === "JSXIdentifier") return String(node.name);
  if (node.type === "JSXNamespacedName") return `${jsxName(node.namespace)}:${jsxName(node.name)}`;
  if (node.type === "JSXMemberExpression")
    return `${jsxName(node.object)}.${jsxName(node.property)}`;
  return "";
}

/** The string a JSX attribute holds when it is written literally (`a="x"`, `a={"x"}`). */
export function literalAttribute(value: unknown): string | undefined {
  if (!isNode(value)) return undefined;
  if (value.type === "Literal" && typeof value.value === "string") return value.value;
  if (value.type === "JSXExpressionContainer") return stringLiteral(value.expression);
  return undefined;
}

/** The value of a string literal, or of a template literal without expressions. */
export function stringLiteral(node: unknown): string | undefined {
  if (!isNode(node)) return undefined;
  if (node.type === "Literal" && typeof node.value === "string") return node.value;
  if (node.type === "TemplateLiteral" && (node.expressions as unknown[]).length === 0) {
    const [quasi] = node.quasis as AstNode[];
    return (quasi?.value as { cooked?: string } | undefined)?.cooked ?? undefined;
  }
  return undefined;
}
