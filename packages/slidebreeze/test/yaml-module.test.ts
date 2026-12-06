// @vitest-environment node
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TextYamlError, yamlToModule } from "../src/build/yaml-module.ts";

/** The error a function throws, for checking its fields. */
const thrown = (run: () => unknown): TextYamlError => {
  try {
    run();
  } catch (error) {
    return error as TextYamlError;
  }
  throw new Error("Expected an error");
};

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

  it("fails with file, key and position when an image does not exist", () => {
    const error = thrown(() => yamlToModule("title: Hi\nphoto: images/missing.jpg\n", intro, root));
    expect(error).toBeInstanceOf(TextYamlError);
    expect(error).toMatchObject({ file: "slides/01-intro/text.yaml", line: 2, column: 7 });
    expect(error.message).toContain("Image not found: `images/missing.jpg` (key `photo`)");
  });

  it("points at the image inside a list", () => {
    const error = thrown(() => yamlToModule("gallery:\n  - src: images/nope.png\n", intro, root));
    expect(error).toMatchObject({ line: 2, column: 9 });
    expect(error.message).toContain("(key `gallery.0.src`)");
  });

  it("reports YAML syntax errors with the file and position", () => {
    const error = thrown(() => yamlToModule("title: [unclosed\n", intro, root));
    expect(error).toBeInstanceOf(TextYamlError);
    expect(error).toMatchObject({ file: "slides/01-intro/text.yaml", line: 2 });
    expect(error.message).toMatch(/^Invalid YAML: /);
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
