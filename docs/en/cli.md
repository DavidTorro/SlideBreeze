# CLI reference

The `slidebreeze` command comes with the `slidebreeze` package. Inside a presentation project, run it
with `pnpm slidebreeze <command>` or from the scripts of the project's `package.json`:

```json
{
  "scripts": {
    "dev": "slidebreeze dev",
    "build": "slidebreeze build",
    "validate": "slidebreeze validate",
    "pdf": "slidebreeze pdf"
  }
}
```

A project needs only `presentation.json` and its slides: no `vite.config.ts`, no Vite or Tailwind
to install.

| Command                                | What it does                                                   |
| -------------------------------------- | -------------------------------------------------------------- |
| `slidebreeze dev [folder]`             | Live preview that updates on save; errors show on their slide  |
| `slidebreeze build [folder]`           | Builds `output/<id>.html`, one self-contained file             |
| `slidebreeze add slide <name>`         | Creates a slide folder with base files and adds it to the deck |
| `slidebreeze validate [folder]`        | Reviews the presentation without a browser, in under a second  |
| `slidebreeze check [folder]`           | Renders every slide in every step, screenshots and measures it |
| `slidebreeze pdf [folder]`             | Builds the HTML and prints it to a PDF in `output/pdf/`        |
| `slidebreeze outline [folder]`         | Reviews the optional editorial plan in `outline.yaml`          |
| `slidebreeze add image <slide> <path>` | Copies an image and registers its YAML object                  |
| `slidebreeze inspect <slide-or-image>` | Opens the local image coordinate inspector                     |
| `slidebreeze thumbnail [folder]`       | Exports PNG previews after validate and check pass             |

## Common behavior

- **Which project.** `dev`, `build`, `validate`, `check`, `pdf`, `outline` and `thumbnail` work on the current folder or on the
  folder you pass: `slidebreeze build talks/q3`. `add slide`, `add image` and slide-mode `inspect` work on the current folder. Without a
  `presentation.json` there, the command says so and suggests `pnpm create slidebreeze`.
- **Help and version.** `slidebreeze --help` lists the commands, `slidebreeze <command> --help`
  shows the options of one, and `slidebreeze --version` prints the version.
- **Errors.** A problem is printed as a message that names the file and says what to do, without a
  stack trace, and the command exits with code 1. A mistyped command gets a suggestion:
  `slidebreeze biuld` → "Did you mean `build`?". Success exits with code 0.
- **Node.** Node 22.18 or later.

## `slidebreeze dev [folder]`

Starts the preview and prints its address. Saving a file updates the page.
Changes to `presentation.json` (including theme colors) and adding, editing or deleting
`styles/global.css` regenerate the preview without restarting the server, on Windows, macOS and Linux.
Project folders reached through filesystem aliases are matched to their real paths when handling saves.

| Option          | Meaning                                                                          |
| --------------- | -------------------------------------------------------------------------------- |
| `--port <port>` | Port to listen on. Default: 5173, or the next free one. `0` takes any free port. |
| `--open`        | Opens the presentation in the browser.                                           |

It also writes the types of every `text.yaml` in `.slidebreeze/types/` when it starts and each time
a `text.yaml` is saved, so the editor can autocomplete `text.` in `slide.tsx`.

### Errors in `dev`

There is always one place to look: the presentation itself.

- **A slide that does not compile** (`slide.tsx` with a syntax error, a `text.yaml` that cannot be
  read, an image that does not exist, a `style.css` with an error) shows its error **in place of that
  slide**: `file:line:column`, the message, the lines of code around it and a hint when there is
  one. The other slides keep working, and you can navigate to them.

  ```text
  slides/02-data/text.yaml:4:8: Image not found: `images/chart.png` (key `photo`). Check the path, which starts at the slide folder, or add the image.

    2 | subtitle: Last quarter
    3 | notes: Talk about growth.
  > 4 | photo: images/chart.png
      |        ^
  ```

