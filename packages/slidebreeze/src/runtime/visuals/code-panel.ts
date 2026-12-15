/** Literal authored code, not an interpreter or debugger. No DOM work during import. */
import { jsx, type VNode } from "../jsx-runtime.ts";

export interface CodePanelProps {
  readonly label: string;
  readonly lines: readonly string[];
  /** Distinct, one-based authored line numbers; an empty selection highlights nothing. */
  readonly activeLines: readonly number[];
  readonly class?: string;
  readonly animate?: "code-reveal";
  readonly "animate-delay"?: number;
  readonly "animate-duration"?: number;
}

/** A fresh semantic figure on every call; all strings render as escaped text. */
export function CodePanel(input: CodePanelProps): VNode {
  const { label, lines, activeLines, class: className } = input;
  if (typeof label !== "string" || label.trim() === "") {
    throw new TypeError("CodePanel needs a nonempty literal label.");
  }
  if (!Array.isArray(lines) || [...lines].some((line) => typeof line !== "string")) {
    throw new TypeError("CodePanel lines must be literal strings.");
  }
  if (!Array.isArray(activeLines)) {
    throw new TypeError("CodePanel activeLines must be an array of line numbers.");
  }
  const active = new Set<number>();
  for (const line of activeLines) {
    if (!Number.isInteger(line) || line < 1 || line > lines.length || active.has(line)) {
      throw new RangeError(
        "CodePanel activeLines must be distinct integers from 1 through lines.length.",
      );
    }
    active.add(line);
  }
  return jsx("figure", {
    class: ["sb-code-panel", className].filter(Boolean).join(" "),
    "data-visual": "code-panel",
    animate: input.animate,
    "animate-delay": input["animate-delay"],
    "animate-duration": input["animate-duration"],
    children: [
      jsx("figcaption", { class: "sb-code-panel__caption", children: label }),
      jsx("ol", {
        class: "sb-code-panel__lines",
        children: lines.map((line, index) => {
          const selected = active.has(index + 1);
          return jsx("li", {
            class: selected ? "sb-code-panel__line sb-code-panel__active" : "sb-code-panel__line",
            "data-slidebreeze-code-line": index + 1,
            ...(selected ? { "data-code-active": "" } : {}),
            children: jsx("code", { style: { "white-space": "pre-wrap" }, children: line }),
          });
        }),
      }),
    ],
  });
}
