// @vitest-environment node
import { rmSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCheck } from "../src/check/run.ts";
import type { Issue } from "../src/cli/report.ts";
import { SHOWCASE, slide, writeProject } from "./check-helpers.ts";

const LONG = "A title far too long for the small box it was given here";

describe("check: text that does not fit (spec §14.2, §17)", () => {
  let root: string;
  let issues: readonly Issue[];

  beforeAll(async () => {
    root = writeProject([
      slide(
        "clipped",
        `  <div class="m-20 h-[100px] w-[400px] overflow-hidden">
    <h1 class="text-[80px] leading-none">{text.title}</h1>
  </div>`,
        `title: ${LONG}\n`,
      ),
      slide(
        "pushed",
        `  <h1 class="absolute top-[100px] left-[1600px] text-[80px] leading-none whitespace-nowrap">
    {text.title}
  </h1>`,
        "title: Pushed off the canvas\n",
      ),
      slide(
        "fixed",
        `  <div class="m-20 h-[60px] w-[600px]">
    <h1 class="sr-only">Fixed height</h1>
    <p class="text-[32px]">{text.body}</p>
  </div>`,
        `body: ${LONG}. ${LONG}.\n`,
      ),
      slide(
        "later",
        `  <section class="p-20">
    <h1>{text.title}</h1>
    <p step={1} class="w-[200px] text-[40px] whitespace-nowrap">{text.wide}</p>
  </section>`,
        "title: Fine\nwide: This line is far wider than its box\n",
      ),
      slide(
        "fine",
        `  <section class="flex h-full flex-col justify-center p-20">
    <h1 class="text-[160px] leading-[0.9]">{text.title}</h1>
    <p class="sr-only">{text.hidden}</p>
  </section>`,
        "title: Tight leading is fine\nhidden: Only for screen readers\n",
      ),
    ]);
    ({ issues } = await runCheck(root));
  }, 60_000);

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const of = (slide: string) => issues.filter((issue) => issue.slide === slide);

  it("a text cut off by its box is an error with its file and key", () => {
    expect(of("clipped")).toEqual([
      expect.objectContaining({
        severity: "error",
        rule: "text-overflow",
        file: "slides/clipped/text.yaml",
        line: 1,
        key: "title",
        step: 0,
        message: expect.stringContaining("is cut off"),
      }),
    ]);
  });

  it("a text pushed off the canvas is an error with its file and key", () => {
    expect(of("pushed")).toEqual([
      expect.objectContaining({
        severity: "error",
        rule: "text-off-canvas",
        file: "slides/pushed/text.yaml",
        key: "title",
        message: expect.stringContaining("outside the 1920×1080 canvas"),
      }),
    ]);
  });

  it("a text that overflows a box of fixed size is an error", () => {
    expect(of("fixed")).toEqual([
      expect.objectContaining({ rule: "text-overflow", key: "body", step: 0 }),
    ]);
  });

  it("a text is only measured once it has appeared, in its step", () => {
    expect(of("later")).toEqual([
      expect.objectContaining({ rule: "text-overflow", key: "wide", step: 1 }),
    ]);
  });

  it("tight leading and text only for screen readers are fine", () => {
    expect(of("fine")).toEqual([]);
  });
});

describe("check: the showcase", () => {
  it("has no text that does not fit", async () => {
    const { issues } = await runCheck(SHOWCASE);
    expect(issues.filter((issue) => issue.rule.startsWith("text-"))).toEqual([]);
  }, 60_000);
});