- **Errors while drawing** (a text the slide uses that is not in `text.yaml`, a wrong `step` or
  `animate`) also show in place of the slide.
- **Errors of the whole presentation** (`presentation.json`, the theme, `styles/global.css`) show
  over the canvas, with the same look.
- **Saving the fix** removes the error. A slide comes back without reloading the page; a fix to the
  whole presentation reloads it.
- **The terminal** of `dev` prints the same message, so an AI agent that started `dev` can read it.

None of this ends up in the final HTML: with errors, `build` writes no file.

## `slidebreeze build [folder]`

Builds the presentation into `output/<id>.html`, where `<id>` is the `id` of `presentation.json`,
and prints its path and size:

```text
slidebreeze: wrote output/my-talk.html (207.4 KB)
```

The file has the runtime, the slides, the styles, the images, the fonts and the videos inside, and
opens offline: it makes no network requests. On the way, `build`:

- **Optimizes images.** Each image that reaches the file (paths in `text.yaml`, imports in
  `slide.tsx`, `url()` in a CSS file) is reduced to 3840 px on its longer side at most (twice the
  canvas, sharp on a 4K screen) and turned into WebP when that weighs less, keeping its
  transparency. SVG and animated GIF stay as they are. `dev` shows the original files.
- **Downloads theme fonts.** A font of `theme.fonts` without files in `assets/fonts/` is downloaded
  once from Google Fonts into `assets/fonts/` (weights 400, 600, 700 and italic 400, one file per
  language subset, like `Fraunces-600.latin-ext.woff2`) with its license (`OFL-Fraunces.txt`).
  `dev` does it too. Commit those files: the next builds need no connection.
- **Cuts fonts down** to the languages the deck uses: it reads every text of every `text.yaml`
  (notes included) and keeps only the subsets of each font those characters need (`latin`,
  `latin-ext`, `cyrillic`…), plus the digits and signs of `count`. A deck in English does not carry
  the `latin-ext` part of Inter.
- **Downloads remote files.** A remote image in `text.yaml` (`photo: https://…/photo.jpg`), in a
  `src` of `slide.tsx` or in a CSS `url()` is downloaded, checked (it must really be an image or a
  font, 25 MB at most) and inlined. Downloads are kept in `.slidebreeze/cache/`, so the next build
  works offline.
- **Inlines videos.** A `.mp4` or `.webm` path in `text.yaml` (from the slide folder, like images)
  or a video imported in `slide.tsx` goes into the file as it is.

Links (`<a href="https://…">`) are allowed: they load nothing until someone clicks, and clicking a
link opens it without changing the slide.

Options:

- `--no-index` removes the overview (key H).
- `--no-toggle` removes the dark/light button and the T key of decks with `theme.dark`
  ([themes](themes.md)); the deck stays in its base theme.

### Warnings

Warnings do not stop the build: the file is written and the exit code is 0.

- **Size.** From 25 MB on, `build` lists what weighs most, heaviest first:

  ```text
  slidebreeze: warning: The final HTML weighs 31.4 MB, over 25 MB: it can be slow to send and to open. What weighs most:
    29.8 MB  image  slides/03-data/images/scan.png
     1.2 MB  video  slides/04-demo/demo.mp4
     0.2 MB  code
  Hint: use smaller or fewer images, and short looping clips for video (spec §13).
  ```

- **Long video.** A video longer than 30 s (or, when its length cannot be read, heavier than 5 MB):
  short looping clips are recommended.

### Errors

Any error stops the build with the message and exit code 1, and no file is written:

- an error in `presentation.json`, a `text.yaml`, a `style.css` or `styles/global.css`, or a slide
  that does not compile;
- a theme font that has no files and cannot be downloaded (offline, or a name Google Fonts does not
  have): the message says which file to add by hand to `assets/fonts/`;
- a remote file that cannot be downloaded or is not what it claims (a web page named `.png`): the
  message names the file, the line, the key of `text.yaml` and the address;
