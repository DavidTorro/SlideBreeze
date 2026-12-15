// @vitest-environment node
import { describe, expect, it } from "vitest";
import { issuesOf } from "./validate-helpers.ts";

/** A clean slide whose section has these attributes. */
const slide = (
  attributes: string,
  extra = "",
): string => `import { defineSlide } from "slidebreeze";
${extra}
export default defineSlide(({ text }) => (
  <section ${attributes}>
    <h1>{text.title}</h1>
  </section>
));
`;

const only = (rule: string, files: Record<string, string>) =>
  issuesOf(files).filter((issue) => issue.rule === rule);

describe("validate: viewport units (validate.md S6)", () => {
  it("reports vh in a class, with file and line", () => {
    expect(only("vw-vh", { "slides/02-data/slide.tsx": slide('class="h-[50vh] p-8"') })).toEqual([
      {
        severity: "error",
        rule: "vw-vh",
        file: "slides/02-data/slide.tsx",
        line: 4,
        column: 19,
        slide: "data",
        message: "`h-[50vh]` measures the browser window (vw, vh), not the canvas.",
        hint: "Use pixels or Tailwind sizes (h-full, h-[540px]): the canvas is always 1920×1080 and 1 rem is 32 px (spec §9).",
      },
    ]);
  });

  it("reports the utilities that measure the viewport and units in variables", () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: slide code under test, not a template.
    const tsx = slide("class={`${WIDE} min-h-screen`}", 'const WIDE = "w-[100dvw]";\n');
    expect(
      only("vw-vh", { "slides/02-data/slide.tsx": tsx }).map((issue) => [
        issue.line,
        issue.message,
      ]),
    ).toEqual([
      [2, "`w-[100dvw]` measures the browser window (vw, vh), not the canvas."],
      [5, "`min-h-screen` measures the browser window (vw, vh), not the canvas."],
    ]);
  });

  it("reports vw in a style of slide.tsx", () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: slide code under test, not a template.
    const tsx = slide('style={{ width: "50vw", height: `${size}svh` }}');
    expect(
      only("vw-vh", { "slides/02-data/slide.tsx": tsx }).map((issue) => issue.message),
    ).toEqual([
      'The style "50vw" measures the browser window (vw, vh), not the canvas.',
      'The style "svh" measures the browser window (vw, vh), not the canvas.',
    ]);
  });

  it("reports vh in style.css and global.css, with line and column", () => {
    const issues = only("vw-vh", {
      "slides/02-data/style.css": ".card {\n  height: calc(100vh - 20px);\n}\n",
      "styles/global.css": ".wide { width: 100vw; }\n",
    });
    expect(issues.map((issue) => [issue.file, issue.line, issue.column, issue.message])).toEqual([
      [
        "slides/02-data/style.css",
        2,
        3,
        "`height: calc(100vh - 20px)` measures the browser window (vw, vh), not the canvas.",
      ],
      [
        "styles/global.css",
        1,
        9,
        "`width: 100vw` measures the browser window (vw, vh), not the canvas.",
      ],
    ]);
  });

  it("accepts pixels, percentages and words that only look like units", () => {
    const tsx = slide(
      'class="h-full w-[1600px] text-[40px] grid-cols-[1fr_2fr]" data-view="overview"',
    );
    expect(only("vw-vh", { "slides/02-data/slide.tsx": tsx })).toEqual([]);
  });
});

describe("validate: variants that depend on the device (validate.md S6)", () => {
  it("warns about screen, dark and arbitrary size variants", () => {
    const tsx = slide(
      'class="p-8 md:p-4 max-lg:hidden dark:bg-black min-[800px]:flex motion-safe:animate-spin"',
    );
    expect(
      only("device-variant", { "slides/02-data/slide.tsx": tsx }).map((issue) => issue.message),
    ).toEqual([
      "`md:p-4`: the `md:` variant depends on the device and generates no CSS, so it does nothing.",
      "`max-lg:hidden`: the `max-lg:` variant depends on the device and generates no CSS, so it does nothing.",
      "`dark:bg-black`: the `dark:` variant depends on the device and generates no CSS, so it does nothing.",
      "`min-[800px]:flex`: the `min-[800px]:` variant depends on the size of the window, not of the canvas.",
    ]);
  });

  it("accepts dark: when theme.dark exists, and still warns about screen variants", () => {
    const tsx = slide('class="md:p-4 dark:bg-black"');
    const presentation = JSON.stringify({
      id: "talk",
      title: "Talk",
      lang: "es",
      theme: { colors: { bg: "#14141F" }, dark: { colors: { bg: "#000000" } } },
      slides: [
        { id: "intro", dir: "slides/01-intro" },
        { id: "data", dir: "slides/02-data" },
      ],
    });
    expect(
      only("device-variant", {
        "presentation.json": presentation,
        "slides/02-data/slide.tsx": tsx,
      }).map((issue) => issue.message),
    ).toEqual([
      "`md:p-4`: the `md:` variant depends on the device and generates no CSS, so it does nothing.",
    ]);
  });

  it("does not read URLs or colons inside brackets as variants", () => {
    const tsx = slide('class="bg-[url(https://example.com/a.png)] [mask-type:luminance]"');
    expect(only("device-variant", { "slides/02-data/slide.tsx": tsx })).toEqual([]);
  });

  it("warns about media queries on the window in style.css", () => {
    const [issue] = only("media-query", {
      "slides/02-data/style.css":
        "@media (min-width: 800px) {\n  .card { padding: 0; }\n}\n@media (prefers-reduced-motion: reduce) { .card { transition: none; } }\n",
    });
    expect(issue).toMatchObject({
      severity: "warning",
      file: "slides/02-data/style.css",
      line: 1,
      column: 1,
    });
    expect(issue?.message).toBe(
      "`@media (min-width: 800px)` depends on the window or the device, not on the canvas.",
    );
  });
});

describe("validate: colors written by hand in several slides (validate.md S6)", () => {
  it("warns in each slide that writes the same color", () => {
    const issues = only("repeated-color", {
      "slides/01-intro/slide.tsx": slide('class="text-[#5dcaa5]"'),
      "slides/02-data/style.css": ".card {\n  color: #5DCAA5;\n}\n",
    });
    expect(issues).toEqual([
      expect.objectContaining({
        severity: "warning",
        file: "slides/01-intro/slide.tsx",
        line: 4,
        slide: "intro",
        message: "The color `#5dcaa5` is written by hand in 2 slides (intro, data).",
        hint: "It is `accent` of the theme: use text-accent, bg-accent… or var(--color-accent) (spec §12).",
      }),
      expect.objectContaining({
        file: "slides/02-data/style.css",
        line: 2,
        column: 3,
        slide: "data",
        message: "The color `#5DCAA5` is written by hand in 2 slides (intro, data).",
      }),
    ]);
  });

  it("proposes a theme color for one that is not in the theme, and ignores one slide", () => {
    const repeated = only("repeated-color", {
      "slides/01-intro/slide.tsx": slide('class="bg-[#123]"'),
      "slides/02-data/slide.tsx": slide('style={{ color: "#112233" }}'),
    });
    expect(repeated.map((issue) => issue.hint)).toEqual([
      "Add it to theme.colors in presentation.json and use its classes (text-<name>, bg-<name>…) or var(--color-<name>) (spec §12).",
      "Add it to theme.colors in presentation.json and use its classes (text-<name>, bg-<name>…) or var(--color-<name>) (spec §12).",
    ]);
    const single = only("repeated-color", {
      "slides/01-intro/slide.tsx": slide('class="bg-[#123] text-[#123]"'),
    });
    expect(single).toEqual([]);
  });
});
