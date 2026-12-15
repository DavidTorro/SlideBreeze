import { expect, it } from "vitest";
import { Hotspot } from "../src/runtime/visuals/hotspot.ts";

it("uses inspect coordinates, reveals on hover, focus and tap, and clamps to the canvas", () => {
  const root = Hotspot({
    x: 1920,
    y: 1080,
    label: "Node",
    body: "Details",
    image: "data:image/png;base64,AA==",
    step: 1,
  });
  document.body.append(root);
  const button = root.querySelector("button") as HTMLButtonElement;
  const tip = root.querySelector<HTMLElement>("[role=tooltip]") as HTMLElement;
  expect(root.getAttribute("data-step")).toBe("1");
  expect(root.style.left).toBe("1920px");
  expect(tip.hidden).toBe(true);
  button.dispatchEvent(new Event("pointerenter"));
  expect(tip.hidden).toBe(false);
  expect(Number.parseFloat(tip.style.left)).toBeLessThan(0);
  button.dispatchEvent(new Event("pointerleave"));
  expect(tip.hidden).toBe(true);
  button.dispatchEvent(new Event("focus"));
  expect(tip.hidden).toBe(false);
  button.dispatchEvent(new Event("blur"));
  button.dispatchEvent(new Event("focus")); // Native tap focuses before dispatching click.
  button.click();
  expect(tip.hidden).toBe(false);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const key = new KeyboardEvent("keydown", { key: "Escape", bubbles: true });
  button.dispatchEvent(key);
  expect(tip.hidden).toBe(true);
  expect(tip.querySelector("img")?.getAttribute("src")).toContain("data:image/png");
  root.remove();
});
it("accepts canvas boundaries and rejects out-of-canvas coordinates", () => {
  for (const [x, y] of [
    [0, 0],
    [1920, 1080],
  ])
    expect(() => Hotspot({ x: x as number, y: y as number, label: "Point" })).not.toThrow();
  for (const [x, y] of [
    [-1, 0],
    [1921, 0],
    [0, 1081],
    [NaN, 0],
  ])
    expect(() => Hotspot({ x: x as number, y: y as number, label: "Point" })).toThrow();
});
