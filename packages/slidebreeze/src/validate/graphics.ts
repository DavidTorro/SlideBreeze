import type { ReportIssue } from "../cli/report.ts";
import {
  type AstNode,
  type CodeFile,
  isNode,
  jsxName,
  literalAttribute,
  stringLiteral,
  walk,
} from "./code.ts";

/**
 * `graphic-alt` (warning, spec §18): an `<svg>`, a `<canvas>` or an element written with
 * `role="img"` that clearly has no text alternative. The review is static and conservative: when
 * something it cannot read (spread attributes, a computed `role` or `aria-hidden`) may change the
 * answer, it says nothing. Components (`<Chart />`) are never taken for images. `<img>` is the
 * `img-alt` rule's (accessibility.ts).
 */

const HINTS = {
  svg: 'Name it with aria-label={text.chartAlt} (its text in text.yaml) or a <title>{text.chartAlt}</title> child, or add aria-hidden="true" if it is only decorative (spec §18).',
  canvas:
    'Name it with aria-label={text.chartAlt} (its text in text.yaml) or put fallback content inside <canvas>, or add aria-hidden="true" if it is only decorative (spec §18).',
  role: 'Name it with aria-label={text.chartAlt} (its text in text.yaml) or aria-labelledby, or remove role="img" if it is not an image (spec §18).',
} as const;

/** What the elements around an element tell about it. */
interface Context {
  /** An ancestor hides it, is itself a graphic, or may do either in a way the review cannot read. */
  readonly covered: boolean;
  /** The nearest enclosing `<figure>` has a caption or a name. */
  readonly namedFigure: boolean;
}

type Attributes = readonly AstNode[];
const attribute = (attributes: Attributes, name: string): AstNode | undefined =>
  attributes.find((each) => jsxName(each.name).toLowerCase() === name);

/**
 * The text of an attribute: a string when written literally, `""` for a bare attribute or an
 * empty expression, `undefined` when computed (the review cannot know it).
 */
function attributeText(node: AstNode): string | undefined {
  const value = node.value;
  if (value === null || value === undefined) return "";
  const literal = literalAttribute(value);
  if (literal !== undefined) return literal;
  if (isNode(value) && value.type === "JSXExpressionContainer") {
    const expression = value.expression;
    if (isNode(expression) && expression.type === "JSXEmptyExpression") return "";
    if (isNode(expression) && expression.type === "Literal") return String(expression.value);
  }
  return undefined;
}

/** `aria-hidden` says yes (`true`), no (`false`) or something computed (`undefined`). */
function hidden(attributes: Attributes): boolean | undefined {
  const node = attribute(attributes, "aria-hidden");
  if (node === undefined) return false;
  if (node.value === null || node.value === undefined) return true;
  const text = attributeText(node);
  return text === undefined ? undefined : text.trim().toLowerCase() === "true";
}

/** The first token of a literal `role`, `""` with no role, `undefined` when computed. */
function role(attributes: Attributes): string | undefined {
  const node = attribute(attributes, "role");
  if (node === undefined) return "";
  const text = attributeText(node);
  return text === undefined ? undefined : (text.trim().toLowerCase().split(/\s+/)[0] ?? "");
}

/** Whether JSX children hold something to read: text, a computed value or an element with it. */
function hasContent(children: unknown): boolean {
  if (!Array.isArray(children)) return false;
  return children.some((child: unknown) => {
    if (!isNode(child)) return false;
    if (child.type === "JSXText") return String(child.value).trim() !== "";
    if (child.type === "JSXExpressionContainer") {
      const expression = child.expression;
      if (!isNode(expression) || expression.type === "JSXEmptyExpression") return false;
      const literal = stringLiteral(expression);
      return literal === undefined || literal.trim() !== "";
    }
    if (child.type === "JSXElement" || child.type === "JSXFragment") {
      return hasContent(child.children);
    }
    return false;
  });
}

