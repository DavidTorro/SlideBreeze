import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  computeScale,
  createStage,
  type Stage,
} from "../src/runtime/canvas.ts";

describe("computeScale", () => {
  it("uses a fixed 1920×1080 canvas", () => {
    expect([CANVAS_WIDTH, CANVAS_HEIGHT]).toEqual([1920, 1080]);
  });

  it.each([
    [1920, 1080, 1],
    [1440, 900, 0.75],
    [1024, 768, 0.533],
    [3840, 2160, 2],
    [2560, 1080, 1],
    [390, 844, 0.203],
  ])("%i×%i → %f", (width, height, expected) => {
    expect(computeScale(width, height)).toBeCloseTo(expected, 3);
  });
});

type HappyWindow = Window & {
  happyDOM: { setViewport(viewport: { width: number; height: number }): void };
};

/** Resizes the test window; happy-dom dispatches `resize` like a browser does. */
const resizeWindow = (width: number, height: number): void =>
  (window as unknown as HappyWindow).happyDOM.setViewport({ width, height });

describe("createStage", () => {
  let container: HTMLElement;
  let stage: Stage;

  beforeEach(() => {
    resizeWindow(1920, 1080);
    container = document.createElement("div");
    document.body.replaceChildren(container);
    stage = createStage(container, { letterbox: "#0B0B12" });
  });

  afterEach(() => {
    stage.destroy();
  });

  it("puts a 1920×1080 canvas inside the container", () => {
    expect(stage.canvas.parentElement).toBe(container);
    expect(stage.canvas.hasAttribute("data-slidebreeze-canvas")).toBe(true);
    expect(stage.canvas.style.width).toBe("1920px");
    expect(stage.canvas.style.height).toBe("1080px");
    expect(stage.canvas.style.transformOrigin).toBe("0 0");
    expect(stage.canvas.style.overflow).toBe("hidden");
  });

  it("fills the window with the letterbox color", () => {
    expect(container.style.position).toBe("fixed");
    expect(container.style.inset).toBe("0");
    expect(container.style.background).toBe("#0B0B12");
    expect(document.body.style.margin).toBe("0px");
    expect(document.body.style.overflow).toBe("hidden");
    expect(document.documentElement.style.background).toBe("#0B0B12");
  });

  it("makes 1 rem 32 px, so Tailwind sizes double on the 1920 px canvas", () => {
    expect(document.documentElement.style.fontSize).toBe("32px");
  });

  it("paints the canvas with the theme variables of the stylesheet", () => {
    // The variables themselves come from Tailwind's theme (spec §12), not from the stage.
    expect(stage.canvas.style.getPropertyValue("--color-bg")).toBe("");
    expect(stage.canvas.style.background).toBe("var(--color-bg)");
    expect(stage.canvas.style.color).toBe("var(--color-text)");
    expect(stage.canvas.style.fontFamily).toBe("var(--font-body)");
  });

  it("scales the canvas 1:1 when the window is 1920×1080", () => {
    expect(stage.scale).toBe(1);
    expect(stage.canvas.style.transform).toBe("translate(0px, 0px) scale(1)");
  });

  it("scales and centers the canvas again when the window is resized", () => {
    resizeWindow(1440, 900);
    expect(stage.scale).toBe(0.75);
    // 1080 × 0.75 = 810 px tall, so (900 − 810) / 2 = 45 px of band above and below.
    expect(stage.canvas.style.transform).toBe("translate(0px, 45px) scale(0.75)");

    resizeWindow(2560, 1080);
    expect(stage.scale).toBe(1);
    expect(stage.canvas.style.transform).toBe("translate(320px, 0px) scale(1)");
  });

  it("rounds the offset to whole pixels so the text stays sharp", () => {
    resizeWindow(390, 844);
    // 1080 × 0.203125 = 219.375 px tall → (844 − 219.375) / 2 = 312.3125 → 312 px.
    expect(stage.canvas.style.transform).toBe("translate(0px, 312px) scale(0.203125)");
  });

  it("stops following the window after destroy()", () => {
    stage.destroy();
    resizeWindow(1440, 900);
    expect(stage.scale).toBe(1);
  });
});
