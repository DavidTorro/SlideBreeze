import { execFileSync } from "node:child_process";
import { URL as NodeURL } from "node:url";
import { describe, expect, it } from "vitest";
import { render } from "../src/runtime/render.ts";
import { CodePanel } from "../src/runtime/visuals/code-panel.ts";

const panel = (activeLines: readonly number[]) =>
  render(
    CodePanel({
      label: "<label>&",
      lines: ["<script>alert('x')</script>", "  a && b", ""],
      activeLines,
    }),
  ).firstElementChild as HTMLElement;

describe("CodePanel", () => {
  it("renders literal caption and code, semantic ordered lines and namespaced evidence", () => {
    const node = panel([1, 3]);
    expect(node.tagName).toBe("FIGURE");
    expect(node.dataset.visual).toBe("code-panel");
    expect(node.querySelector("figcaption")?.textContent).toBe("<label>&");
    expect(node.querySelectorAll("ol > li > code")).toHaveLength(3);
    expect([...node.querySelectorAll("code")].map((line) => line.textContent)).toEqual([
      "<script>alert('x')</script>",
      "  a && b",
      "",
    ]);
    expect(node.querySelector("script,label")).toBeNull();
    expect(node.innerHTML).toContain("&lt;script&gt;");
    expect(
      [...node.querySelectorAll("[data-code-active]")].map((line) =>
        line.getAttribute("data-slidebreeze-code-line"),
      ),
    ).toEqual(["1", "3"]);
    expect(node.querySelectorAll(".sb-code-panel__active")).toHaveLength(2);
    expect(node.querySelector("[tabindex]")).toBeNull();
    expect(node.querySelector("[style*='px']")).toBeNull();
  });

  it("takes a fresh selection without accumulating or changing caller data", () => {
    const lines = Object.freeze(["first", "second"]);
    const activeLines = Object.freeze([2, 1]);
    const first = render(CodePanel({ label: "Code", lines, activeLines, class: "deck-code" }))
      .firstElementChild as HTMLElement;
    const second = panel([2]);
    const empty = panel([]);
    expect(first.classList.contains("deck-code")).toBe(true);
    expect(first.querySelectorAll("[data-code-active]")).toHaveLength(2);
    expect(second.querySelectorAll("[data-code-active]")).toHaveLength(1);
    expect(
      second.querySelector("[data-code-active]")?.getAttribute("data-slidebreeze-code-line"),
    ).toBe("2");
    expect(empty.querySelectorAll("[data-code-active]")).toHaveLength(0);
    expect(lines).toEqual(["first", "second"]);
    expect(activeLines).toEqual([2, 1]);
  });

  it.each([[0], [-1], [4], [1.5], [Number.NaN], [Number.POSITIVE_INFINITY], [1, 1], [3, 3]])(
    "rejects invalid selection %j without changing caller data or output",
    (...selection) => {
      const activeLines = Object.freeze(selection.flat());
      const lines = Object.freeze(["a", "b", "c"]);
      const before = document.body.innerHTML;
      expect(() => CodePanel({ label: "Code", lines, activeLines })).toThrow(
        new RangeError(
          "CodePanel activeLines must be distinct integers from 1 through lines.length.",
        ),
      );
      expect(document.body.innerHTML).toBe(before);
      expect(lines).toEqual(["a", "b", "c"]);
      expect(activeLines).toEqual(selection.flat());
    },
  );

  it("rejects missing labels and nonliteral lines before rendering", () => {
    expect(() => CodePanel({ label: " ", lines: [], activeLines: [] })).toThrow(TypeError);
    expect(() => CodePanel({ label: "Code", lines: [null as never], activeLines: [] })).toThrow(
      TypeError,
    );
    expect(() => CodePanel({ label: "Code", lines: [], activeLines: null as never })).toThrow(
      TypeError,
    );
    expect(
      render(CodePanel({ label: "Empty", lines: [], activeLines: [] })).querySelectorAll("li"),
    ).toHaveLength(0);
    expect(panel([]).querySelectorAll("li")).toHaveLength(3);
  });

  it("imports without a DOM", () => {
    const url = new NodeURL("../src/runtime/visuals/code-panel.ts", import.meta.url).href;
    expect(
      execFileSync(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          `const m = await import(${JSON.stringify(url)}); console.log(typeof m.CodePanel);`,
        ],
        { encoding: "utf8" },
      ).trim(),
    ).toBe("function");
  });
});