- an `@import` of a stylesheet on the internet, such as Google Fonts' CSS: put the font in
  `theme.fonts` instead, or copy the file into the project;
- a video on the internet in `text.yaml`: save a short clip in the slide folder;
- any address left in the final file that the browser would load by itself: the message says where
  it is written.

## `slidebreeze add slide <name>`

Creates a slide and adds it to the presentation:

```bash
pnpm slidebreeze add slide data
pnpm slidebreeze add slide data --after intro
```

- `<name>` is the `id` of the new slide: letters, digits, `-` and `_`, starting with a letter or a
  digit. It cannot repeat the id of another slide.
- It creates `slides/NN-<name>/`, where `NN` is the next two-digit number after the folders already
  in `slides/`. The folder has a base `slide.tsx` and `text.yaml`: a title that comes from the YAML
  (the code has no text of its own) and `notes` for the speaker.
- It adds the slide at the end of `slides` in `presentation.json`, or right after another slide with
  `--after <id>`, without touching the others. The order of the presentation is always the order of
  `presentation.json`, not the folder names.
- It writes the types of the new `text.yaml`. With `dev` running, the new slide appears without a
  restart.
- A wrong name, a repeated id, an unknown `--after` slide or a broken `presentation.json` is an
  error, and nothing is changed.

## `slidebreeze validate [folder]`

Reviews the presentation without a browser and without starting a server: it reads the files and
parses them, so it takes well under a second. It is the first step of the loop an AI agent follows:
write → `validate` → `check` → fix.

```bash
pnpm slidebreeze validate
pnpm slidebreeze validate --slide intro --json
```

| Option         | Meaning                                            |
| -------------- | -------------------------------------------------- |
| `--slide <id>` | Reports only this slide (and `presentation.json`). |
| `--json`       | Prints the report as one JSON object, for agents.  |

It also writes the types of every `text.yaml` that can be read in `.slidebreeze/types/`, as `dev`
does, even when it finds problems. Run it before `tsc` in a fresh clone or in CI.

### The report

By default, readable text, with colors in a terminal (set `NO_COLOR=1` to turn them off). Each
problem has its severity, `file:line:column`, the rule, the message, the YAML key when there is one
and a hint; the last line counts them.

```text
error slides/02-data/slide.tsx:6:9 [missing-key]
  Missing text `subtitle` in slides/02-data/text.yaml.
  key: subtitle
  hint: Add it to the YAML or remove it from slide.tsx.

warning slides/02-data/text.yaml:2:8 [unused-key]
  `extra` is in slides/02-data/text.yaml but slide.tsx does not use it.
  key: extra
  hint: Use it in the design or remove it from the YAML (`notes` is the place for speaker notes).

1 error, 1 warning.
```

With `--json`, one object: `{ ok, errors, warnings, issues }`. Each issue is
`{ severity, rule, file, line?, column?, key?, slide?, message, hint? }`: `severity` is `"error"` or
`"warning"`, `rule` is one of the short names below, `line` and `column` count from 1. `check` uses
the same format.

Errors end with exit code 1; warnings alone, with 0.

### Rules

