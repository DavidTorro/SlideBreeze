// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { codeFrame, formatBuildError } from "../src/build/errors.ts";
import { ProjectFileError } from "../src/schema/errors.ts";

const root = mkdtempSync(join(tmpdir(), "slidebreeze-errors-"));
const slide = join(root, "slides/01-intro/slide.tsx");

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("code frames", () => {
  it("shows the lines around the error with a caret under the column", () => {
    const source = "a\nb\nconst x = <div>;\nd\ne\n";
    expect(codeFrame(source, 3, 14)).toBe(
      ["  1 | a", "  2 | b", "> 3 | const x = <div>;", "    |               ^", "  4 | d"].join(
        "\n",
      ),
    );
  });

  it("shows the line just past the end when the error points there", () => {
    expect(codeFrame("title: [a\n", 2, 0)).toBe(["  1 | title: [a", "> 2 |", "    | ^"].join("\n"));
  });

  it("pads the line numbers to the same width", () => {
    const source = Array.from({ length: 12 }, (_, index) => `line ${index + 1}`).join("\n");
    expect(codeFrame(source, 10, 0).split("\n")).toEqual([
      "   8 | line 8",
      "   9 | line 9",
      "> 10 | line 10",
      "     | ^",
      "  11 | line 11",
    ]);
  });
});

describe("build error messages", () => {
  it("puts file:line:column in front, drops the plugin name, the tool's frame and the stack", () => {
    writeFileSync(join(root, "x.tsx"), "export default <div>;\n");
    const error = {
      errors: [
        {
          message:
            "[builtin:vite-transform] Unexpected token\n   ╭─[ x.tsx:1:21 ]\n 1 │ export default <div>;\n───╯\n    at error (file:///rolldown.mjs:1:1)",
          id: join(root, "x.tsx"),
          loc: { file: join(root, "x.tsx"), line: 1, column: 20 },
        },
      ],
    };
    expect(formatBuildError(error, root)).toBe(
      [
        "x.tsx:1:21: Unexpected token",
        "",
        "> 1 | export default <div>;",
        "    |                     ^",
      ].join("\n"),
    );
  });

  it("keeps the hint of the tool", () => {
    const error = {
      message: "[plugin vite:oxc] Unexpected token\n  help: Try inserting a semicolon here",
      id: slide,
    };
    expect(formatBuildError(error, root)).toBe(
      "slides/01-intro/slide.tsx: Unexpected token\n\nHint: Try inserting a semicolon here",
    );
  });

  it("does not repeat the file when the message already starts with it", () => {
    const error = {
      message: 'slides/01-intro/style.css:2:1: "body" reaches outside the slide.',
      id: join(root, "slides/01-intro/style.css?direct"),
    };
    expect(formatBuildError(error, root)).toBe(
      'slides/01-intro/style.css:2:1: "body" reaches outside the slide.',
    );
  });

  it("leaves project file errors as they are", () => {
    const error = new ProjectFileError("presentation.json", [
      { path: ["slides"], message: "must list at least one slide" },
    ]);
    expect(formatBuildError(error, root)).toBe(
      "presentation.json: `slides` must list at least one slide",
    );
  });

  it("drops the long path Vite gives to an import it cannot resolve", () => {
    const error = {
      message:
        'Failed to resolve import "./nope.jpg" from "../../../../tmp/p/slides/01-intro/slide.tsx". Does the file exist?',
      id: slide,
    };
    expect(formatBuildError(error, root)).toBe(
      'slides/01-intro/slide.tsx: Failed to resolve import "./nope.jpg". Does the file exist?',
    );
  });

  it("strips terminal colors", () => {
    expect(formatBuildError(new Error("\u001b[31mred\u001b[39m"), root)).toBe("red");
  });
});
