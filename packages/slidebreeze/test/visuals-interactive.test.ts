import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeck } from "../src/runtime/deck.ts";
import { jsx } from "../src/runtime/jsx-runtime.ts";
import { defineSlide } from "../src/runtime/slide.ts";
import { VisualError } from "../src/runtime/visuals/geometry.ts";
import {
  disposeInteractive,
  Interactive,
  interactiveState,
  resetInteractive,
  updateInteractive,
} from "../src/runtime/visuals/interactive.ts";

afterEach(() => document.body.replaceChildren());

function setup(id = "rank", fail?: "compute" | "view" | "format") {
  const compute = vi.fn((v: Readonly<{ rank: number }>) => {
    expect(Object.isFrozen(v)).toBe(true);
    if (fail === "compute" && v.rank === 4) throw new Error("Cannot compute four");
    return v.rank * 128;
  });
  const root = Interactive({
    id,
    label: "Adapter parameters",
    resetLabel: "Reset parameters",
    parameters: [
      {
        name: "rank",
        label: "Rank",
        min: 1,
        max: 8,
        value: 2,
        format: (value: number) => {
          if (fail === "format" && value === 4) throw new Error("Cannot format four");
          return String(value);
        },
      },
    ],
    compute,
    view: (count, v) => {
      if (fail === "view" && v.rank === 4) throw new Error("Cannot draw four");
      return jsx("p", { "data-count": "", children: count });
    },
  });
  document.body.append(root);
  return { root, compute, input: root.querySelector("input") as HTMLInputElement };
}