| Rule              | Severity | What it finds                                                                                                                                                                                                |
| ----------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `manifest`        | error    | `presentation.json`: schema, repeated ids, folders that do not exist or lack `slide.tsx`/`text.yaml`                                                                                                         |
| `syntax`          | error    | A code file of a slide folder that does not parse                                                                                                                                                            |
| `yaml-syntax`     | error    | A `text.yaml` that cannot be read                                                                                                                                                                            |
| `missing-key`     | error    | A text the design reads that `text.yaml` lacks (`text.title`, `text.a.b`, items of a list)                                                                                                                   |
| `unused-key`      | warning  | A key of `text.yaml` the design never reads (`notes` is fine)                                                                                                                                                |
| `literal-text`    | warning  | Text written in the code instead of `text.yaml` (JSX text, `alt`, `title`, `aria-label`…)                                                                                                                    |
| `missing-file`    | error    | An image path of `text.yaml` that does not exist                                                                                                                                                             |
| `graphic-alt`     | warning  | SVG/canvas or explicit image-role content without a statically provable text alternative; decorative, labelled and unknowable dynamic cases are excluded. See [graphic diagnostics](graphics-validation.md). |
| `img-alt`         | error    | An `<img>` without `alt`; use `alt=""` only for decorative images, otherwise describe it in `text.yaml`                                                                                                      |
| `tabindex`        | warning  | A literal `tabindex` greater than 0, which disrupts normal keyboard order                                                                                                                                    |
| `count-number`    | error    | A `count` value that cannot be read as a number with the `lang` of the presentation                                                                                                                          |
| `css-scope`       | error    | `html`, `body` or `:root` in a `style.css` or `styles/global.css`                                                                                                                                            |
| `css-theme`       | error    | `@theme` in those files: the theme lives in `presentation.json`                                                                                                                                              |
| `css-syntax`      | error    | CSS that cannot be read                                                                                                                                                                                      |
| `vw-vh`           | error    | Viewport units (`vw`, `vh`, `dvh`…) or `h-screen`-like classes: the canvas is always 1920×1080                                                                                                               |
| `device-variant`  | warning  | `sm:`…`2xl:`, `max-md:`, `dark:` (they do nothing) and `min-[800px]:` (they follow the window)                                                                                                               |
| `media-query`     | warning  | `@media` on the window or the device in CSS (`prefers-reduced-motion` and `print` are fine)                                                                                                                  |
| `repeated-color`  | warning  | A hex color written by hand in several slides: put it in `theme.colors`                                                                                                                                      |
| `external-link`   | warning  | `<a href="https://…">`: allowed, but it needs internet when clicked                                                                                                                                          |
| `remote-resource` | warning  | An image or `url()` from the internet: the build downloads and embeds it; prefer a local copy                                                                                                                |
| `remote-import`   | error    | A remote `@import` in CSS: put the font in `theme.fonts` or copy the file                                                                                                                                    |

A text read with a key that only exists when the code runs (`text[key]`) is not checked. Type errors
are for the editor and `tsc`; what needs a browser (text that overflows, contrast) is for `check`.

## `slidebreeze check [folder]`

On a cold installed project, Vite may reload the preview while discovering dependencies. `check`
waits for the mounted presentation and its fonts across that startup navigation before measuring
or taking screenshots; a real page error still fails the check. The already-bundled SDK stays out
of dependency prebundling, while Vite can still optimize your own CommonJS dependencies.

Looks at the presentation the way the audience will see it. It opens it in a headless Chromium at
1920×1080, shows every slide in every step, from step 0 (nothing revealed) to the last, each in its
final state with the animations finished, saves a screenshot of each and measures visual problems.
It is the second half of the loop an AI agent follows to fix its own slides: write → `check` → read
the report and look at the screenshots → fix → repeat.

| Option         | Meaning                                                 |
| -------------- | ------------------------------------------------------- |
| `--slide <id>` | Checks only that slide (faster after editing just one). |
| `--json`       | Prints the report as one JSON object, for AI agents.    |

- It starts the same server as `dev` inside its own process and writes nothing to `output/`.
- Nothing leaves your computer: every request to anything but that local server is blocked.
- **Exit code:** 1 when there is at least one error; warnings alone exit with 0.

### Screenshots

One per slide and step, in `.slidebreeze/check/<slide>@<step>.png` (`intro@0.png`,
`problem@3.png`), at 1920×1080. Each run first deletes the screenshots of the slides it checks, so
there is never an old one left over; with `--slide`, the screenshots of the other slides stay.

### What it reports

