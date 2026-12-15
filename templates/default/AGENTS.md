# AGENTS.md — making this presentation

This is a **SlideBreeze** presentation. Each slide is a folder with its design (`slide.tsx`) and its
words (`text.yaml`); the result is one HTML file that works offline. This file is all you need to
make it: read it once, then follow the loop at the end of each change.

## The project

```text
presentation.json        order of the slides, theme, title and language
slides/01-intro/
  slide.tsx              the design: JSX + Tailwind classes
  text.yaml              every word of the slide, plus speaker `notes`
  style.css              optional: plain CSS for this slide only
  images/                optional: the slide's images
styles/global.css        optional: pieces shared by every slide
assets/fonts/            theme fonts (downloaded automatically) and their licenses
outline.yaml             optional: the editorial plan, reviewed by `outline`
output/<id>.html         what `pnpm build` writes: the file to share (never edit it)
.slidebreeze/check/      screenshots `check` takes (never edit them)
```

The order of the deck is the order of `slides` in `presentation.json`, not the folder names.

## Rules

1. **Every word lives in `text.yaml`**, never in `slide.tsx`: titles, labels, `alt`, `aria-label`,
   even a lone `→` or `%`. `validate` warns about text written in the code (`literal-text`).
2. **`class`, not `className`.** There is no React: JSX becomes DOM once, so no hooks or state.
3. **Fixed 1920×1080 canvas, scaled to fit. Design like a 960 px web page:** Tailwind sizes measure
   double (`text-base` 32 px, `p-4` 32 px, `size-16` 128 px, `text-8xl` 192 px); plain pixels do
   not (`w-[700px]` is 700 px). No `vw`/`vh`/`h-screen`, no `sm:`…`2xl:` or `dark:`.
4. **Use the theme.** Colors and fonts of `presentation.json` become classes (`bg-bg`, `text-text`,
   `text-accent`, `border-muted`, `fill-accent`, `stroke-accent`, `font-heading`, `font-body`; in
   CSS `var(--color-accent)`). Add colors there (`"surface": "#…"`) instead of repeating hex values.
5. **Tailwind first.** `style.css` (its slide only) for what classes cannot do well, and
   `styles/global.css` (with `@apply`) for shared pieces; never `html`, `body`, `:root` or `@theme`.
6. **Icons from `slidebreeze/icons`**: Lucide names in PascalCase.
7. **Local images** (`.png`, `.jpg`, `.webp`, `.avif`, `.gif`, `.svg`) go in the slide's
   `images/`, their path from the slide folder in `text.yaml` (`photo: images/team.jpg`), used as
   `<img src={text.photo} alt={text.photoAlt} />`. Only images you may use (yours or licensed).
8. **Fonts:** a Google Fonts family in `theme.fonts` (`"heading": "Fraunces"`) is downloaded into
   `assets/fonts/` by the first `dev`/`check`/`build` (400, 600, 700, italic 400). Inter is built in.
9. **No new dependencies.** Charts and diagrams are SVG or plain elements.

## Writing a slide

```yaml
title: Revenue grew **three times**
points:
  - First market in Spain
  - Second in Portugal
notes: |
  What to say. Never drawn on the slide.
```

```tsx
import { defineSlide } from "slidebreeze";
import { TrendingUp } from "slidebreeze/icons";
import type { Text } from "./text.yaml";

// A comment saying what the composition is.
export default defineSlide<Text>(({ text }) => (
  <section class="flex h-full flex-col justify-center bg-bg px-24 text-text">
    <h1 animate="fade-up" class="flex items-center gap-6 font-heading text-7xl">
      <TrendingUp class="size-16 text-accent" />
      {text.title}
    </h1>
    <ul class="mt-12 flex flex-col gap-6 text-2xl">
      {text.points.map((point, i) => (
        <li step={i + 1} animate="fade-left">
          {point}
        </li>
      ))}
    </ul>
  </section>
));
```

