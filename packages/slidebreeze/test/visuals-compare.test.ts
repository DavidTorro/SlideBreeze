import { expect, it } from "vitest";
import { Compare } from "../src/runtime/visuals/compare.ts";

it("uses embedded sources, native mouse/touch range input and keyboard without deck shortcuts", () => {
  const root = Compare({
    before: "data:image/png;base64,AA==",
    after: "data:image/svg+xml;base64,AA==",
    beforeLabel: "Before",
    afterLabel: "After",
  });
  const input = root.querySelector("input") as HTMLInputElement;
  expect(root.querySelectorAll("img")).toHaveLength(2);
  expect(input.type).toBe("range");
  expect(input.value).toBe("0.5");
  expect(input.step).toBe("0.01");
  input.value = "0.8";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  expect(root.querySelector<HTMLElement>("[data-compare-after]")?.style.clipPath).toBe(
    "inset(0 0 0 80%)",
  );
  expect(root.querySelector<HTMLElement>("[data-compare-divider]")?.style.left).toBe("80%");
  expect(root.textContent).toContain("BeforeAfter");
  const key = new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true });
  input.dispatchEvent(key);
  expect(key.cancelBubble).toBe(true);
  expect(key.defaultPrevented).toBe(false);
});
it("supports vertical comparison and rejects invalid input", () => {
  const root = Compare({ before: "a.png", after: "b.webp", direction: "vertical", initial: 0 });
  expect(root.querySelector<HTMLElement>("[data-compare-after]")?.style.clipPath).toBe(
    "inset(0% 0 0 0)",
  );
  for (const initial of [-1, 1.1, NaN])
    expect(() => Compare({ before: "a", after: "b", initial })).toThrow();
  expect(() => Compare({ before: "", after: "b" })).toThrow();
});