| Rule                 | Severity      | When                                                                                                                                                                                                             |
| -------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text-off-canvas`    | error         | Visible text goes past the 1920×1080 canvas.                                                                                                                                                                     |
| `text-overflow`      | error         | Visible text goes past a box that cuts it off (`overflow` other than `visible`), or past a box that holds it in its flow and cannot grow (a fixed size). Positioned or moved text may leave the boxes around it. |
| `contrast`           | error/warning | Text below WCAG AA: 4.5:1, or 3:1 for large text (48 px, or 37 px bold, on the 1920 canvas). Error over a plain background, warning over an image or a gradient.                                                 |
| `image-not-loaded`   | error         | An image that does not load: an `<img>`, or a CSS `url()`.                                                                                                                                                       |
| `slide-error`        | error         | A slide shows its error box instead of its design (the errors of `dev`).                                                                                                                                         |
| `presentation-error` | error         | The whole presentation shows an error (`presentation.json`, the theme, `styles/global.css`). Nothing else is checked until it is fixed.                                                                          |
| `console-error`      | error         | The page logs `console.error`.                                                                                                                                                                                   |
| `uncaught-error`     | error         | The page throws an exception nobody catches.                                                                                                                                                                     |
| `slide-title`        | warning       | At its last step the slide has no visible or screen-reader-accessible `h1`–`h6` heading. Error screens are reported by `slide-error` instead.                                                                    |
| `console-warning`    | warning       | The page logs `console.warn`.                                                                                                                                                                                    |
| `remote-resource`    | warning       | An image or file on the internet. `check` blocks it, so it is missing from the screenshots; the build embeds it.                                                                                                 |

- Text is measured only once it is visible: a step not yet revealed, or text with no opacity, is
  left out. The tolerance is 1 px. Text only for screen readers (`sr-only`) is not measured.
- Contrast is measured on the screenshot itself, against the pixels under the text, so it also works
  over images and gradients. Over a background that changes, it takes the ratio that 90% of those
  pixels reach.
- Each problem names the file, the `text.yaml` key when the text or the image comes from one, the
  slide and the step where it first appears, and a hint. Text written in `slide.tsx` is reported in
  `slide.tsx`.

```text
error slides/01-intro/text.yaml:2:8 [text-overflow]
  "Slides that breathe, even with a much longer title" is cut off by its box <div.h-[200px].overflow-hidden> by 96 px.
  key: title
  step: intro@0
  hint: Shorten the text in text.yaml, or give its box more room in slide.tsx (a larger or automatic size, a smaller font).

