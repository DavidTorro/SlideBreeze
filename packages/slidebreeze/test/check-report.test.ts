// @vitest-environment node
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
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createReport, formatReport } from "../src/cli/report.ts";
import { SHOWCASE, slide, writeProject } from "./check-helpers.ts";
import { runBin } from "./cli-helpers.ts";

const SHOWCASE_SHOTS = [
  "closing@0.png",
  "data@0.png",
  "data@1.png",
  "data@2.png",
  "demo@0.png",
  "demo@1.png",
  "demo@2.png",
  "demo@3.png",
  "intro@0.png",
  "problem@0.png",
  "problem@1.png",
  "problem@2.png",
  "problem@3.png",
];

describe("check screenshots", () => {
  let root: string;

  beforeAll(() => {
    // A copy, so the run never touches the showcase's own folders.
    root = realpathSync(mkdtempSync(join(tmpdir(), "slidebreeze-check-shots-")));
    cpSync(SHOWCASE, root, {
      recursive: true,
      filter: (path) =>
        !/[\\/](?:\.slidebreeze|output|node_modules|tests|test-results|tsconfig\.json)$/.test(path),
    });
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("writes one per slide and step, and none left over from an earlier run", () => {
    const dir = join(root, ".slidebreeze/check");
    const first = runBin(["check", "--json"], { cwd: root });
    expect(first.status, first.stderr).toBe(0);
    expect(readdirSync(dir).sort()).toEqual(SHOWCASE_SHOTS);
    const report = JSON.parse(first.stdout);
    expect(report.screenshots).toHaveLength(13);
    expect(report.screenshots).toContain(".slidebreeze/check/problem@3.png");

    rmSync(join(dir, "data@2.png"));
    const only = runBin(["check", "--slide", "data", "--json"], { cwd: root });
    expect(only.status, only.stderr).toBe(0);
    expect(JSON.parse(only.stdout).screenshots).toEqual([
      ".slidebreeze/check/data@0.png",
      ".slidebreeze/check/data@1.png",
      ".slidebreeze/check/data@2.png",
    ]);
    // The other slides keep theirs.
    expect(readdirSync(dir).sort()).toEqual(SHOWCASE_SHOTS);
  }, 120_000);

  it("suggests the slide id when --slide has a typo", () => {
    const result = runBin(["check", "--slide", "dta"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Did you mean `data`?");
    expect(existsSync(join(root, ".slidebreeze/check/dta@0.png"))).toBe(false);
  });
});

it("waits through a startup reload before reporting every slide step", () => {
  const root = writeProject([
    slide(
      "startup",
      "<section><h1>{text.title}</h1><p step={1}>{text.detail}</p></section>",
      "title: Ready after reload\ndetail: Second step\n",
    ),
  ]);
  const file = join(root, "slides/startup/slide.tsx");
  writeFileSync(
    file,
    `
if (!sessionStorage.getItem("startup-reloaded")) {
  sessionStorage.setItem("startup-reloaded", "yes");
  Object.defineProperty(document.fonts, "ready", { value: new Promise(() => {}) });
  const reload = () => setTimeout(() => location.reload(), 50);
  if (document.readyState === "complete") reload();
  else addEventListener("load", reload, { once: true });
}
${readFileSync(file, "utf8")}`,
  );
  const result = runBin(["check", "--json"], { cwd: root });
  expect(result.status, result.stderr).toBe(0);
  expect(result.stderr).toBe("");
  const report = JSON.parse(result.stdout);
  expect(report).toMatchObject({ ok: true, errors: 0, warnings: 0 });
  expect(report.screenshots).toEqual([
    ".slidebreeze/check/startup@0.png",
    ".slidebreeze/check/startup@1.png",
  ]);
  expect(readdirSync(join(root, ".slidebreeze/check")).sort()).toEqual([
    "startup@0.png",
    "startup@1.png",
  ]);
}, 60_000);

describe("check report", () => {
  let root: string;

  beforeAll(() => {
    root = writeProject([
      slide("quiet", "  <h1>{text.title}</h1>", "title: Quiet\n"),
      slide(
        "noisy",
        // Logs once the slide is on screen, as code that runs while it plays would.
        `  <section>
    <h1>{text.title}</h1>
    <img
      src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
      alt=""
      onLoad={(event) =>
        new IntersectionObserver(([entry]) => {
          if (!entry.isIntersecting) return;
          console.warn("almost");
          console.error("broken");
        }).observe(event.target)
      }
    />
  </section>`,
        "title: Noisy\n",
      ),
    ]);
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("exits with 1 on an error, and the JSON has every issue with its slide and step", () => {
    const result = runBin(["check", "--json"], { cwd: root });
    expect(result.status, result.stderr).toBe(1);
    const report = JSON.parse(result.stdout);
    expect(report).toMatchObject({ ok: false, errors: 1, warnings: 1 });
    expect(report.issues).toEqual([
      expect.objectContaining({
        severity: "error",
        rule: "console-error",
        file: "slides/noisy/slide.tsx",
        slide: "noisy",
        step: 0,
        message: "console.error: broken",
      }),
      expect.objectContaining({
        severity: "warning",
        rule: "console-warning",
        file: "slides/noisy/slide.tsx",
        slide: "noisy",
        step: 0,
        message: "console.warn: almost",
      }),
    ]);
  }, 60_000);

  it("prints readable text by default, with the count at the end", () => {
    const result = runBin(["check"], { cwd: root });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("error slides/noisy/slide.tsx");
    expect(result.stdout).toContain("[console-error]");
    expect(result.stdout).toContain("1 error, 1 warning");
    expect(result.stdout).toContain("screenshots in .slidebreeze/check/");
  }, 60_000);
});

describe("formatReport", () => {
  it("shows file:line:column, the key, the slide and step, the message and the hint", () => {
    const report = createReport([
      {
        severity: "warning",
        rule: "contrast",
        file: "slides/01-intro/text.yaml",
        line: 2,
        column: 7,
        key: "title",
        slide: "intro",
        step: 1,
        message: "Low contrast.",
        hint: "Use a darker color.",
      },
    ]);
    expect(report).toMatchObject({ ok: true, errors: 0, warnings: 1 });
    expect(formatReport(report)).toBe(
      [
        "warning slides/01-intro/text.yaml:2:7 [contrast]",
        "  Low contrast.",
        "  key: title",
        "  step: intro@1",
        "  hint: Use a darker color.",
        "",
        "0 errors, 1 warning.",
        "",
      ].join("\n"),
    );
  });
});