describe("Interactive", () => {
  it("uses labelled native controls, meaningful output and a deterministic initial state", () => {
    const { root, input, compute } = setup();
    expect(root.tagName).toBe("FIELDSET");
    expect(root.querySelector("legend")?.textContent).toBe("Adapter parameters");
    expect(input.type).toBe("range");
    expect(input.min).toBe("1");
    expect(input.max).toBe("8");
    expect(input.value).toBe("2");
    expect(root.querySelector("label")?.htmlFor).toBe(input.id);
    expect(root.querySelector("output")?.getAttribute("for")).toBe(input.id);
    expect(root.querySelector("[data-count]")?.textContent).toBe("256");
    expect(interactiveState(root)).toEqual({ rank: 2 });
    expect(compute).toHaveBeenCalledTimes(1);
  });

  it("updates the explanation and its serializable snapshot on actual input", () => {
    const { root, input } = setup();
    input.value = "3";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(root.querySelector("[data-count]")?.textContent).toBe("384");
    expect(input.getAttribute("value")).toBe("3");
    expect(input.getAttribute("aria-valuetext")).toBe("3");
    expect(root.querySelector("output")?.textContent).toBe("3");
    expect(root.getAttribute("data-interactive-values")).toBe('{"rank":3}');
    expect(root.value).toEqual({ rank: 3 });
    expect(root.getAttribute("data-interactive-revision")).toBe("1");
  });

  it.each([{ rank: 0 }, { rank: 9 }, { rank: Number.NaN }, { unknown: 4 }])(
    "rejects invalid proposals before compute, keeping input, output and revision unchanged: %j",
    (change) => {
      const { root, input, compute } = setup();
      const before = root.outerHTML;
      expect(() => updateInteractive(root, change)).toThrow(VisualError);
      expect(root.outerHTML).toBe(before);
      expect(input.value).toBe("2");
      expect(compute).toHaveBeenCalledTimes(1);
      expect(interactiveState(root)).toEqual({ rank: 2 });
    },
  );

  it.each(["compute", "view", "format"] as const)(
    "rolls back a throwing %s callback",
    (failure) => {
      const { root, input } = setup("rank", failure);
      const before = root.outerHTML;
      expect(() => updateInteractive(root, { rank: 4 })).toThrow();
      expect(root.outerHTML).toBe(before);
      expect(input.value).toBe("2");
      expect(root.value).toEqual({ rank: 2 });
    },
  );

  it("restores native input after a failed computation and reports the error in context", () => {
    const { root, input } = setup("rank", "compute");
    input.value = "4";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(input.value).toBe("2");
    expect(root.querySelector("[data-count]")?.textContent).toBe("256");
    expect(root.querySelector("[data-interactive-error]")?.textContent).toBe("Cannot compute four");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    input.value = "3";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(root.querySelector("[data-interactive-error]")?.textContent).toBe("");
  });

  it("keeps a native range step out of the deck's reveal-step attributes", () => {
    const root = Interactive({
      id: "native-step",
      label: "Native step",
      parameters: [{ name: "amount", label: "Amount", min: 2, max: 8, value: 2, step: 2 }],
      compute: ({ amount }) => amount,
      view: (value) => jsx("p", { children: value }),
    });
    const input = root.querySelector("input");
    expect(input?.getAttribute("data-step")).toBeNull();
    expect(input?.step).toBe("2");
  });

  it("rejects reentrant updates so a later callback failure cannot commit nested state", () => {
    let root: HTMLElement;
    root = Interactive({
      id: "reentrant",
      label: "Parameters",
      parameters: [{ name: "rank", label: "Rank", min: 1, max: 8, value: 2 }],
      compute: ({ rank }) => {
        if (rank === 4) {
          updateInteractive(root, { rank: 3 });
          throw new Error("Cannot finish outer computation");
        }
        return rank * 128;
      },
      view: (count) => jsx("p", { children: count }),
    });
    document.body.append(root);
    const before = root.outerHTML;
    expect(() => updateInteractive(root, { rank: 4 })).toThrow();
    expect(interactiveState(root)).toEqual({ rank: 2 });
    expect(root.outerHTML).toBe(before);
  });

  it("does not recompute or increment a revision for no-op updates", () => {
    const { root, compute } = setup();
    updateInteractive(root, {});
    updateInteractive(root, { rank: 2 });
    expect(compute).toHaveBeenCalledTimes(1);
    expect(root.getAttribute("data-interactive-revision")).toBe("0");
  });

  it("resets through the native button and exposes the same programmatic operation", () => {
    const { root } = setup();
    updateInteractive(root, { rank: 5 });
    (root.querySelector("button") as HTMLButtonElement).click();
    expect(root.value.rank).toBe(2);
    updateInteractive(root, { rank: 6 });
    resetInteractive(root);
    expect(root.querySelector("[data-count]")?.textContent).toBe("256");
  });

  it("isolates instances and does not steal native keyboard events", () => {
    const a = setup("a");
    const b = setup("b");
    expect(a.input.id).not.toBe(b.input.id);
    updateInteractive(a.root, { rank: 3 });
    expect(b.root.value).toEqual({ rank: 2 });
    const event = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      cancelable: true,
    });
    expect(a.input.dispatchEvent(event)).toBe(true);
    expect(event.defaultPrevented).toBe(false);
  });

  it.each([
    "data-slidebreeze-thumbnail",
    "data-slidebreeze-page",
    "data-slidebreeze-continuity-copy",
  ])("clones keep current snapshots but never recompute under %s", (marker) => {
    const { root, compute } = setup();
    updateInteractive(root, { rank: 3 });
    const copy = root.cloneNode(true) as HTMLElement;
    const owner = document.createElement("div");
    owner.setAttribute(marker, "");
    owner.append(copy);
    document.body.append(owner);
    expect(interactiveState(copy)).toEqual({ rank: 3 });
    expect(copy.querySelector("input")?.getAttribute("value")).toBe("3");
    expect(copy.querySelector("[data-count]")?.textContent).toBe("384");
    copy.querySelector("input")?.dispatchEvent(new Event("input", { bubbles: true }));
    expect(compute).toHaveBeenCalledTimes(2);
    expect(() => updateInteractive(copy, { rank: 4 })).toThrow(VisualError);
  });

  it("reparenting retains state while explicit disposal makes a static snapshot", () => {
    const { root, input, compute } = setup();
    root.remove();
    document.body.append(root);
    updateInteractive(root, { rank: 3 });
    disposeInteractive(root);
    input.value = "4";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(compute).toHaveBeenCalledTimes(2);
    expect(root.querySelector("[data-count]")?.textContent).toBe("384");
    expect(() => updateInteractive(root, { rank: 4 })).toThrow(VisualError);
  });

  it("accepts YAML labels with omitted optional fields and preserves missing-word errors", () => {
    const make = (data: unknown) => {
      const canvas = document.createElement("div");
      document.body.append(canvas);
      createDeck(
        canvas,
        [
          {
            id: "s",
            dir: "slides/s",
            module: {
              default: defineSlide(({ text }) =>
                jsx("section", {
                  children: jsx(Interactive, {
                    id: "yaml",
                    label: text.group,
                    parameters: text.params,
                    compute: (values: Readonly<Record<string, number>>) => values.rank,
                    view: (value: unknown) => String(value),
                  }),
                }),
              ),
            },
            text: { file: "slides/s/text.yaml", data },
          },
        ],
        { lang: "en" },
      );
      return canvas;
    };
    const valid = make({
      group: "Parameters",
      params: [{ name: "rank", label: "**Rank**", min: 1, max: 8, value: 2 }],
    });
    expect(valid.querySelector("label")?.innerHTML).toBe("<strong>Rank</strong>");
    expect(valid.querySelector("[data-slidebreeze-error]")).toBeNull();
    document.body.replaceChildren();
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const bad = make({
        group: "Parameters",
        params: [{ name: "rank", min: 1, max: 8, value: 2 }],
      });
      expect(bad.querySelector("[data-interactive]")).toBeNull();
      expect(bad.querySelector("[data-slidebreeze-error]")?.textContent).toBe(
        "Missing text `params.0.label` in slides/s/text.yaml. Add it to the YAML or remove it from slide.tsx.",
      );
    } finally {
      spy.mockRestore();
    }
  });

  it("keeps native button activation without leaking Space to deck navigation", () => {
    const { root } = setup();
    const parentKey = vi.fn();
    document.body.addEventListener("keydown", parentKey);
    try {
      const button = root.querySelector("button") as HTMLButtonElement;
      const event = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
      button.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
      expect(parentKey).not.toHaveBeenCalled();
      button.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      expect(parentKey).toHaveBeenCalledTimes(1);
    } finally {
      document.body.removeEventListener("keydown", parentKey);
    }
  });

  it("rejects invalid metadata and missing labels before compute or DOM insertion", () => {
    const compute = vi.fn(() => 1);
    const base = { id: "bad", label: "Parameters", compute, view: () => "one" };
    for (const parameters of [
      [null] as never,
      [{ name: "rank", label: "", min: 1, max: 2, value: 1 }],
      [{ name: "rank", label: "Rank", min: 1, max: 2, value: 3 }],
      [{ name: "rank", label: "Rank", min: 1, max: 2, value: 1.5, step: 1 }],
      [{ name: "__proto__", label: "Bad", min: 1, max: 2, value: 1 }],
    ]) {
      expect(() => Interactive({ ...base, parameters })).toThrow(VisualError);
    }
    expect(compute).not.toHaveBeenCalled();
    expect(document.body.children).toHaveLength(0);
  });
});
