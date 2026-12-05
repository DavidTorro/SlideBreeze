import { describe, expect, it } from "vitest";
import type { Child } from "../src/runtime/jsx-runtime.ts";
import { render } from "../src/runtime/render.ts";
import { RichText } from "../src/runtime/rich-text.ts";

const html = (child: Child): string => {
  const host = document.createElement("div");
  host.append(render(child));
  return host.innerHTML;
};

describe("JSX → DOM", () => {
  it("renders nested elements, attributes and class", () => {
    expect(
      html(
        <section class="grid gap-4" id="intro">
          <h1 title="Hello">Hi</h1>
          <p>
            one <b>two</b>
          </p>
        </section>,
      ),
    ).toBe(
      '<section class="grid gap-4" id="intro"><h1 title="Hello">Hi</h1><p>one <b>two</b></p></section>',
    );
  });

  it("renders components, fragments and arrays", () => {
    const Item = (props: { label: string }) => <li>{props.label}</li>;
    const items = ["a", "b", "c"];
    expect(
      html(
        <>
          <ul>
            {items.map((label) => (
              <Item label={label} />
            ))}
          </ul>
          <p>end</p>
        </>,
      ),
    ).toBe("<ul><li>a</li><li>b</li><li>c</li></ul><p>end</p>");
  });

  it("skips null, undefined and booleans, and prints numbers", () => {
    expect(
      html(
        <p>
          {null}
          {undefined}
          {false}
          {true}
          {0}
          {42}
        </p>,
      ),
    ).toBe("<p>042</p>");
  });

  it("keeps step, animate and stagger as data attributes", () => {
    expect(
      html(
        <ul stagger={80}>
          <li step={1} animate="fade-up">
            x
          </li>
        </ul>,
      ),
    ).toBe('<ul data-stagger="80"><li data-step="1" data-animate="fade-up">x</li></ul>');
  });

  it("handles boolean attributes and style objects", () => {
    const host = document.createElement("div");
    host.append(render(<input disabled hidden={false} style={{ marginTop: "4px", "--gap": 2 }} />));
    const input = host.querySelector("input");
    expect(input?.hasAttribute("disabled")).toBe(true);
    expect(input?.hasAttribute("hidden")).toBe(false);
    expect(input?.style.getPropertyValue("margin-top")).toBe("4px");
    expect(input?.style.getPropertyValue("--gap")).toBe("2");
  });

  it("attaches event listeners", () => {
    let clicks = 0;
    const host = document.createElement("div");
    host.append(
      render(
        <button type="button" onClick={() => clicks++}>
          go
        </button>,
      ),
    );
    host.querySelector("button")?.click();
    expect(clicks).toBe(1);
  });

  it("creates SVG children in the SVG namespace, and HTML again inside foreignObject", () => {
    const host = document.createElement("div");
    host.append(
      render(
        <svg viewBox="0 0 10 10" aria-hidden="true">
          <circle cx="5" cy="5" r="4" />
          <foreignObject>
            <p>html</p>
          </foreignObject>
        </svg>,
      ),
    );
    expect(host.querySelector("svg")?.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(host.querySelector("circle")?.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(host.querySelector("p")?.namespaceURI).toBe("http://www.w3.org/1999/xhtml");
  });

  it("rejects className with a clear message", () => {
    // @ts-expect-error: slides use `class`, so `className` is a type error too.
    expect(() => render(<div className="x" />)).toThrow("Use `class` instead of `className`");
  });

  it("renders RichText as rich children and as plain text in attributes", () => {
    const title = new RichText("Meet **SlideBreeze**");
    expect(html(<h1 title={title}>{title}</h1>)).toBe(
      '<h1 title="Meet SlideBreeze">Meet <strong>SlideBreeze</strong></h1>',
    );
  });
});