/** Direct children (through fragments) named one of `names` that hold some content. */
function hasChildWithContent(children: unknown, names: readonly string[]): boolean {
  if (!Array.isArray(children)) return false;
  return children.some((child: unknown) => {
    if (!isNode(child)) return false;
    if (child.type === "JSXFragment") return hasChildWithContent(child.children, names);
    if (child.type !== "JSXElement") return false;
    const opening = child.openingElement as AstNode;
    return names.includes(jsxName(opening.name)) && hasContent(child.children);
  });
}

/**
 * The first naming attribute written empty, `"named"` when one has (or may have) a value, or
 * `undefined` when there is none.
 */
function naming(attributes: Attributes, names: readonly string[]): AstNode | "named" | undefined {
  let empty: AstNode | undefined;
  for (const name of names) {
    const node = attribute(attributes, name);
    if (node === undefined) continue;
    const text = attributeText(node);
    if (text === undefined || text.trim() !== "") return "named";
    empty ??= node;
  }
  return empty;
}

/** `graphic-alt` in one code file of a slide. */
export function checkGraphics(code: CodeFile, slide: string): ReportIssue[] {
  const issues: ReportIssue[] = [];

  const visit = (node: unknown, context: Context): void =>
    walk(node, (child) => {
      if (child.type !== "JSXElement") return undefined;
      element(child, context);
      return false;
    });

  const element = (node: AstNode, context: Context): void => {
    const opening = node.openingElement as AstNode;
    const attributes = opening.attributes as Attributes;
    const name = jsxName(opening.name);
    // Attribute values are not children of the element: they keep the outer context.
    visit(attributes, context);

    const intrinsic = /^[a-z]/.test(name) && !name.includes(".");
    const spread = attributes.some((each) => each.type !== "JSXAttribute");
    const isHidden = spread ? undefined : hidden(attributes);
    const kind = spread ? undefined : role(attributes);
    const graphic =
      intrinsic &&
      name !== "img" &&
      (((name === "svg" || name === "canvas") && (kind === "" || kind === "img")) ||
        kind === "img");

    if (graphic && !context.covered && isHidden === false) {
      const issue = missing(node, name, kind === "img", attributes, context);
      if (issue) issues.push(issue);
    }

    let namedFigure = context.namedFigure;
    if (name === "figure") {
      namedFigure =
        spread ||
        naming(attributes, ["aria-label", "aria-labelledby"]) === "named" ||
        hasChildWithContent(node.children, ["figcaption"]);
    }
    const covered =
      context.covered ||
      isHidden !== false ||
      kind === undefined ||
      kind === "img" ||
      name === "svg" ||
      name === "canvas";
    // A component may render its children anywhere: they are checked as if outside it.
    visit(node.children, {
      covered: intrinsic ? covered : context.covered,
      namedFigure,
    });
  };

  const missing = (
    node: AstNode,
    name: string,
    imgRole: boolean,
    attributes: Attributes,
    context: Context,
  ): ReportIssue | undefined => {
    const label = imgRole ? `<${name} role="img">` : `<${name}>`;
    const hint = imgRole && name !== "svg" && name !== "canvas" ? HINTS.role : HINTS[name as "svg"];
    const found = naming(attributes, ["aria-label", "aria-labelledby", "title"]);
    if (found === "named") return undefined;
    if (name === "svg" && hasChildWithContent(node.children, ["title", "desc"])) return undefined;
    // The content of an element with role="img" is not read: canvas fallback only counts without it.
    if (name === "canvas" && !imgRole && hasContent(node.children)) return undefined;
    if (found === undefined && context.namedFigure) return undefined;
    const problem =
      found === undefined ? "has no text alternative" : `has an empty ${jsxName(found.name)}`;
    return {
      severity: "warning",
      rule: "graphic-alt",
      file: code.file,
      ...code.at(found ?? node),
      slide,
      message: `${label} ${problem}: screen readers cannot tell what it shows.`,
      hint,
    };
  };

  visit(code.ast, { covered: false, namedFigure: false });
  return issues;
}
