// @vitest-environment node
import type { Browser } from "playwright-core";
import { describe, expect, it } from "vitest";
import { launchChromium } from "../src/check/chromium.ts";
import {
  checkPdfKind,
  describeSlides,
  notesOf,
  parseSlides,
  pdfFileName,
} from "../src/pdf/options.ts";
import { countPdfPages } from "../src/pdf/pages.ts";
import { printPlan } from "../src/runtime/print.ts";

/** The pure pieces of `slidebreeze pdf` (odd/tasks/pdf-export.md). */

describe("--slides (S5)", () => {
  it("reads one slide, a range and a list, counted from 1, in presentation order", () => {
    expect(parseSlides("3", 5)).toEqual([3]);
    expect(parseSlides(3, 5)).toEqual([3]);
    expect(parseSlides("2-4", 5)).toEqual([2, 3, 4]);
    expect(parseSlides("1,3,5-7", 7)).toEqual([1, 3, 5, 6, 7]);
    expect(parseSlides(" 5 , 1-2 ,2", 5)).toEqual([1, 2, 5]);
    expect(parseSlides(undefined, 5)).toBeUndefined();
  });

  it("refuses a slide outside the presentation, saying how many slides it has", () => {
    for (const value of ["9", "0", "4-7", "1,6"]) {
      expect(() => parseSlides(value, 5)).toThrow(
        `--slides ${value}: the presentation has 5 slides, numbered from 1 to 5.`,
      );
    }
    expect(() => parseSlides("2", 1)).toThrow(
      "--slides 2: the presentation has 1 slide, numbered 1.",
    );
  });

  it("refuses a range written backwards", () => {
    expect(() => parseSlides("4-2", 5)).toThrow(
      "--slides 4-2: a range goes from the lower slide to the higher one, like 2-4. The presentation has 5 slides.",
    );
  });

  it("refuses anything else, with the forms it takes", () => {
    for (const value of ["x", "1-", "-2", "1,,2", "2.5", "", "1-2-3", true]) {
      expect(() => parseSlides(value, 5)).toThrow(
        `--slides ${String(value)}: write a slide number, a range or a list, like 3, 2-4 or 1,3,5-7. The presentation has 5 slides.`,
      );
    }
    expect(() => parseSlides(["1", "2"], 5)).toThrow("--slides is given more than once");
  });

  it("tells which slides a PDF has, ranges collapsed", () => {
    const ids = ["intro", "problem", "data", "demo", "closing"];
    expect(describeSlides([2, 3], ids)).toBe("slides 2-3: problem, data");
    expect(describeSlides([1, 3, 4, 5], ids)).toBe("slides 1, 3-5: intro, data, demo, closing");
    expect(describeSlides([4], ids)).toBe("slide 4: demo");
  });
});

describe("one PDF per run (S3, S4, S7)", () => {
  it("names each kind of PDF after the presentation id (L2)", () => {
    expect(pdfFileName("talk", "slides")).toBe("talk.pdf");
    expect(pdfFileName("talk", "steps")).toBe("talk-steps.pdf");
    expect(pdfFileName("talk", "notes")).toBe("talk-notes.pdf");
  });

  it("chooses the kind from the options and refuses --steps with --notes", () => {
    expect(checkPdfKind({})).toBe("slides");
    expect(checkPdfKind({ steps: true })).toBe("steps");
    expect(checkPdfKind({ notes: true })).toBe("notes");
    expect(() => checkPdfKind({ steps: true, notes: true })).toThrow(
      "--steps and --notes make different PDFs: choose one of them, and run pdf again for the other.",
    );
  });
});

describe("notes (S4)", () => {
  it("are the rich text of `notes`, as on the slides, never HTML", () => {
    expect(notesOf({ notes: "One **bold** and *one*.\n<b>x</b>\n" })).toEqual([
      "One ",
      { tag: "strong", children: ["bold"] },
      " and ",
      { tag: "em", children: ["one"] },
      ".\n<b>x</b>",
    ]);
  });

  it("are empty when a slide has none, and a number or a list reads as its text", () => {
    expect(notesOf({ title: "x" })).toEqual([]);
    expect(notesOf({ notes: null })).toEqual([]);
    expect(notesOf({ notes: 42 })).toEqual(["42"]);
    expect(notesOf({ notes: ["a", "b"] })).toEqual(["a\nb"]);
  });
});

describe("the print plan of a list of slides (S5)", () => {
  const ids = ["a", "b", "c", "d"];
  const steps = [1, 0, 2, 0];

  it("prints the slides of a list, in order, each in its final state or per step", () => {
    expect(printPlan(ids, steps, { slides: [1, 3] })).toEqual([
      { slide: 1, id: "a", step: 1 },
      { slide: 3, id: "c", step: 2 },
    ]);
    expect(printPlan(ids, steps, { slides: [2, 4], steps: true })).toEqual([
      { slide: 2, id: "b", step: 0 },
      { slide: 4, id: "d", step: 0 },
    ]);
  });

  it("refuses a slide outside the presentation, or an empty list", () => {
    for (const slides of [[0], [5], [1, 2.5], []]) {
      expect(() => printPlan(ids, steps, { slides })).toThrow(RangeError);
    }
    expect(() => printPlan(ids, steps, { slides: [5] })).toThrow(
      "There is no slide 5: the presentation has slides 1 to 4.",
    );
  });

  it("keeps ranges as they were when there is no list", () => {
    expect(printPlan(ids, steps, { from: 2, to: 3 })).toEqual([
      { slide: 2, id: "b", step: 0 },
      { slide: 3, id: "c", step: 2 },
    ]);
  });
});

describe("page count", () => {
  it("counts the page objects, not the page tree", () => {
    const pdf = Buffer.from(
      "1 0 obj\n<</Type /Pages /Kids [2 0 R 3 0 R] /Count 2>>\nendobj\n" +
        "2 0 obj\n<</Type /Page /MediaBox [0 0 10 10]>>\nendobj\n" +
        "3 0 obj\n<</Type/Page/MediaBox [0 0 10 10]>>\nendobj\n",
      "latin1",
    );
    expect(countPdfPages(pdf)).toBe(2);
  });
});

describe("Chromium the first time, for pdf (S8)", () => {
  const MISSING = new Error("browserType.launch: Executable doesn't exist at /cache/chrome");

  it("names pdf in its notice and in how to try again", async () => {
    const log: string[] = [];
    let calls = 0;
    await launchChromium({
      command: "pdf",
      launch: async () => {
        calls++;
        if (calls === 1) throw MISSING;
        return {} as Browser;
      },
      install: async () => {},
      log: (line) => log.push(line),
    });
    expect(log[0]).toMatch(/^slidebreeze: pdf needs Chromium \(~150 MB\)/);
    await expect(
      launchChromium({
        command: "pdf",
        launch: async () => {
          throw MISSING;
        },
        install: async () => {
          throw new Error("getaddrinfo ENOTFOUND cdn.playwright.dev");
        },
        log: () => {},
      }),
    ).rejects.toThrow(/run `slidebreeze pdf` again/);
  });

  it("keeps the words of check when no command is named", async () => {
    const log: string[] = [];
    let calls = 0;
    await launchChromium({
      launch: async () => {
        calls++;
        if (calls === 1) throw MISSING;
        return {} as Browser;
      },
      install: async () => {},
      log: (line) => log.push(line),
    });
    expect(log).toEqual([
      "slidebreeze: check needs Chromium (~150 MB), which is not on this computer yet. Downloading it once into Playwright's cache, shared by every project…",
      "slidebreeze: Chromium is ready.",
    ]);
  });
});