- **`text`** is the slide's `text.yaml`: strings, lists (`.map`), groups (`text.chart.title`) and
  numbers (`ms: 500`); `defineSlide<Text>` autocompletes and `validate` reports missing keys.
  `**bold**`/`*italic*` work in texts; attributes (`alt={…}`) stay plain. Never read as HTML.
- YAML: quote a text that contains `: ` or starts with a symbol (`legend: "dotted: linear"`).
- Plain JavaScript works: fragments (`<>…</>`), helper components and computed values such as
  `{i + 1}` or ``style={{ width: `${pct}%` }}``. Only words need to come from `text.yaml`.
- Start with `<section class="h-full …">`. Unstyled `h1` is 96 px, `h2` 72, `h3` 48, text 32.
- **`step={n}`** (whole number above 0) shows the element when "next" reveals step `n`; without
  it, it is there when the slide enters. Same number, same moment; hidden steps keep their space.
- **`animate`** says how an element appears; `step` says when. A step without `animate` fades in.
- **`stagger={ms}`** delays each direct child that appears at the same time by `ms` more than the
  previous one. With `animate` on the same element, the animation plays on each whole child: with
  `grow`, make each child the bar itself, not a row that also holds its label.

### Presets

| Preset        | Effect                                                                        |
| ------------- | ----------------------------------------------------------------------------- |
| `fade`        | Fades in                                                                      |
| `fade-up`     | Fades in moving up 48 px                                                      |
| `fade-down`   | Fades in moving down                                                          |
| `fade-left`   | Fades in moving left (enters from the right)                                  |
| `fade-right`  | Fades in moving right (enters from the left)                                  |
| `zoom`        | Fades in growing                                                              |
| `blur`        | Comes into focus                                                              |
| `pop`         | Springs in from 85 % with a bounce                                            |
| `draw`        | Draws SVG strokes; on an `<svg>` or `<g>`, all of them (in turn with stagger) |
| `count`       | Counts a number from 0 to the value written in `text.yaml`                    |
| `grow`        | A bar grows up from its base (keep its label outside the bar)                 |
| `grow-x`      | A bar grows to the right from its left edge                                   |
| `split-words` | On `h1`–`h3`: each word rises from a mask, one after another                  |
| `typewriter`  | Types the text character by character with a blinking cursor                  |
| `ken-burns`   | On `<img>`: a slow cinematic zoom or pan (`animate-direction`)                |
| `code-reveal` | On a `CodePanel`: lines slide in one by one; highlighted lines wipe in        |

Animations last 500 ms (`count` 1200 ms), end exactly on your design, and become a short fade for people who ask for reduced motion.

```yaml
users: "+12,500"
bars:
  - percent: 40
  - percent: 100
title: Slower, softer entrance
```

```tsx
<div>
  <svg animate="draw" stagger={200} viewBox="0 0 400 200" fill="none" class="w-[800px]">
    <path d="M0 180 C120 20 260 20 400 60" class="stroke-accent" stroke-width="6" />
  </svg>
  <p animate="count" class="font-heading text-8xl text-accent">
    {text.users}
  </p>
  <div class="flex h-[400px] items-end gap-6" animate="grow" stagger={100}>
    {text.bars.map((bar) => (
      <div class="w-24 bg-accent" style={{ height: `${bar.percent}%` }} />
    ))}
  </div>
  <h1 animate={{ from: { opacity: 0, y: 40, scale: 0.95, blur: 8 }, duration: 900, delay: 100 }}>
    {text.title}
  </h1>
</div>;
```

- **`count`**: write the number as it must look, quoted: `users: "+12,500"`, `share: "98 %"`. It is read with the separators of `lang` (in `es`, `"12.500"` is twelve thousand five hundred).
- **Timing attributes** for any preset: `animate-delay={ms}` and `animate-duration={ms}`. `typewriter` also takes `animate-speed={ms per character}` (default 38) and starts 900 ms in; `ken-burns` takes `animate-direction="zoom-in|zoom-out|pan-left|pan-right"` (default `zoom-in`, 2200 ms).
- **Custom animations**: `from` takes `opacity`, `x` and `y` (px), `scale`, `rotate` (degrees) and `blur` (px); options are `duration` and `delay` (ms) and `easing` (a CSS curve). Nothing else.

