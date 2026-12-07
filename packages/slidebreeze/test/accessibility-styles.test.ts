// @vitest-environment node
import { describe, expect, it } from "vitest";
import { stylesCss } from "../src/build/styles.ts";

const css = (): string =>
  stylesCss("/deck", { slides: [{ id: "intro", dir: "slides/01-intro" }], theme: undefined });

describe("the default focus ring (a11y-performance S2)", () => {
  it("rings the focused control of a slide with the theme's text color, only from the keyboard", () => {
    expect(css()).toContain(
      "[data-slidebreeze-canvas] :focus-visible { outline: 6px solid var(--color-text, currentColor); outline-offset: 6px; }",
    );
  });

  it("lives in the base layer, so a slide's own classes or style.css replace it", () => {
    const base = css().match(/@layer base \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(base).toContain(":focus-visible");
    expect(base).toContain("h1 { font-size: 96px;");
  });
});
