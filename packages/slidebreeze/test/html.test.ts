import { describe, expect, it } from "vitest";
import { escapeInlineScript, escapeInlineStyle, pageHtml } from "../src/build/html.ts";

const manifest = { title: "A <b> deck", lang: "es", slides: [{ id: "a", dir: "slides/a" }] };

describe("page template", () => {
  it("loads the entry by URL in dev", () => {
    const html = pageHtml(manifest, { script: { src: "/@slidebreeze/entry" } });
    expect(html).toContain('<script type="module" src="/@slidebreeze/entry"></script>');
    expect(html).toContain('<html lang="es">');
    expect(html).toContain("<title>A &lt;b&gt; deck</title>");
    expect(html).not.toContain("<style>");
  });

  it("inlines the code and the CSS in the final HTML", () => {
    const html = pageHtml(manifest, { css: "p{color:red}", script: { code: "console.log(1)" } });
    expect(html).toContain("<style>p{color:red}</style>");
    expect(html).toContain('<script type="module">console.log(1)</script>');
  });

  it("keeps inline code from closing its element early", () => {
    const code = 'const a = "</script><script>alert(1)</script>"; const b = "<!-- x";';
    const escaped = escapeInlineScript(code);
    expect(escaped).not.toMatch(/<\/script/i);
    expect(escaped).not.toContain("<!--");
    // Same string values once JavaScript reads them.
    expect(new Function(`${escaped}; return [a, b];`)()).toEqual([
      "</script><script>alert(1)</script>",
      "<!-- x",
    ]);
    expect(escapeInlineScript("x = '</SCRIPT>'")).toBe("x = '<\\/SCRIPT>'");
  });

  it("keeps inline CSS from closing its element early", () => {
    expect(escapeInlineStyle('p::after{content:"</style>"}')).toBe(
      'p::after{content:"<\\/style>"}',
    );
  });
});
