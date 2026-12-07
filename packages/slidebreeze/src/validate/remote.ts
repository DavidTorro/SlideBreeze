import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss from "postcss";
import { SLIDE_STYLE_FILE } from "../build/slide-css.ts";
import { GLOBAL_STYLE_FILE } from "../build/styles.ts";
import type { ReportIssue } from "../cli/report.ts";
import { formatPath } from "../schema/errors.ts";
import { type AstNode, type CodeFile, isNode, jsxName, literalAttribute, walk } from "./code.ts";
import type { LoadedSlide } from "./slide.ts";
import { resolveAccess } from "./text-keys.ts";

/**
 * The final HTML makes no network requests (spec §13, §19). A link to another site is allowed and
 * only warned about; a resource the browser would load by itself is downloaded and embedded by the
 * build, and warned about; a remote CSS `@import` cannot be embedded and is an error.
 */

const REMOTE = /^(?:https?:)?\/\//i;
const CSS_URL = /url\(\s*(['"]?)((?:https?:)?\/\/[^'")\s]+)\1\s*\)/gi;
/** Attributes whose address the browser loads by itself. */
const RESOURCE_ATTRIBUTES = new Set(["src", "srcset", "poster", "href", "xlink:href", "data"]);

const LINK_HINT =
  "Links are allowed: nothing is loaded until someone clicks. Without internet the link will not open (spec §13).";
const RESOURCE_HINT =
  "The build downloads and embeds it, so building needs a connection; a copy in the slide folder is safer (spec §13).";

const link = (url: string) => ({
  severity: "warning" as const,
  rule: "external-link",
  message: `Link to an external site: ${url}`,
  hint: LINK_HINT,
});
const resource = (url: string) => ({
  severity: "warning" as const,
  rule: "remote-resource",
  message: `${url} is loaded from the internet.`,
  hint: RESOURCE_HINT,
});

/** `<a href>` opens a page; every other address attribute loads a resource. */
function classify(element: string, attribute: string, url: string) {
  return element === "a" && attribute === "href" ? link(url) : resource(url);
}

function checkCode(code: CodeFile, slide: LoadedSlide, issues: ReportIssue[]): void {
  const { ref, yaml, usage, yamlFile } = slide;
  const reported = new Set<string>();
  walk(code.ast, (node) => {
    if (node.type !== "JSXOpeningElement") return undefined;
    const element = jsxName(node.name);
    for (const attribute of node.attributes as AstNode[]) {
      if (attribute.type !== "JSXAttribute") continue;
      const name = jsxName(attribute.name);
      if (!RESOURCE_ATTRIBUTES.has(name)) continue;
      const literal = literalAttribute(attribute.value);
      if (literal !== undefined) {
        if (REMOTE.test(literal.trim())) {
          const found = classify(element, name, literal.trim());
          issues.push({ ...found, file: code.file, ...code.at(attribute), slide: ref.id });
        }
        continue;
      }
      // An address that comes from text.yaml is reported at its key.
      const expression = isNode(attribute.value) ? attribute.value.expression : undefined;
      const path = isNode(expression) && usage ? usage.pathOf(expression) : undefined;
      if (path === undefined || yaml === undefined || code !== slide.main) continue;
      for (const { path: at, value } of resolveAccess(yaml.data, path).values) {
        if (typeof value !== "string" || !REMOTE.test(value.trim())) continue;
        const key = formatPath(at);
        if (reported.has(key)) continue;
        reported.add(key);
        const position = yaml.positionOf(at);
        issues.push({
          ...classify(element, name, value.trim()),
          file: yamlFile,
          ...(position ? { line: position.line, column: position.col } : {}),
          key,
          slide: ref.id,
        });
      }
    }
    return undefined;
  });

  // `url(https://…)` in classes (`bg-[url(…)]`) and styles.
  walk(code.ast, (node) => {
    const text =
      node.type === "Literal" && typeof node.value === "string"
        ? node.value
        : node.type === "TemplateElement"
          ? ((node.value as { cooked?: string | null }).cooked ?? "")
          : undefined;
    if (text === undefined) return undefined;
    for (const match of text.matchAll(CSS_URL)) {
      issues.push({
        ...resource(match[2] ?? ""),
        file: code.file,
        ...code.at(node),
        slide: ref.id,
      });
    }
    return undefined;
  });
}

function checkCss(
  file: string,
  css: string,
  slide: string | undefined,
  issues: ReportIssue[],
): void {
  let root: postcss.Root;
  try {
    root = postcss.parse(css);
  } catch {
    return; // Reported as css-syntax.
  }
  const place = (node: postcss.Node) => ({
    line: node.source?.start?.line ?? 1,
    column: node.source?.start?.column ?? 1,
    ...(slide === undefined ? {} : { slide }),
  });
  root.walkAtRules("import", (rule) => {
    const url = /^(?:url\(\s*)?['"]?([^'")\s]+)/.exec(rule.params.trim())?.[1] ?? "";
    if (!REMOTE.test(url)) return;
    issues.push({
      severity: "error",
      rule: "remote-import",
      file,
      ...place(rule),
      message: `@import of a remote stylesheet (${url}) is not allowed: the final HTML makes no network requests.`,
      hint: "Put the font in theme.fonts of presentation.json, or copy the file into the project (spec §12.1, §13).",
    });
  });
  root.walkDecls((declaration) => {
    for (const match of declaration.value.matchAll(CSS_URL)) {
      issues.push({ ...resource(match[2] ?? ""), file, ...place(declaration) });
    }
  });
}

/** Links and remote resources in every slide, and in `styles/global.css`. */
export function checkRemote(root: string, slides: readonly LoadedSlide[]): ReportIssue[] {
  const issues: ReportIssue[] = [];
  for (const slide of slides) {
    for (const code of slide.code) checkCode(code, slide, issues);
    const file = `${slide.ref.dir}/${SLIDE_STYLE_FILE}`;
    if (existsSync(resolve(root, file))) {
      checkCss(file, readFileSync(resolve(root, file), "utf8"), slide.ref.id, issues);
    }
  }
  const global = resolve(root, GLOBAL_STYLE_FILE);
  if (existsSync(global))
    checkCss(GLOBAL_STYLE_FILE, readFileSync(global, "utf8"), undefined, issues);
  return issues;
}
