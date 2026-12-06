// @vitest-environment node
import { describe, expect, it } from "vitest";
import { scopeSlideCss } from "../src/build/slide-css.ts";

const file = "slides/01-intro/style.css";
const scope = (css: string): string => scopeSlideCss(css, { id: "intro", file });
const SLIDE = '[data-slide="intro"]';

describe("a slide's style.css", () => {
  it("puts its slide's selector before every selector", () => {
    const css = scope(".card { color: red; }\n.a, .b > .c { margin: 0; }\n* { outline: 0; }");
    expect(css).toContain(`${SLIDE} .card {`);
    expect(css).toContain(`${SLIDE} .a, ${SLIDE} .b > .c {`);
    expect(css).toContain(`${SLIDE} * {`);
  });

  it("reaches rules inside @media and @supports, and leaves nested rules to their parent", () => {
    const css = scope(
      "@media (prefers-reduced-motion: reduce) { .card { transition: none; } }\n" +
        "@supports (display: grid) { .grid { display: grid; } }\n" +
        ".card { &:hover { color: red; } .inner { color: blue; } }",
    );
    expect(css).toContain(`@media (prefers-reduced-motion: reduce) { ${SLIDE} .card {`);
    expect(css).toContain(`${SLIDE} .grid {`);
    expect(css).toContain(`${SLIDE} .card { &:hover {`);
    expect(css).toContain(" .inner { color: blue; }");
    expect(css).not.toContain(`${SLIDE} .inner`);
    expect(css).not.toContain(`${SLIDE} &`);
  });

  it("renames its @keyframes and the animations that use them, so two slides never clash", () => {
    const css = scope(
      "@keyframes pulse { from { opacity: 0; } 50% { opacity: 1; } }\n" +
        ".a { animation: pulse 2s infinite, fade 1s; }\n" +
        ".b { animation-name: pulse, other; }",
    );
    expect(css).toContain("@keyframes slide-intro--pulse { from { opacity: 0; } 50% {");
    expect(css).toContain("animation: slide-intro--pulse 2s infinite, fade 1s;");
    expect(css).toContain("animation-name: slide-intro--pulse, other;");
  });

  it("refuses rules for html, body or :root, with the file and line", () => {
    expect(() => scope(".a { color: red; }\nbody { color: red; }")).toThrow(
      `${file}:2:1: "body" reaches outside the slide.`,
    );
    expect(() => scope("html.dark .a { color: red; }")).toThrow(`${file}:1:1: "html.dark .a"`);
    expect(() => scope(".a,\n:root { --x: 1; }")).toThrow(`${file}:1:1: ":root"`);
    expect(() => scope("@media print { .a { color: red; } BODY .b { color: red; } }")).toThrow(
      `${file}:1:35: "BODY .b"`,
    );
  });

  it("refuses @theme: the theme lives in presentation.json", () => {
    expect(() => scope("@theme { --color-x: red; }")).toThrow(
      `${file}:1:1: @theme is not allowed here`,
    );
  });

  it("allows classes that are only named like those elements", () => {
    expect(scope(".body, .html, #root { color: red; }")).toContain(`${SLIDE} .body`);
  });

  it("reports broken CSS with the file and line", () => {
    expect(() => scope(".a { color: red;\n.b { color: blue; }")).toThrow(`${file}:1:1:`);
  });
});