## `presentation.json`

```json
{
  "$schema": "./node_modules/slidebreeze/schema/presentation.schema.json",
  "id": "my-talk",
  "title": "My Talk",
  "lang": "en",
  "theme": {
    "colors": { "bg": "#F6F3EC", "text": "#1C1B22", "accent": "#A8432A", "muted": "#5C5866" },
    "fonts": { "heading": "Fraunces", "body": "Inter" }
  },
  "transition": "fade",
  "progress": true,
  "slides": [
    { "id": "intro", "dir": "slides/01-intro", "section": "Opening" },
    { "id": "data", "dir": "slides/02-data", "section": "Results", "transition": "slide" }
  ]
}
```

- `id` names the output file (`output/my-talk.html`); slide ids are stable names for each slide.
  Ids use letters, digits, `-` and `_`. Unknown keys are errors; `$schema` gives autocompletion.
- `lang`: the deck's language (`en`, `es-ES`…). `progress`: a thin bar at the bottom. `section`
  groups consecutive slides in the overview (key H).
- Transitions, for the whole deck or one slide: `none`, `fade` (default), `slide`, `zoom`.
- `theme.dark` (optional, same shape as the theme: `colors`, `fonts`, `letterbox`) overrides only the tokens it names and adds a ☀/🌙 button (and key T) so the audience can switch; the choice is remembered. Use theme tokens in slides so both modes look right.
- `sections` (optional): `[{ "title": "Context", "slides": ["intro", "data"] }]` orders the deck into chapters and generates a cover before each one. Every slide goes in exactly one section; never mix it with per-slide `section`. `"showSectionProgress": true` shows chapter progress; `"sectionBreak": "pause"` asks for a second press before crossing into the next chapter.

## Commands

| Command                                         | What it does                                                 |
| ----------------------------------------------- | ------------------------------------------------------------ |
| `pnpm slidebreeze dev`                          | Live preview at a local address; errors show on their slide  |
| `pnpm slidebreeze add slide data`               | Creates `slides/NN-data/` and adds it at the end of the deck |
| `pnpm slidebreeze add slide data --after intro` | The same, placed right after the slide `intro`               |
| `pnpm slidebreeze add image data ./shot.png`    | Copies the image into `data` as `image: { file: shot.png }`  |
| `pnpm slidebreeze inspect data`                 | Person marks crop, zoom, hotspots and groups on that image   |
| `pnpm slidebreeze thumbnail --og`               | PNG per slide in `output/thumbnails/`, plus `output/og.png`  |
| `pnpm slidebreeze validate`                     | Reviews every file without a browser, in under a second      |
| `pnpm slidebreeze check`                        | Screenshots every slide at every step and measures problems  |
| `pnpm slidebreeze build`                        | Writes `output/<id>.html`, one self-contained file           |
| `pnpm slidebreeze pdf`                          | Builds HTML and writes `output/pdf/<id>.pdf`                 |
| `pnpm slidebreeze outline`                      | Reviews the plan in `outline.yaml`; `--deck` compares slides |

`validate`, `check` and `outline` take `--json` (`{ ok, errors, warnings, issues }`, plus `screenshots` or `plan`); `validate` and `check` take `--slide <id>`. An issue has `severity`, `rule`, `file`, `line`, `key`, `slide`, `step`, `message` and `hint` (the usual fix). Errors exit with 1, warnings alone with 0. The first `check` downloads Chromium (about 150 MB).

`pdf` (same Chromium) produces a **vector PDF by default** (selectable, searchable text and clickable links). Add `--raster` (3840×2160 screenshots; text not selectable) when an effect does not print well. `build` takes `--no-index` (no H overview) and `--no-toggle` (no dark/light button). `thumbnail` runs `validate` and `check` first and takes `--width <px>` (default 1280) and `--slide <id>`. `inspect` is for the person: ask them to mark the image and press S; then read the coordinates (`crop`, `zoom_target`, `hotspots`, `groups`) from `text.yaml` instead of guessing them.

