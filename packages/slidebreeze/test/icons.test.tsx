import { describe, expect, it } from "vitest";
import * as icons from "../src/runtime/icons.ts";
import { ArrowRight } from "../src/runtime/icons.ts";
import { render } from "../src/runtime/render.ts";

const SVG_NS = "http://www.w3.org/2000/svg";

const svgOf = (child: Parameters<typeof render>[0]): SVGSVGElement => {
  const svg = render(child).firstChild;
  if (!(svg instanceof SVGSVGElement)) throw new Error("no <svg> rendered");
  return svg;
};

describe("slidebreeze/icons", () => {
  it("draws a Lucide icon as an inline <svg> that takes the text color", () => {
    const svg = svgOf(<ArrowRight class="size-12 text-accent" />);
    expect(svg.namespaceURI).toBe(SVG_NS);
    expect(svg.getAttribute("class")).toBe("size-12 text-accent");
    expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg.getAttribute("stroke")).toBe("currentColor");
    expect(svg.getAttribute("fill")).toBe("none");
    const paths = [...svg.children];
    expect(paths.map((path) => [path.namespaceURI, path.getAttribute("d")])).toEqual([
      [SVG_NS, "M5 12h14"],
      [SVG_NS, "m12 5 7 7-7 7"],
    ]);
  });

  it("is as big as the text unless a class sizes it", () => {
    const svg = svgOf(<ArrowRight />);
    expect(svg.getAttribute("width")).toBe("1em");
    expect(svg.getAttribute("height")).toBe("1em");
  });

  it("is decorative by default and informative with aria-label", () => {
    const decorative = svgOf(<ArrowRight />);
    expect(decorative.getAttribute("aria-hidden")).toBe("true");
    expect(decorative.hasAttribute("role")).toBe(false);
    const informative = svgOf(<ArrowRight aria-label="Next" />);
    expect(informative.getAttribute("aria-label")).toBe("Next");
    expect(informative.getAttribute("role")).toBe("img");
    expect(informative.hasAttribute("aria-hidden")).toBe(false);
  });

  it("takes steps and animations like any element", () => {
    const svg = svgOf(<ArrowRight step={2} animate="fade" />);
    expect(svg.getAttribute("data-step")).toBe("2");
    expect(svg.getAttribute("data-animate")).toBe("fade");
  });

  it("offers every Lucide icon by name", () => {
    // The names are typed, so editors complete them and catch typos (`pnpm typecheck` checks it).
    // @ts-expect-error: not a Lucide icon
    const typo = icons.ArowRight;
    expect(typo).toBeUndefined();
    expect(Object.keys(icons).length).toBeGreaterThan(1500);
    expect(typeof icons.ArrowLeft).toBe("function");
  });
});
