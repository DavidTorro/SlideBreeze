// @vitest-environment node
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { slide, writeProject } from "./check-helpers.ts";
import { runBin } from "./cli-helpers.ts";

const roots: string[] = [];
function project(bad = false) {
  const root = writeProject([
    slide(
      "intro",
      '<div class="w-full h-full bg-white"><h1 class="text-black text-[60px]">{text.title}</h1><div step={1} class="absolute inset-0 bg-red-500" /></div>',
      "title: Intro\n",
    ),
    slide(
      "more",
      bad
        ? '<img src={text.file} alt="" />'
        : '<div class="w-full h-full bg-blue-500"><h1>{text.title}</h1></div>',
      bad ? "file: missing.png\n" : "title: More\n",
    ),
  ]);
  roots.push(root);
  return root;
}
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("slidebreeze thumbnail", () => {
  it("exports every first step at 1280×720 and an OG from the first slide", async () => {
    const root = project();
    const result = runBin(["thumbnail", "--og"], { cwd: root });
    expect(result.status, result.stderr + result.stdout).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toBe(
      "slidebreeze: wrote output/thumbnails/intro.png\nslidebreeze: wrote output/thumbnails/more.png\nslidebreeze: wrote output/og.png\n",
    );
    for (const id of ["intro", "more"]) {
      expect(await sharp(join(root, `output/thumbnails/${id}.png`)).metadata()).toMatchObject({
        width: 1280,
        height: 720,
        format: "png",
      });
    }
    expect(await sharp(join(root, "output/og.png")).metadata()).toMatchObject({
      width: 1200,
      height: 630,
    });
    const pixel = await sharp(join(root, "output/thumbnails/intro.png"))
      .extract({ left: 1000, top: 600, width: 1, height: 1 })
      .removeAlpha()
      .raw()
      .toBuffer();
    expect([...pixel]).toEqual([255, 255, 255]);
    expect(existsSync(join(root, "output/check-fixture.html"))).toBe(false);
  }, 60_000);

  it("accepts a folder, --slide and --width; OG still uses the first slide", async () => {
    const root = project();
    const result = runBin(["thumbnail", root, "--slide", "more", "--width", "640", "--og"]);
    expect(result.status, result.stderr + result.stdout).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toBe(
      "slidebreeze: wrote output/thumbnails/more.png\nslidebreeze: wrote output/og.png\n",
    );
    expect(existsSync(join(root, "output/thumbnails/intro.png"))).toBe(false);
    expect(await sharp(join(root, "output/thumbnails/more.png")).metadata()).toMatchObject({
      width: 640,
      height: 360,
    });
    const pixel = await sharp(join(root, "output/og.png"))
      .extract({ left: 1000, top: 500, width: 1, height: 1 })
      .removeAlpha()
      .raw()
      .toBuffer();
    expect([...pixel]).toEqual([255, 255, 255]);
  }, 60_000);

  it("validates the whole deck even with --slide, before creating output", () => {
    const root = project(true);
    const before = readFileSync(join(root, "slides/more/text.yaml"), "utf8");
    const result = runBin(["thumbnail", "--slide", "intro"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("thumbnail requires validate to pass with zero errors");
    expect(result.stdout).toBe("");
    expect(existsSync(join(root, "output"))).toBe(false);
    expect(readFileSync(join(root, "slides/more/text.yaml"), "utf8")).toBe(before);
  });

  it("blocks export on visual errors in another slide, preserving existing PNGs", () => {
    const root = project();
    writeFileSync(
      join(root, "slides/more/slide.tsx"),
      'import { defineSlide } from "slidebreeze"; export default defineSlide(({text}) => <h1 class="absolute left-[2000px] text-[60px]">{text.title}</h1>);',
    );
    mkdirSync(join(root, "output/thumbnails"), { recursive: true });
    writeFileSync(join(root, "output/thumbnails/intro.png"), "previous thumbnail");
    writeFileSync(join(root, "output/og.png"), "previous OG");
    const result = runBin(["thumbnail", "--slide", "intro"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("thumbnail requires check to pass with zero errors");
    expect(result.stderr).toContain("text-off-canvas");
    expect(readFileSync(join(root, "output/thumbnails/intro.png"), "utf8")).toBe(
      "previous thumbnail",
    );
    expect(readFileSync(join(root, "output/og.png"), "utf8")).toBe("previous OG");
  }, 60_000);

  it.each(["0", "-1", "1.5", "nope"])("rejects width %s without writing output", (width) => {
    const root = project();
    const result = runBin(["thumbnail", `--width=${width}`], { cwd: root });
    expect(result).toEqual({
      status: 1,
      stdout: "",
      stderr: "Error: --width must be a positive whole number.\n",
    });
    expect(existsSync(join(root, "output"))).toBe(false);
  });

  it("rejects an unknown slide before running checks", () => {
    const root = project();
    expect(runBin(["thumbnail", "--slide", "nope"], { cwd: root })).toEqual({
      status: 1,
      stdout: "",
      stderr: "Error: There is no slide `nope` in presentation.json.\n",
    });
    expect(existsSync(join(root, ".slidebreeze"))).toBe(false);
    expect(existsSync(join(root, "output"))).toBe(false);
  });
});
