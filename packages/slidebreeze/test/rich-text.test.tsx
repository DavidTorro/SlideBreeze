import { describe, expect, it } from "vitest";
import { render } from "../src/runtime/render.ts";
import { parseRichText, RichText } from "../src/runtime/rich-text.ts";

const html = (source: string): string => {
  const host = document.createElement("div");
  host.append(render(new RichText(source)));
  return host.innerHTML;
};

describe("rich text", () => {
  it("leaves text without markers untouched", () => {
    expect(parseRichText("Plain text, nothing else.")).toEqual(["Plain text, nothing else."]);
    expect(html("")).toBe("");
  });

  it("turns **x** into bold", () => {
    expect(html("Meet **SlideBreeze**")).toBe("Meet <strong>SlideBreeze</strong>");
  });

  it("turns *x* into italic", () => {
    expect(html("Slides that *breathe*")).toBe("Slides that <em>breathe</em>");
  });

  it("handles bold and italic in the same sentence", () => {
    expect(html("**Bold** and *italic*, then **more**")).toBe(
      "<strong>Bold</strong> and <em>italic</em>, then <strong>more</strong>",
    );
  });

  it("handles nesting", () => {
    expect(html("**bold with *italic* inside**")).toBe(
      "<strong>bold with <em>italic</em> inside</strong>",
    );
    expect(html("***both***")).toBe("<em><strong>both</strong></em>");
  });

  it("shows unpaired asterisks as written", () => {
    expect(html("5 * 3 = 15")).toBe("5 * 3 = 15");
    expect(html("a * b * c")).toBe("a * b * c");
    expect(html("**not closed")).toBe("**not closed");
    expect(html("stray* asterisk")).toBe("stray* asterisk");
    expect(html("Price: 10*")).toBe("Price: 10*");
  });

  it("needs markers to touch the wrapped text", () => {
    expect(html("* not italic *")).toBe("* not italic *");
    expect(html("** not bold **")).toBe("** not bold **");
  });

  it("never interprets HTML: a <script> stays literal text", () => {
    const host = document.createElement("div");
    host.append(render(new RichText('<script>alert("x")</script> and **<b>bold</b>**')));
    expect(host.querySelector("script")).toBeNull();
    expect(host.querySelector("b")).toBeNull();
    expect(host.textContent).toBe('<script>alert("x")</script> and <b>bold</b>');
    expect(host.querySelector("strong")?.textContent).toBe("<b>bold</b>");
  });

  it("gives plain text without markers", () => {
    expect(String(new RichText("Meet **Slide***Breeze*"))).toBe("Meet SlideBreeze");
  });

  it("uses styled tspans inside SVG text", () => {
    const host = document.createElement("div");
    host.append(
      render(
        <svg aria-hidden="true">
          <text>{new RichText("a **b** *c*")}</text>
        </svg>,
      ),
    );
    const spans = host.querySelectorAll("tspan");
    expect(spans[0]?.getAttribute("font-weight")).toBe("bold");
    expect(spans[1]?.getAttribute("font-style")).toBe("italic");
  });
});