1 error, 0 warnings.
13 screenshots in .slidebreeze/check/ (<slide>@<step>.png): open them to see each step.
```

### `--json`

One JSON object on stdout, and nothing else (notices go to stderr):

```json
{
  "ok": false,
  "errors": 1,
  "warnings": 0,
  "issues": [
    {
      "severity": "error",
      "rule": "text-overflow",
      "file": "slides/01-intro/text.yaml",
      "line": 2,
      "column": 8,
      "key": "title",
      "slide": "intro",
      "step": 0,
      "message": "\"Slides that breathe, even with a much longer title\" is cut off by its box <div.h-[200px].overflow-hidden> by 96 px.",
      "hint": "Shorten the text in text.yaml, or give its box more room in slide.tsx (a larger or automatic size, a smaller font)."
    }
  ],
  "screenshots": [".slidebreeze/check/intro@0.png", "…"]
}
```

The report has the same format as `validate`, plus the step: `line` and `column` count from 1. `line`, `column`, `key`, `slide`, `step` and `hint` appear
only when they apply. `screenshots` lists every screenshot of the run, relative to the project.

### Chromium

`check` and `pdf` need Chromium; `dev` and `build` never load it. The first time, the command
downloads it (about 150 MB) into Playwright's cache on your computer, which every project shares,
with a notice before it starts and its progress. Without a connection, the error says so: run the
same command again once you are online.

## `slidebreeze outline [folder]`

Reviews the optional `outline.yaml` at the root of the project: the editorial plan of the deck
(audience, purpose, duration, sources, chapters, and one intent and composition per slide). It reads
files only: no writes, no network, no generated text. The format, the rules and their limits are in
[Plan the deck with `outline.yaml`](outline.md).

```bash
pnpm slidebreeze outline
pnpm slidebreeze outline --deck --json
```

| Option   | Meaning                                                                        |
| -------- | ------------------------------------------------------------------------------ |
| `--deck` | Also compares the plan with the slides of `presentation.json` once they exist. |
| `--json` | Prints `{ ok, errors, warnings, issues, plan }`, for agents.                   |

- The report has the format of `validate`, plus a last line about the plan (`Plan: 36 slides in 6
  chapters for 45 minutes, target 30 to 50 slides.`).
- Without `--deck`, planned slides need not exist yet. The slide count is checked only against a
  `target` the plan chose: there is no fixed minimum.
- It checks structure, not facts or looks. Errors exit with code 1; warnings alone with 0. A
  project without `outline.yaml` gets an error that says the file is optional.

## `slidebreeze pdf [folder]`

Makes a PDF of the presentation to share or print. It builds the final HTML exactly like `build`
(it also writes `output/<id>.html`), opens that file in a headless Chromium and prints it, then
says where the PDF is, its pages, its size and how long it took:

```text
slidebreeze: wrote output/my-talk.html (151.1 KB)
slidebreeze: wrote output/pdf/my-talk.pdf (5 pages, 395.2 KB, 0.5 s)
```

By default the PDF is raster: each slide is captured at 3840×2160 and printed as a screenshot,
so text cannot be selected or searched. Add `--vector` for the classic vector output: text stays
selectable and searchable, links can be clicked and the theme fonts are embedded, but effects that
do not print well (filters, blends) may look different. A video prints as its poster, or else its
first frame.

You can also print the HTML with **Ctrl+P / Cmd+P**. If the print system substitutes narrower
paper (for example A4 landscape), the fixed slide scales down to the printable width instead of
clipping its right edge, one complete slide per page. This does not change the default CLI PDF
size (1440×810 points). Native Safari and Firefox print verification remains separate from the
Chromium checks.

Native WebKit/Quartz printing can lose gradient transparency even with sRGB RGBA or SVG
opacity stops; changing only the color space does not fix that path. The showcase closing glow
uses a slide-local `@media print` fallback: precompose each center color with
`color-mix(in srgb, …, var(--color-bg))` and fade to the opaque theme background. Its disjoint
fade-support boxes allow separate clipped tiles without covering another glow; overlapping
fades would need a different composition. Screen OKLab styles and theme variables stay intact.
This is not a general filter-removal workaround. Verify the generated native PDF separately.

```bash
pnpm slidebreeze pdf
pnpm slidebreeze pdf --steps --slides 2-4
pnpm slidebreeze pdf --notes
```

| Option            | Meaning                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| `--steps`         | One page per step: each slide from step 0 (nothing revealed) to its last step.                               |
| `--notes`         | A4 portrait pages: the slide at the top, its `notes` from `text.yaml` below.                                 |
| `--slides <list>` | Only these slides, counted from 1 like the address: `3`, `2-4` or `1,3,5-7`.                                 |
| `--vector`        | Vector PDF with selectable, searchable text; links and embedded fonts. Use when you need to copy slide text. |
| `--raster`        | Raster screenshots at 3840×2160 (the default; kept for backward compatibility).                              |

### Files

Each run writes one PDF in `output/pdf/`, named after the `id` of `presentation.json`:

| Options   | File                        |
| --------- | --------------------------- |
| none      | `output/pdf/<id>.pdf`       |
| `--steps` | `output/pdf/<id>-steps.pdf` |
| `--notes` | `output/pdf/<id>-notes.pdf` |

`--slides`, `--raster` and `--vector` keep the same name (everything in `output/` is generated again); with
`--slides`, the last line also says which slides the PDF has: `with slides 2-3: problem, data`.
`--steps` and `--notes` together are an error: run `pdf` once for each.

### Notes pages

With `--notes`, each slide gets an A4 portrait page: the slide at the full width of the page, and
below it its `notes`, black on white, in the theme's `body` font, with `**bold**`, `*italic*` and
the line breaks of the YAML. The notes are never read as HTML. A slide without `notes` gets its
page with the space below empty. Notes too long for one page go on to the next page, without the
slide again.

### `--vector`

Opts into the vector mode: one 1920×1080 px page per slide, with text selectable and searchable,
links clickable and theme fonts embedded. Use this when you need to copy text from the PDF.
Note that effects (filters, blends) may look different in vector mode.

### `--raster`

Confirms the default raster mode (kept for backward compatibility). Each slide is captured at
3840×2160 and the captures are printed by the same Chromium on pages of the same size (the A4
pages of `--notes` keep their notes as text). The slide text cannot be selected, and the file is
heavier. It works with `--steps`, `--notes` and `--slides`.

### Errors

Any error exits with code 1 and leaves no PDF behind (a previous PDF is not touched):

- the build fails: the same message as `build`;
- a wrong `--slides` (`--slides 9: the presentation has 5 slides, numbered from 1 to 5.`), a range
  written backwards (`4-2`) or `--steps` with `--notes`: checked before anything is built or
  written;
- the page fails while it prints: a slide that throws while it is drawn (named by its
  `slide.tsx`), an uncaught exception, a `console.error` or a file that does not load. Run
  `slidebreeze check` to see the problem on its slide;
- the page asks for anything but its own file: the request is blocked and reported, because the
  final HTML must make no requests. Nothing leaves your computer.

## `slidebreeze add image <slide-id> <path> [--key <key>]`

Copies the image into an existing slide folder and registers `<key>: { file: <filename> }` in
its `text.yaml`. The default key is `image`. A missing slide, occupied key or destination filename
fails without overwriting existing content. YAML comments and other keys are preserved.

## `slidebreeze inspect <slide-id-or-image-path> [--key <key>]`

Starts a loopback server and opens the image at original size on a neutral background with an
interactive SVG layer. Draw a crop, a smaller zoom target inside it, labelled hotspots and up to
eight labelled group rectangles. **C** prints YAML to the terminal; **S** saves `crop`,
`zoom_target`, `hotspots` and `groups` into the same image object in `text.yaml` (default key:
`image`), preserving other content and comments. Standalone image paths support copy only, as
there is no associated YAML target. Ctrl+C stops the server. This tool is never bundled into the
presentation runtime. See the [complete image workflow](images.md).

```bash
pnpm slidebreeze add image intro ./workflow.png --key workflow_screenshot
pnpm slidebreeze inspect intro --key workflow_screenshot
pnpm slidebreeze inspect ./screenshot.png
```

## `slidebreeze thumbnail [folder]`

Requires **validate and check to pass with zero errors for the entire deck**, even with
`--slide`. Warnings do not block export. Reuses Chromium's first-step (step 0) screenshots with
fonts loaded and animations finished. Writes `output/thumbnails/<slide-id>.png`, by default at
1280×720. It does not build the final HTML. Failed preflight leaves existing thumbnails untouched;
check still writes its usual screenshots in `.slidebreeze/check/`.

| Option         | Meaning                                                                               |
| -------------- | ------------------------------------------------------------------------------------- |
| `--width <px>` | Positive whole-number width; height rounds to the nearest pixel, keeping 16:9.        |
| `--slide <id>` | Export just this slide; the whole deck still passes preflight.                        |
| `--og`         | Also write `output/og.png` at 1200×630 from the first slide, regardless of `--slide`. |

OG preserves the slide's proportions with neutral letterboxing rather than stretching or cropping.
Thumbnail needs the same Chromium installation as check. Use previews in a README or blog:

```bash
pnpm slidebreeze thumbnail
pnpm slidebreeze thumbnail talks/q3 --width 640 --slide intro --og
```

```markdown
![Presentation preview](output/thumbnails/intro.png)
```