`--vector` is a no-op alias kept for backward compatibility. Other options: `--steps` (one page per
step, `<id>-steps.pdf`), `--notes` (A4 slide and speaker notes, `<id>-notes.pdf`; never with
`--steps`), `--slides 1,3,5-7` (from 1). Ctrl+P / Cmd+P prints every slide in its final state from
the offline HTML; closing print keeps the current slide.

## The loop: write → validate → check → fix

After each change, until both are clean:

1. `pnpm slidebreeze validate --json`. Fix every error, and every warning unless it is deliberate.
2. `pnpm slidebreeze check --json`. It opens each slide at each step in the state the audience
   sees once the animations end, and saves `.slidebreeze/check/<slide>@<step>.png`.
3. **Open the screenshots and look at them**: the report finds broken things, only your eyes find
   ugly ones (crowded corners, empty halves, weak hierarchy, the same layout twice).
4. Fix, and run both again. After editing one slide, `--slide <id>` is faster. `check` reports
   `text-overflow`, `contrast` (4.5:1; 3:1 from 48 px), `image-not-loaded`, `slide-title`, errors.

Finish with `pnpm slidebreeze build` and say where `output/<id>.html` is: it opens with a double click. Keys: → and ← move, F full screen, H overview, T dark/light (with `theme.dark`).

Optional `slidebreeze/visuals`: ProgressBar, Timeline, Hotspot, Compare (before/after slider), ZoomPan, Diagram/BarChart/Matrix, matrixProduct/MatrixProduct, CodePanel/cueStage, sequence/zoomFrom, sceneElement, continuityElement, Interactive, directedStage.
Guides: docs/en/{visuals,matrix-products,explanation-cues,scenes,continuity,interactive,direction,graphics-validation}.md; examples: explanatory-lab/feature-tour/Radar/Lab.
One model for linked views; cueStage cues outside replacements with stable data-* selectors, not stripped IDs. Code focus is authored, not execution; provide text/static fallbacks.

## How to work

1. Read `presentation.json`, this file and every source the person gave you. Ask about the
   audience, the purpose and the duration when they are missing.
2. Write `outline.yaml` first (below), with one purpose per slide and a count justified by sources,
   audience and time—not a fixed minimum or slides-per-minute rule. Never add filler.
3. Run `pnpm slidebreeze outline`; fix errors, weigh warnings and check facts against the sources.
4. Choose theme, visual rhythm and planned compositions; create the outline's ids (`add slide <id>`).
   Keep margins and type consistent; use steps/animations to explain, not decorate.
5. Run the loop, look at every screenshot, then `outline --deck` to confirm every planned slide.
6. Asked to change one slide: touch only its folder (and its `presentation.json` entry if needed),
   keep the theme and the other slides, and check it with `check --slide <id>`.
7. Never present as available what this version lacks: there is no speaker view yet.
8. Give every slide a heading (`h1`–`h6`; `check` warns: `slide-title`) and every image `alt`
   (`alt=""` only when decorative; `img-alt`). Keep normal Tab order: no positive `tabindex`.

```yaml
audience: Product team, no finance background
purpose: Approve the Q3 budget
duration: 20 # minutes
sources: [{ id: budget, title: Q3 budget sheet, ref: sources/q3.md, required: true }]
chapters:
  - id: why
    title: Why now
    slides:
      - { id: cost, intent: Cost doubled in a year, composition: big-number, sources: [budget] }
```

`outline.yaml` is optional and never reaches the HTML. Add `target: { min, max, reason }` only for a count that was asked for or is justified; cite every `required: true` source. Compositions: `cover`, `section`, `statement`, `big-number`, `list`, `split`, `comparison`, `matrix`, `chart`, `diagram`, `timeline`, `process`, `table`, `code`, `quote`, `image`, `scene`, `interactive`, `demo`, `summary`, `closing`.
