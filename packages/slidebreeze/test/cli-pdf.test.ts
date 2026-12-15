// @vitest-environment node
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BIN, type BinResult, runBin } from "./cli-helpers.ts";
import { readPdf, squash } from "./pdf-reader.ts";

/**
 * `slidebreeze pdf` (spec §15, odd/tasks/pdf-export.md), through the command as a terminal runs it,
 * on copies of the showcase and of the PDF fixture outside the repository.
 */

const SHOWCASE = fileURLToPath(new URL("../../../examples/showcase", import.meta.url));
const FIXTURE = fileURLToPath(
  new URL("../../../examples/showcase/tests/fixtures/pdf", import.meta.url),
);
/** The showcase slides and the title text of each one, as the PDF has them. */
const TITLES = [
  ["intro", "Slides that breathe."],
  ["problem", "Great talks, tired slides."],
  ["data", "Every move runs on one clock."],
  ["demo", "From a folder to one file."],
  ["closing", "Make your next talk breathe."],
] as const;
const WIDE = { width: 1440, height: 810 };
/** A4 portrait as Chromium writes it, in points. */
const A4 = { width: 594.96, height: 841.92 };

const copies: string[] = [];
/** A copy of a deck in a new temporary folder, without what the repository generates. */
function copy(source: string): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "slidebreeze-pdf-")));
  copies.push(root);
  cpSync(source, root, {
    recursive: true,
    filter: (path) =>
      !/[\\/](?:\.slidebreeze|output|node_modules|tests|test-results|tsconfig\.json)(?:[\\/]|$)/.test(
        path.slice(source.length),
      ),
  });
  return root;
}

