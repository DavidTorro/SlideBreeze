import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { IMAGE_PATH, NOT_LOCAL } from "../build/yaml-module.ts";
import type { ReportIssue } from "../cli/report.ts";
import { formatPath } from "../schema/errors.ts";
import { type AstNode, isNode, jsxName, walk } from "./code.ts";
import type { LoadedSlide } from "./slide.ts";
import { resolveAccess } from "./text-keys.ts";

interface Value {
  readonly value: unknown;
  readonly path?: (string | number)[];
  readonly node: AstNode;
}
const SUPPORTED = /\.(?:png|jpe?g|webp|svg)$/i;
const DATA_IMAGE = /^data:image\/(?:png|jpeg|webp|svg\+xml)[;,]/i;

/** Static, conservative checks for known visual props, including YAML map bindings/spreads. */
export function checkVisualInputs(root: string, slide: LoadedSlide): ReportIssue[] {
  const issues: ReportIssue[] = [];
  const seen = new Set<string>();
  for (const code of slide.code) {
    const values = (node: AstNode): Value[] => {
      if (node.type === "JSXExpressionContainer")
        return isNode(node.expression) ? values(node.expression) : [];
      if (node.type === "Literal") return [{ value: node.value, node }];
      if (
        node.type === "UnaryExpression" &&
        node.operator === "-" &&
        isNode(node.argument) &&
        node.argument.type === "Literal"
      )
        return [{ value: -Number(node.argument.value), node }];
      const path = code === slide.main ? slide.usage?.pathOf(node) : undefined;
      if (path === undefined || !slide.yaml) return [];
      const resolved = resolveAccess(slide.yaml.data, path);
      if (resolved.depth !== path.length) return [];
      return resolved.values.map((each) => ({ ...each, node }));
    };
    const issue = (at: Value, rule: string, message: string, hint: string) => {
      const key = at.path ? formatPath(at.path) : undefined;
      const id = key === undefined ? `${code.file}:${at.node.start}:${rule}` : `${key}:${rule}`;
      if (seen.has(id)) return;
      seen.add(id);
      const position = at.path ? slide.yaml?.positionOf(at.path) : undefined;
      issues.push({
        severity: "error",
        rule,
        slide: slide.ref.id,
        file: at.path ? slide.yamlFile : code.file,
        ...(at.path
          ? position
            ? { line: position.line, column: position.col }
            : {}
          : code.at(at.node)),
        ...(key === undefined ? {} : { key }),
        message,
        hint,
      });
    };
    const check = (component: string, name: string, at: Value) => {
      if (component === "Hotspot" && (name === "x" || name === "y")) {
        const max = name === "x" ? 1920 : 1080;
        if (
          typeof at.value !== "number" ||
          !Number.isFinite(at.value) ||
          at.value < 0 ||
          at.value > max
        ) {
          issue(
            at,
            "hotspot-coordinate",
            `Hotspot.${name} must be a finite number from 0 to ${max}.`,
            "Use canvas coordinates in pixels (1920×1080).",
          );
        }
      }
      const image =
        (component === "Compare" && (name === "before" || name === "after")) ||
        (component === "Hotspot" && name === "image") ||
        (component === "ZoomPan" && name === "file");
      if (!image) return;
      const value = at.value;
      if (typeof value !== "string" || (!SUPPORTED.test(value) && !DATA_IMAGE.test(value))) {
        issue(
          at,
          "visual-image",
          `${component}.${name} must be a PNG, JPG, WebP or SVG image.`,
          "Store a supported image path in text.yaml, relative to the slide folder.",
        );
        return;
      }
      // YAML images already use missing-file's established diagnostics and ordering.
      if (NOT_LOCAL.test(value) || (at.path !== undefined && IMAGE_PATH.test(value))) return;
      if (!existsSync(resolve(root, slide.ref.dir, value))) {
        issue(
          at,
          "missing-file",
          `Image not found: \`${value}\`.`,
          "Check the path, which starts at the slide folder, or add the image.",
        );
      }
    };
    walk(code.ast, (node) => {
      if (node.type !== "JSXOpeningElement") return;
      const component = jsxName(node.name);
      if (!["Hotspot", "Compare", "ZoomPan"].includes(component)) return;
      for (const attribute of node.attributes as AstNode[]) {
        if (attribute.type === "JSXSpreadAttribute" && isNode(attribute.argument)) {
          for (const at of values(attribute.argument)) {
            if (!at.value || typeof at.value !== "object" || Array.isArray(at.value)) continue;
            for (const [name, value] of Object.entries(at.value)) {
              check(component, name, {
                ...at,
                value,
                ...(at.path ? { path: [...at.path, name] } : {}),
              });
            }
          }
        } else if (isNode(attribute.value)) {
          for (const at of values(attribute.value)) check(component, jsxName(attribute.name), at);
        }
      }
    });
  }
  return issues;
}
