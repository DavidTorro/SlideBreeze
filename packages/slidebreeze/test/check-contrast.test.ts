// @vitest-environment node
import { rmSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isLargeText, measureContrast } from "../src/check/contrast.ts";
import { runCheck } from "../src/check/run.ts";
import type { Issue } from "../src/cli/report.ts";
import { SHOWCASE, slide, writeProject } from "./check-helpers.ts";

const plain = (r: number, g: number, b: number, count = 50): number[] =>
  Array.from({ length: count }, () => [r, g, b]).flat();

describe("measureContrast (WCAG 2)", () => {
  it("gives 21:1 for black on white and 1:1 for white on white", () => {
    expect(measureContrast([0, 0, 0, 1], plain(255, 255, 255))).toEqual({ ratio: 21, plain: true });
    expect(measureContrast([255, 255, 255, 1], plain(255, 255, 255))?.ratio).toBe(1);
  });

  it("matches the WCAG value of #767676 on white (4.54:1)", () => {
    expect(measureContrast([0x76, 0x76, 0x76, 1], plain(255, 255, 255))?.ratio).toBeCloseTo(
      4.54,
      2,
    );
  });

  it("blends a semi-transparent text over the background first", () => {
    const half = measureContrast([0, 0, 0, 0.5], plain(255, 255, 255))?.ratio ?? 0;
    expect(half).toBeGreaterThan(3);
    expect(half).toBeLessThan(5);
  });

  it("over a background that changes, takes the ratio 90% of it reaches", () => {
    // 80% white and 20% mid gray: the 10th percentile of the ratios is the one over the gray.
    const pixels = [...plain(255, 255, 255, 80), ...plain(120, 120, 120, 20)];
    const contrast = measureContrast([0, 0, 0, 1], pixels);
    expect(contrast?.plain).toBe(false);
    expect(contrast?.ratio).toBeCloseTo(
      measureContrast([0, 0, 0, 1], plain(120, 120, 120))?.ratio ?? 0,
      5,
    );
  });

  it("counts large text from 48 px, or 37 px in bold", () => {
    expect(isLargeText(48, 400)).toBe(true);
    expect(isLargeText(47, 400)).toBe(false);
    expect(isLargeText(37, 700)).toBe(true);
    expect(isLargeText(37, 600)).toBe(false);
  });
});

/** A light, blotchy picture: a background that changes, like a photo. */
const PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400">
  <rect width="1200" height="400" fill="#f4f1ea"/>
  ${Array.from({ length: 24 }, (_, i) => `<circle cx="${(i * 97) % 1200}" cy="${(i * 53) % 400}" r="${60 + (i % 5) * 20}" fill="${["#e6dccb", "#ffffff", "#d9e4ea", "#efe3d2"][i % 4]}"/>`).join("\n  ")}
</svg>`;

describe("check: contrast (spec §14.2, §18)", () => {
  let root: string;
  let issues: readonly Issue[];

  beforeAll(async () => {
    root = writeProject(
      [
        slide(
          "plain",
          `  <section class="h-full bg-white p-20">
    <p class="text-[32px] text-[#bbbbbb]">{text.faint}</p>
    <p class="text-[32px] text-[#595959]">{text.fine}</p>
    <h1 class="text-[64px] text-[#8a8a8a]">{text.large}</h1>
  </section>`,
          "faint: Light gray on white\nfine: Dark gray on white\nlarge: Large text needs only 3 to 1\n",
        ),
        {
          id: "photo",
          files: {
            "slide.tsx": `import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section class="relative h-full bg-white">
    <img src={text.photo} alt="" class="absolute top-20 left-20 h-[400px] w-[1200px]" />
    <p class="absolute top-40 left-40 text-[32px] text-[#bbbbbb]">{text.faint}</p>
  </section>
));
`,
            "text.yaml": "photo: photo.svg\nfaint: Light gray on a photo\n",
            "photo.svg": PHOTO,
          },
        },
      ],
      {},
    );
    ({ issues } = await runCheck(root));
  }, 60_000);

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const contrast = () => issues.filter((issue) => issue.rule === "contrast");

  it("light gray on white is an error with its file and key", () => {
    expect(contrast().filter((issue) => issue.slide === "plain")).toEqual([
      expect.objectContaining({
        severity: "error",
        file: "slides/plain/text.yaml",
        key: "faint",
        step: 0,
        message: expect.stringMatching(/1\.\d+:1.*4\.5:1/),
      }),
    ]);
  });

  it("the same text over a photo is a warning", () => {
    expect(contrast().filter((issue) => issue.slide === "photo")).toEqual([
      expect.objectContaining({ severity: "warning", key: "faint" }),
    ]);
  });
});

describe("check: the showcase", () => {
  it("has no contrast errors", async () => {
    const { issues } = await runCheck(SHOWCASE);
    expect(
      issues.filter((issue) => issue.rule === "contrast" && issue.severity === "error"),
    ).toEqual([]);
  }, 60_000);
});
