// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseAst } from "vite";
import { describe, expect, it } from "vitest";
import { loadPresentation } from "../src/build/project.ts";
import { groupSections } from "../src/runtime/sections.ts";
import { TRANSITIONS } from "../src/schema/presentation.ts";

/** The showcase deck: the five-slide demo of phase 1 (odd/tasks/showcase-demo.md). */
const root = fileURLToPath(new URL("../../../examples/showcase", import.meta.url));

/** Attributes whose value people read: a literal there is deck text outside `text.yaml`. */
const READABLE_ATTRIBUTES = new Set(["alt", "title", "aria-label", "placeholder", "label"]);

interface Node {
  readonly type: string;
  readonly [key: string]: unknown;
}

/**
 * Every piece of literal text that a slide would paint or read aloud: JSX text, string literals
 * placed as children, and literal values of readable attributes (spec §16, point 5).
 */
function literalTexts(code: string): string[] {
  const found: string[] = [];
  const visit = (value: unknown, parent?: Node): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item, parent);
      return;
    }
    if (!value || typeof value !== "object" || typeof (value as Node).type !== "string") return;
    const node = value as Node;
    if (node.type === "JSXText" && String(node.value).trim() !== "") {
      found.push(String(node.value).trim());
    }
    if (
      node.type === "JSXExpressionContainer" &&
      parent?.type === "JSXElement" &&
      (node.expression as Node).type === "Literal" &&
      typeof (node.expression as Node).value === "string"
    ) {
      found.push(String((node.expression as Node).value));
    }
    if (node.type === "JSXAttribute") {
      const name = (node.name as Node).name as string;
      const attribute = node.value as Node | null;
      const literal =
        attribute?.type === "Literal"
          ? attribute.value
          : attribute?.type === "JSXExpressionContainer" &&
              (attribute.expression as Node).type === "Literal"
            ? (attribute.expression as Node).value
            : undefined;
      if (READABLE_ATTRIBUTES.has(name) && typeof literal === "string" && literal.trim() !== "") {
        found.push(literal);
      }
    }
    for (const [key, child] of Object.entries(node)) {
      if (key !== "type") visit(child, node);
    }
  };
  visit(parseAst(code, { lang: "tsx" }));
  return found;
}

const presentation = loadPresentation(root);
const ids = presentation.slides.map((slide) => slide.id);

describe("the showcase deck (presentation.json)", () => {
  it("has the five slides of the demo, in order, in their folders", () => {
    expect(presentation.slides.map(({ id, dir }) => [id, dir])).toEqual([
      ["intro", "slides/01-intro"],
      ["problem", "slides/02-problem"],
      ["data", "slides/03-data"],
      ["demo", "slides/04-demo"],
      ["closing", "slides/05-closing"],
    ]);
    expect(presentation.lang).toBe("en");
  });

  it("groups every slide into at least two sections", () => {
    const sections = groupSections(presentation.slides);
    expect(sections.length).toBeGreaterThanOrEqual(2);
    expect(sections.flatMap((section) => section.slides)).toEqual([0, 1, 2, 3, 4]);
  });

  it("uses each of the four transitions once, with zoom into the closing", () => {
    const arrivals = presentation.slides
      .slice(1)
      .map((slide) => slide.transition ?? presentation.transition);
    expect([...arrivals].sort()).toEqual([...TRANSITIONS].sort());
    expect(arrivals.at(-1)).toBe("zoom");
  });

  it("shows the progress bar", () => {
    expect(presentation.progress).toBe(true);
  });
});

describe("deck text lives in text.yaml (spec §16, point 5)", () => {
  it("finds literal text, readable attributes and string children", () => {
    const code = `export default () => (
      <section class="p-8" data-x="technical">
        <h1>Hello</h1>
        <img src={text.photo} alt="A photo" />
        <p aria-label={"Label"}>{"Child"}{text.body}</p>
        <path d="M0 0 L10 10" stroke-width="4" />
      </section>
    );`;
    expect(literalTexts(code)).toEqual(["Hello", "A photo", "Label", "Child"]);
  });

  for (const id of ids) {
    it(`slides/${id}: slide.tsx has no literal text`, () => {
      const dir = presentation.slides.find((slide) => slide.id === id)?.dir ?? "";
      const code = readFileSync(join(root, dir, "slide.tsx"), "utf8");
      expect(literalTexts(code)).toEqual([]);
    });
  }
});
