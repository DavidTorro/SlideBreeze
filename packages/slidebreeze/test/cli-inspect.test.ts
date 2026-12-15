// @vitest-environment node
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { copyFixture, runBin } from "./cli-helpers.ts";

const roots: string[] = [];
const project = () => {
  const root = copyFixture("deck");
  roots.push(root);
  writeFileSync(
    join(root, "capture.svg"),
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80"><rect width="100" height="80" fill="red"/></svg>',
  );
  return root;
};
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("image workflow CLI", () => {
  it.each([undefined, "workflow_screenshot"])(
    "adds an image under key %s without losing comments",
    (key) => {
      const root = project();
      const yaml = join(root, "slides/01-intro/text.yaml");
      const original = readFileSync(yaml, "utf8");
      writeFileSync(yaml, `# Keep me\n${original}`);
      const result = runBin(
        ["add", "image", "intro", "capture.svg", ...(key ? ["--key", key] : [])],
        { cwd: root },
      );
      expect(result).toEqual({
        status: 0,
        stdout: `slidebreeze: Added image "capture.svg" to slide "intro" (key: ${key ?? "image"}).\n`,
        stderr: "",
      });
      expect(parse(readFileSync(yaml, "utf8"))).toEqual({
        ...parse(original),
        [key ?? "image"]: { file: "capture.svg" },
      });
      expect(readFileSync(yaml, "utf8")).toContain("# Keep me");
      expect(readFileSync(join(root, "slides/01-intro/capture.svg"), "utf8")).toBe(
        readFileSync(join(root, "capture.svg"), "utf8"),
      );
    },
  );

  it("rejects a missing slide without copying or changing YAML", () => {
    const root = project();
    const yaml = join(root, "slides/01-intro/text.yaml");
    const before = readFileSync(yaml, "utf8");
    expect(runBin(["add", "image", "nope", "capture.svg"], { cwd: root })).toEqual({
      status: 1,
      stdout: "",
      stderr: "Error: There is no slide `nope` in presentation.json.\n",
    });
    expect(readFileSync(yaml, "utf8")).toBe(before);
    expect(existsSync(join(root, "slides/01-intro/capture.svg"))).toBe(false);
  });

  it("refuses an occupied key or filename without overwriting existing data", () => {
    const root = project();
    const yaml = join(root, "slides/01-intro/text.yaml");
    writeFileSync(yaml, "title: Keep\nimage: existing.svg\n");
    const before = readFileSync(yaml, "utf8");
    expect(runBin(["add", "image", "intro", "capture.svg"], { cwd: root })).toEqual({
      status: 1,
      stdout: "",
      stderr: "Error: Key `image` already exists in text.yaml; choose another --key.\n",
    });
    expect(readFileSync(yaml, "utf8")).toBe(before);
    expect(existsSync(join(root, "slides/01-intro/capture.svg"))).toBe(false);
    writeFileSync(join(root, "slides/01-intro/capture.svg"), "keep");
    expect(
      runBin(["add", "image", "intro", "capture.svg", "--key", "other"], { cwd: root }),
    ).toEqual({
      status: 1,
      stdout: "",
      stderr: "Error: Image `capture.svg` already exists in the slide folder.\n",
    });
    expect(readFileSync(join(root, "slides/01-intro/capture.svg"), "utf8")).toBe("keep");
    expect(readFileSync(yaml, "utf8")).toBe(before);
  });

  it("explains a missing inspect key and exposes inspect help", () => {
    const root = project();
    expect(runBin(["inspect", "intro"], { cwd: root })).toEqual({
      status: 1,
      stdout: "",
      stderr: "Error: Key `image` must contain { file: <image-path> } in text.yaml.\n",
    });
    const help = runBin(["inspect", "--help"], { cwd: root });
    expect(help.status).toBe(0);
    expect(help.stderr).toBe("");
    expect(help.stdout).toContain("--key");
  });

  it("nested file objects are validated and embedded by the existing build", () => {
    const root = project();
    expect(runBin(["add", "image", "intro", "capture.svg"], { cwd: root }).status).toBe(0);
    writeFileSync(
      join(root, "slides/01-intro/slide.tsx"),
      'import { defineSlide } from "slidebreeze"; export default defineSlide(({text}) => <img src={text.image.file} alt="" />);',
    );
    const validated = runBin(["validate", "--json"], { cwd: root });
    expect(validated.status, validated.stderr).toBe(0);
    expect(JSON.parse(validated.stdout).errors).toBe(0);
    const built = runBin(["build"], { cwd: root });
    expect(built.status, built.stderr).toBe(0);
    expect(readFileSync(join(root, "output/fixture.html"), "utf8")).toContain("data:image/svg+xml");
    // A missing nested file names its full YAML key; no validate/build changes are needed.
    const yaml = join(root, "slides/01-intro/text.yaml");
    writeFileSync(yaml, "image: { file: missing.png }\n");
    const rejected = runBin(["validate", "--json"], { cwd: root });
    expect(rejected.status).toBe(1);
    expect(rejected.stderr).toBe("");
    expect(JSON.parse(rejected.stdout).issues).toContainEqual(
      expect.objectContaining({ rule: "missing-file", key: "image.file" }),
    );
    expect(readFileSync(yaml, "utf8")).toBe("image: { file: missing.png }\n");
  }, 60_000);
});