/** Runs `slidebreeze pdf <args>` in the project, with time for Chromium. */
function pdf(root: string, args: readonly string[] = []): BinResult {
  const result = spawnSync(process.execPath, [BIN, "pdf", ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
    timeout: 120_000,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/** A4 portrait, to the hundredth of a point. */
const expectA4 = (page: { width: number; height: number }): void => {
  expect(page.width).toBeCloseTo(A4.width, 1);
  expect(page.height).toBeCloseTo(A4.height, 1);
};

const read = (root: string, name: string) => readPdf(readFileSync(join(root, "output/pdf", name)));
const pdfFiles = (root: string): string[] =>
  existsSync(join(root, "output/pdf")) ? readdirSync(join(root, "output/pdf")) : [];

afterAll(() => {
  for (const root of copies.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("slidebreeze pdf on the showcase", () => {
  let root: string;
  beforeAll(() => {
    root = copy(SHOWCASE);
  });

  it("builds, then prints a vector PDF of 5 pages in output/pdf/showcase.pdf with --vector (S1, S2)", () => {
    const result = pdf(root, ["--vector"]);
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/^slidebreeze: wrote output\/showcase\.html \(\d+\.\d KB\)$/m);
    expect(result.stdout).toMatch(
      /^slidebreeze: wrote output\/pdf\/showcase\.pdf \(5 pages, \d+\.\d KB, \d+\.\d s\)$/m,
    );
    expect(existsSync(join(root, "output/showcase.html"))).toBe(true);
    const document = read(root, "showcase.pdf");
    expect(document.pages.map(({ width, height }) => ({ width, height }))).toEqual(
      TITLES.map(() => WIDE),
    );
    for (const [index, [id, title]] of TITLES.entries()) {
      expect(squash(document.pages[index]?.text ?? ""), id).toContain(squash(title));
    }
    expect(document.fonts).toEqual(
      expect.arrayContaining(["Fraunces-SemiBold", "Inter-Regular", "Inter-SemiBold"]),
    );
  }, 120_000);

  it("prints one page per step with --steps --vector, in order: 13 (S3)", () => {
    const result = pdf(root, ["--vector", "--steps"]);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(/wrote output\/pdf\/showcase-steps\.pdf \(13 pages, /);
    const pages = read(root, "showcase-steps.pdf").pages;
    const steps = [1, 4, 3, 4, 1];
    const expected = TITLES.flatMap(([, title], index) =>
      Array.from({ length: steps[index] as number }, () => squash(title)),
    );
    expect(
      pages.map((page) => expected.find((title) => squash(page.text).includes(title))),
    ).toEqual(expected);
    // Step 0 of `problem` hides its verdict; its last step shows it.
    expect(squash(pages[1]?.text ?? "")).not.toContain("Therehastobe");
    expect(squash(pages[4]?.text ?? "")).toContain("Therehastobe");
  }, 120_000);

  it("prints 5 A4 portrait notes pages with --notes --vector, each with its notes (S4)", () => {
    const result = pdf(root, ["--vector", "--notes"]);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(/wrote output\/pdf\/showcase-notes\.pdf \(5 pages, /);
    const pages = read(root, "showcase-notes.pdf").pages;
    expect(pages).toHaveLength(TITLES.length);
    for (const page of pages) expectA4(page);
    const notes = [
      "This deck is the SlideBreeze showcase",
      "Everyone has sat through a talk",
      "The numbers behind the motion.",
      "Each slide is a folder",
      "SlideBreeze is open source under the MIT license.",
    ];
    for (const [index, line] of notes.entries()) {
      expect(squash(pages[index]?.text ?? "")).toContain(squash(line));
      expect(squash(pages[index]?.text ?? "")).toContain(squash(TITLES[index]?.[1] ?? ""));
    }
  }, 120_000);

  it("prints only slides 2-3 with --vector --slides 2-3, under the same name (S5)", () => {
    const result = pdf(root, ["--vector", "--slides", "2-3"]);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(
      /wrote output\/pdf\/showcase\.pdf \(2 pages, .*\) with slides 2-3: problem, data$/m,
    );
    const pages = read(root, "showcase.pdf").pages;
    expect(pages).toHaveLength(2);
    expect(squash(pages[0]?.text ?? "")).toContain(squash(TITLES[1][1]));
    expect(squash(pages[1]?.text ?? "")).toContain(squash(TITLES[2][1]));
  }, 120_000);

  it("takes a list, also with --steps and --notes (S5, S7)", () => {
    const steps = pdf(root, ["--slides", "1,3", "--steps"]);
    expect(steps.status, steps.stderr).toBe(0);
    expect(steps.stdout).toMatch(
      /showcase-steps\.pdf \(4 pages, .*\) with slides 1, 3: intro, data/,
    );
    const notes = pdf(root, ["--notes", "--slides", "5"]);
    expect(notes.status, notes.stderr).toBe(0);
    expect(read(root, "showcase-notes.pdf").pages).toHaveLength(1);
  }, 120_000);

  it("defaults to vector: selectable text on every page, no screenshots (S6)", () => {
    const result = pdf(root);
    expect(result.status, result.stderr).toBe(0);
    const pages = read(root, "showcase.pdf").pages;
    expect(pages.map(({ width, height }) => ({ width, height }))).toEqual(TITLES.map(() => WIDE));
    pages.forEach((page, index) => {
      expect(squash(page.text)).toContain(squash(TITLES[index]?.[1] ?? ""));
      expect(page.images).not.toContainEqual({ width: 3840, height: 2160 });
    });
  }, 120_000);

  it("keeps --vector as an alias of the default (S6)", () => {
    const result = pdf(root, ["--vector", "--slides", "1"]);
    expect(result.status, result.stderr).toBe(0);
    const [page] = read(root, "showcase.pdf").pages;
    expect(squash(page?.text ?? "")).toContain(squash(TITLES[0][1]));
    expect(page?.images).not.toContainEqual({ width: 3840, height: 2160 });
  }, 120_000);

  it("prints screenshots at twice the size with --raster: no text, same pages (S6)", () => {
    const result = pdf(root, ["--raster"]);
    expect(result.status, result.stderr).toBe(0);
    const pages = read(root, "showcase.pdf").pages;
    expect(pages.map(({ width, height }) => ({ width, height }))).toEqual(TITLES.map(() => WIDE));
    for (const page of pages) {
      expect(page.text).toBe("");
      expect(page.images).toEqual([{ width: 3840, height: 2160 }]);
    }
    const notes = pdf(root, ["--raster", "--notes", "--slides", "1-2"]);
    expect(notes.status, notes.stderr).toBe(0);
    const sheets = read(root, "showcase-notes.pdf").pages;
    expect(sheets).toHaveLength(2);
    // The slide is a picture; the notes stay text.
    expect(squash(sheets[0]?.text ?? "")).not.toContain(squash(TITLES[0][1]));
    expect(squash(sheets[0]?.text ?? "")).toContain(
      squash("This deck is the SlideBreeze showcase"),
    );
    expect(sheets[0]?.images).toEqual([{ width: 3840, height: 2160 }]);
  }, 120_000);
});

describe("slidebreeze pdf refuses before writing anything", () => {
  let root: string;
  beforeAll(() => {
    root = copy(SHOWCASE);
  });

  const refuses = (args: string[], message: string) => {
    const result = pdf(root, args);
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toBe(`Error: ${message}\n`);
    expect(existsSync(join(root, "output"))).toBe(false);
  };

  it("a slide outside the presentation (S5)", () => {
    refuses(["--slides", "9"], "--slides 9: the presentation has 5 slides, numbered from 1 to 5.");
  });

  it("a range written backwards (S5)", () => {
    refuses(
      ["--slides", "4-2"],
      "--slides 4-2: a range goes from the lower slide to the higher one, like 2-4. The presentation has 5 slides.",
    );
  });

  it("--steps with --notes (S7)", () => {
    refuses(
      ["--steps", "--notes"],
      "--steps and --notes make different PDFs: choose one of them, and run pdf again for the other.",
    );
  });

  it("an unknown option", () => {
    const result = pdf(root, ["--pages", "2"]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("--pages");
    expect(existsSync(join(root, "output"))).toBe(false);
  });
});

describe("slidebreeze pdf on a deck with a link and notes", () => {
  let root: string;
  beforeAll(() => {
    root = copy(FIXTURE);
  });

  it("keeps the link with its address with --vector (S2)", () => {
    const result = pdf(root, ["--vector"]);
    expect(result.status, result.stderr).toBe(0);
    const document = read(root, "pdf.pdf");
    expect(document.pages[0]?.links).toEqual(["https://slidebreeze.com/docs"]);
    expect(document.pages[1]?.links).toEqual([]);
  }, 120_000);

  it("writes notes with their marks as text, an empty space without notes, and long notes on the next page (S4)", () => {
    const result = pdf(root, ["--vector", "--notes"]);
    expect(result.status, result.stderr).toBe(0);
    const document = read(root, "pdf-notes.pdf");
    const [link, quiet, long, ...rest] = document.pages.map((page) => squash(page.text));
    // Bold and italic are fonts, not asterisks; HTML in the YAML is shown as it is written.
    expect(link).toContain(squash("Say this first and that after."));
    expect(link).toContain("<b>NotHTML</b>staysastext.");
    expect(link).not.toContain("*");
    expect(document.fonts).toEqual(expect.arrayContaining(["Inter-Bold", "Inter-Italic"]));
    expect(quiet).toBe(squash("A slide without notes"));
    // The slide once, then its notes go on without it.
    expect(long).toContain(squash("Notes that need two pages"));
    expect(long).toContain(squash("Line 1 of the long notes"));
    expect(rest.length).toBeGreaterThan(0);
    expect(rest.join("")).not.toContain(squash("Notes that need two pages"));
    expect(rest.at(-1)).toContain(squash("The last line of the long notes."));
    for (const page of document.pages) expectA4(page);
  }, 120_000);
});

describe("slidebreeze pdf fails without a PDF", () => {
  it("when the build fails, with the same message as build (S1)", () => {
    const root = copy(FIXTURE);
    writeFileSync(join(root, "slides/01-link/slide.tsx"), "export default <div>;\n");
    const build = runBin(["build"], { cwd: root });
    const result = pdf(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toBe(build.stderr);
    expect(result.stderr).toContain("slides/01-link/slide.tsx:1:21");
    expect(existsSync(join(root, "output"))).toBe(false);
  }, 120_000);

  it("when a slide module throws before the player mounts (S1)", () => {
    const root = copy(FIXTURE);
    writeFileSync(
      join(root, "slides/02-quiet/slide.tsx"),
      'import { defineSlide } from "slidebreeze";\nthrow new Error("Top-level slide failure");\nexport default defineSlide(({ text }) => <h1>{text.title}</h1>);\n',
    );
    const result = pdf(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Uncaught Error: Top-level slide failure");
    expect(result.stderr).toContain("Hint: run `slidebreeze check`");
    expect(result.stderr).not.toMatch(/^\\s+at /m);
    expect(pdfFiles(root)).toEqual([]);
  }, 15_000);

  it("when a slide throws while it is drawn, naming its file (S1)", () => {
    const root = copy(FIXTURE);
    writeFileSync(
      join(root, "slides/02-quiet/slide.tsx"),
      'import { defineSlide } from "slidebreeze";\n\nexport default defineSlide(() => {\n  throw new Error("The quiet slide broke");\n});\n',
    );
    const result = pdf(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "The presentation failed while it was printed, so no PDF was written:\n  slides/02-quiet/slide.tsx: The quiet slide broke",
    );
    expect(result.stderr).toContain("Hint: run `slidebreeze check`");
    expect(result.stderr).not.toMatch(/^\s+at /m);
    expect(pdfFiles(root)).toEqual([]);
  }, 120_000);

  it("when the page asks for anything but its own file, which is blocked (S8)", () => {
    const root = copy(FIXTURE);
    // Built at run time, so the build cannot see it: the page tries to load an image from the web.
    writeFileSync(
      join(root, "slides/02-quiet/slide.tsx"),
      'import { defineSlide } from "slidebreeze";\n\nexport default defineSlide(({ text }) => {\n  const image = new Image();\n  image.src = "https://" + location.protocol.replace("file:", "example.com") + "/pixel.png";\n  return <h1>{text.title}</h1>;\n});\n',
    );
    const result = pdf(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "The page asked for https://example.com/pixel.png, which pdf blocked: the final HTML must make no requests (spec §13).",
    );
    expect(pdfFiles(root)).toEqual([]);
  }, 120_000);
});

describe("slidebreeze pdf with generated section covers", () => {
  it("counts covers in selection bounds and maps notes to the reordered authored slides", () => {
    const root = copy(FIXTURE);
    const file = join(root, "presentation.json");
    const data = JSON.parse(readFileSync(file, "utf8"));
    data.sections = [
      { title: "Quiet chapter", slides: ["quiet"] },
      { title: "Other chapter", slides: ["long", "link"] },
    ];
    writeFileSync(file, JSON.stringify(data));
    const linkText = join(root, "slides/01-link/text.yaml");
    writeFileSync(
      linkText,
      readFileSync(linkText, "utf8").replace(/notes:[\s\S]*$/, "notes: Link note\n"),
    );
    const quietText = join(root, "slides/02-quiet/text.yaml");
    writeFileSync(quietText, `${readFileSync(quietText, "utf8")}\nnotes: Quiet note\n`);
    const result = pdf(root, ["--notes", "--vector", "--slides", "1,2,5"]);
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("with slides 1-2, 5: section-1, quiet, link");
    const pages = read(root, "pdf-notes.pdf").pages;
    expect(pages).toHaveLength(3);
    expect(squash(pages[0]?.text ?? "")).toContain("Quietchapter");
    expect(squash(pages[0]?.text ?? "")).not.toContain("Quietnote");
    expect(squash(pages[1]?.text ?? "")).toContain("Quietnote");
    expect(squash(pages[2]?.text ?? "")).toContain("Linknote");
  }, 120_000);
});

describe("slidebreeze pdf --help", () => {
  it("explains the command and its options (S1)", () => {
    const result = runBin(["pdf", "--help"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("slidebreeze pdf [folder]");
    for (const option of ["--steps", "--notes", "--slides <list>", "--raster", "--vector"]) {
      expect(result.stdout).toContain(option);
    }
  });

  it("is listed among the commands", () => {
    const result = runBin(["--help"]);
    expect(result.stdout).toMatch(/^\s+pdf \[folder\]/m);
  });
});
