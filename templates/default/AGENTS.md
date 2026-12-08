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
output/<id>.html         what `pnpm build` writes: the file to share (never edit it)
.slidebreeze/check/      screenshots `check` takes (never edit them)
```

The order of the deck is the order of `slides` in `presentation.json`, not the folder names.

## Rules

1. **Every word lives in `text.yaml`**, never in `slide.tsx`: titles, labels, `alt`, `aria-label`,
   even a lone `→` or `%`. `validate` warns about text written in the code (`literal-text`).
2. **`class`, not `className`.** There is no React: JSX becomes DOM once, so no hooks or state.
3. **Fixed 1920×1080 canvas, scaled to fit any screen. Design like a 960 px web page:** every
   Tailwind size measures double: text, spacing and sizes alike (`text-base` is 32 px, `p-4` 32 px,
   `size-16` 128 px, `w-96` 768 px, `text-8xl` 192 px). Plain pixels are kept (`w-[700px]` is
   700 px). No `vw`/`vh`/`h-screen`, no `sm:`…`2xl:` or `dark:`.
4. **Use the theme.** Colors and fonts of `presentation.json` become classes: `bg-bg`, `text-text`,
   `text-accent`, `border-muted`, `fill-accent`, `stroke-accent`, `font-heading`, `font-body`. Add
   colors there (`"surface": "#…"`) instead of repeating hex values in slides. In CSS:
   `var(--color-accent)`, `var(--font-heading)`.
5. **Tailwind first.** `style.css` only for what classes cannot do well; it applies to its slide
   only. `styles/global.css` (with `@apply`) for pieces every slide shares. Neither may touch
   `html`, `body`, `:root` or use `@theme`.
6. **Icons from `slidebreeze/icons`**: Lucide names in PascalCase.
7. **Local images.** Put them in the slide's `images/` folder, their path in `text.yaml`
   (`photo: images/team.jpg`, from the slide folder; `.png`, `.jpg`, `.webp`, `.avif`, `.gif`,
   `.svg`) and use it as `<img src={text.photo} alt={text.photoAlt} />`. Only images you may use
   (yours, drawn by you as SVG, or with a compatible license).
8. **Fonts:** write a Google Fonts family name in `theme.fonts` (`"heading": "Fraunces"`); the
   first `dev`, `check` or `build` downloads it into `assets/fonts/` (this needs internet once).
   Weights 400, 600, 700 and italic 400. Inter is built in.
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

- **`text`** is the slide's `text.yaml`: strings, lists (`.map`), nested groups (`text.chart.title`)
  and numbers (`ms: 500`, handy to compute sizes). `defineSlide<Text>` gives autocompletion and
  `validate` reports keys that do not exist. `**bold**` and `*italic*` work in texts; inside
  attributes (`alt={text.photoAlt}`) the value is used plain. Text is never read as HTML.
- YAML: quote a text that contains `: ` or starts with a symbol (`legend: "dotted: linear"`).
- Plain JavaScript works: fragments (`<>…</>`), helper components and computed values such as
  `{i + 1}` or ``style={{ width: `${pct}%` }}``. Only words need to come from `text.yaml`.
- The root element fills the canvas: start with `<section class="h-full …">`.
- Without classes, `h1` is 96 px, `h2` 72 px, `h3` 48 px and text 32 px.
- **`step={n}`** (a whole number above 0): the element appears when "next" reveals step `n`.
  Without `step` it is there when the slide enters. Same number, same moment. Hidden steps keep
  their space, so nothing moves when they appear.
- **`animate`** says how an element appears; `step` says when. A step without `animate` fades in.
- **`stagger={ms}`** delays each direct child that appears at the same time by `ms` more than the
  previous one. With `animate` on the same element, the animation plays on each whole child: with
  `grow`, make each child the bar itself, not a row that also holds its label.

### Presets

| Preset       | Effect                                                                        |
| ------------ | ----------------------------------------------------------------------------- |
| `fade`       | Fades in                                                                      |
| `fade-up`    | Fades in moving up 48 px                                                      |
| `fade-down`  | Fades in moving down                                                          |
| `fade-left`  | Fades in moving left (enters from the right)                                  |
| `fade-right` | Fades in moving right (enters from the left)                                  |
| `zoom`       | Fades in growing                                                              |
| `blur`       | Comes into focus                                                              |
| `pop`        | Grows with a small bounce                                                     |
| `draw`       | Draws SVG strokes; on an `<svg>` or `<g>`, all of them (in turn with stagger) |
| `count`      | Counts a number from 0 to the value written in `text.yaml`                    |
| `grow`       | A bar grows up from its base (keep its label outside the bar)                 |
| `grow-x`     | A bar grows to the right from its left edge                                   |

Animations last 500 ms (`count` 1200 ms), end exactly on your design, and become a short fade for
people who ask for reduced motion.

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

- **`count`**: write the number as it must look, quoted: `users: "+12,500"`, `share: "98 %"`. It is
  read with the separators of `lang` (in `es`, `"12.500"` is twelve thousand five hundred).
- **Custom animations**: `from` takes `opacity`, `x` and `y` (px), `scale`, `rotate` (degrees) and
  `blur` (px); options are `duration` and `delay` (ms) and `easing` (a CSS curve). Nothing else.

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
  Ids use letters, digits, `-` and `_`.
- `lang`: the language of the deck (`en`, `es-ES`…). `progress`: a thin bar at the bottom.
- Transitions, for the whole deck or one slide: `none`, `fade` (default), `slide`, `zoom`.
- `section` groups consecutive slides in the overview (key H).
- An unknown key is an error; the `$schema` line gives autocompletion in the editor.

## Commands

| Command                                         | What it does                                                 |
| ----------------------------------------------- | ------------------------------------------------------------ |
| `pnpm slidebreeze dev`                          | Live preview at a local address; errors show on their slide  |
| `pnpm slidebreeze add slide data`               | Creates `slides/NN-data/` and adds it at the end of the deck |
| `pnpm slidebreeze add slide data --after intro` | The same, placed right after the slide `intro`               |
| `pnpm slidebreeze validate`                     | Reviews every file without a browser, in under a second      |
| `pnpm slidebreeze check`                        | Screenshots every slide at every step and measures problems  |
| `pnpm slidebreeze build`                        | Writes `output/<id>.html`, one self-contained file           |
| `pnpm slidebreeze pdf`                          | Builds HTML and writes `output/pdf/<id>.pdf`                 |

`validate` and `check` take `--slide <id>` (only that slide) and `--json` (one JSON object
`{ ok, errors, warnings, issues }`, plus `screenshots` in `check`). Each issue has `severity`,
`rule`, `file`, `line`, `key` (of `text.yaml`), `slide`, `step`, `message` and `hint`. Errors exit
with code 1; warnings alone with 0. The first `check` downloads Chromium (about 150 MB) once.
`pnpm typecheck` runs `validate` and then TypeScript.

`pdf` downloads the same Chromium on first use. It supports `--steps` (one page per step,
`<id>-steps.pdf`), `--notes` (A4 slide and speaker notes, `<id>-notes.pdf`), `--slides 1,3,5-7`
(counted from 1), and `--raster` (double-resolution images for effects that do not print well).
Choose either `--steps` or `--notes`, never both. Ctrl+P / Cmd+P also prints every slide in its
final state from the offline HTML; closing print preserves the current slide and step.

## The loop: write → validate → check → fix

After each change, until both are clean:

1. `pnpm slidebreeze validate --json`. Fix every error, and every warning unless it is deliberate.
2. `pnpm slidebreeze check --json`. It opens each slide at each step in the state the audience
   sees once the animations end, and saves `.slidebreeze/check/<slide>@<step>.png`.
3. **Open the screenshots and look at them**: the report finds broken things, only your eyes find
   ugly ones (crowded corners, empty halves, weak hierarchy, the same layout twice).
4. Fix, and run both again. After editing one slide, `--slide <id>` is faster.

| `check` rule                       | Usual fix                                                        |
| ---------------------------------- | ---------------------------------------------------------------- |
| `text-overflow`, `text-off-canvas` | Shorter text in `text.yaml`, a smaller font or more room         |
| `slide-title`                      | Add a visible or screen-reader-only `h1`–`h6` heading            |
| `contrast`                         | Darker text or lighter background (4.5:1, 3:1 from 48 px)        |
| `image-not-loaded`                 | Wrong path in `text.yaml` (it starts at the slide folder)        |
| `slide-error`                      | The slide shows an error instead of its design: read the message |
| `presentation-error`               | `presentation.json`, the theme or `styles/global.css` is broken  |
| `console-error`, `uncaught-error`  | The slide's code fails while drawing                             |

Finish with `pnpm slidebreeze build` and say where `output/<id>.html` is: it opens with a double
click. Keys: → and ← move, F full screen, H overview.

Optional `slidebreeze/visuals`: Diagram, BarChart, Matrix, sequence, zoomFrom and sceneElement.
See framework docs/en/{visuals,scenes,graphics-validation}.md and Radar/Lab recipes; graphics need
text alternatives (`graphic-alt` warning), and scenes need static PDF/overview fallbacks.

## How to work

1. Read `presentation.json`, this file and the sources the person gave you.
2. Plan the story first (one idea per slide, about one slide per minute), then a visual direction:
   palette, fonts, the rhythm of dense and quiet slides. Put the palette and fonts in the theme.
3. Give each slide its own composition (cover, split, big number, chart, diagram, quote, closing)
   while keeping them consistent: same margins, type scale and colors.
4. Animate where it helps understanding: steps to pace an argument, `draw`, `count` and `grow` for
   data. Keep it sober.
5. Run the loop and look at every screenshot before you say you are done.
6. Asked to change one slide: touch only that slide's folder (and its entry in `presentation.json`
   if needed), keep the theme and the other slides, and check it with `check --slide <id>`.
7. Never present as available something this version does not have: there is no speaker view yet.
   PDF export is available with `pnpm slidebreeze pdf`.
8. Give every slide a heading (`h1`–`h6`). Every image needs `alt`: use `alt=""` only when decorative.
   `validate` rejects missing `alt` (`img-alt`) and warns about positive `tabindex`; keep normal Tab
   order instead. `check` warns about a missing slide heading (`slide-title`).
