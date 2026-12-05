// @vitest-environment node
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { yamlToModule } from "../src/build/yaml-module.ts";

const root = fileURLToPath(new URL("./fixtures/deck", import.meta.url));
const intro = `${root}/slides/01-intro/text.yaml`;

/** Evaluates the generated module, replacing asset imports with their specifiers. */
function evaluate(code: string): { file: string; data: unknown } {
  const imports = new Map<string, string>();
  const body = code
    .replace(/^import (\w+) from (".*?");$/gm, (_line, name: string, spec: string) => {
      imports.set(name, JSON.parse(spec));
      return "";
    })
    .replace("export default", "return");
  const names = [...imports.keys()];
  return new Function(...names, body)(...names.map((name) => `asset:${imports.get(name)}`));
}

describe("text.yaml → module", () => {
  it("exports the data and the file path relative to the presentation root", () => {
    const module = evaluate(
      yamlToModule("title: Hello **world**\npoints:\n  - a\n  - b\n", intro, root),
    );
    expect(module).toEqual({
      file: "slides/01-intro/text.yaml",
      data: { title: "Hello **world**", points: ["a", "b"] },
    });
  });

  it("turns image paths into asset imports resolved from the slide folder", () => {
    const code = yamlToModule(
      "photo: images/hero.jpg\ncaption: images/hero.jpg is nice\n",
      intro,
      root,
    );
    expect(code).toContain('from "./images/hero.jpg"');
    const module = evaluate(code);
    expect(module.data).toEqual({
      photo: "asset:./images/hero.jpg",
      caption: "images/hero.jpg is nice",
    });
  });

  it("finds images inside lists and nested groups", () => {
    const module = evaluate(
      yamlToModule("gallery:\n  - src: images/hero.jpg\n    alt: Hero\n", intro, root),
    );
    expect(module.data).toEqual({ gallery: [{ src: "asset:./images/hero.jpg", alt: "Hero" }] });
  });

  it("leaves URLs and absolute paths alone", () => {
    const module = evaluate(
      yamlToModule(
        "a: https://example.com/x.png\nb: /logo.png\nc: data:image/png;base64,xx\n",
        intro,
        root,
      ),
    );
    expect(module.data).toEqual({
      a: "https://example.com/x.png",
      b: "/logo.png",
      c: "data:image/png;base64,xx",
    });
  });

  it("fails with file and key when an image does not exist", () => {
    expect(() => yamlToModule("photo: images/missing.jpg\n", intro, root)).toThrow(
      "Image not found: `images/missing.jpg` (key `photo` in slides/01-intro/text.yaml)",
    );
  });

  it("reports YAML syntax errors with the file name", () => {
    expect(() => yamlToModule("title: [unclosed\n", intro, root)).toThrow(
      "slides/01-intro/text.yaml",
    );
  });

  it("requires a mapping of keys at the top level", () => {
    expect(() => yamlToModule("- a\n- b\n", intro, root)).toThrow(
      "slides/01-intro/text.yaml must contain keys",
    );
  });

  it("accepts an empty file", () => {
    expect(evaluate(yamlToModule("", intro, root)).data).toEqual({});
  });
});
