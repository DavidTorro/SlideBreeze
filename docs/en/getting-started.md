# Getting started

You need Node 22.18 or later and pnpm.

## Create a project

```bash
pnpm create slidebreeze my-talk
```

> **Before the first release** the packages are not on npm yet: create projects from a clone of the
> repository. Run `pnpm install` once in the repository, then, from the folder where you want the
> project:
>
> ```bash
> node <repository>/packages/create-slidebreeze/src/bin.ts my-talk
> ```
>
> The new project uses the repository's `slidebreeze` through a `link:` dependency.

`my-talk` is the folder and the `id` of the presentation, which names the final file: letters,
digits, `-` and `_`. The title starts as "My Talk"; change it in `presentation.json`.

| Option         | Meaning                                                                            |
| -------------- | ---------------------------------------------------------------------------------- |
| `--lang <tag>` | Language of the presentation, like `es` or `pt-BR`: it sets `lang`. Default: `en`. |

Without a name, the command asks for one; when there is no terminal to ask in (an AI agent runs it),
it stops and asks you to pass the name. A folder that already exists and is not empty is never
touched. The command installs nothing.

You get:

```text
my-talk/
├── presentation.json     order of the slides, theme (colors and fonts), title and language
├── slides/01-intro/
│   ├── slide.tsx         the design of the example slide
│   └── text.yaml         its words and speaker notes
├── assets/fonts/         the theme fonts with their licenses, so it works offline
├── AGENTS.md             how to make the deck, for your AI agent (CLAUDE.md imports it)
├── README.md
├── package.json          scripts: dev, build, validate, check, pdf, typecheck
├── tsconfig.json
└── .gitignore            node_modules/, output/, .slidebreeze/
```

No `vite.config.ts`, no Tailwind setup: both come inside `slidebreeze`.

## Preview

```bash
cd my-talk
pnpm install
pnpm dev
```

`pnpm dev` prints a local address. Open it: → and ← move through the slide and its steps, F goes
full screen and H shows every slide. Saving a file updates the page; a mistake shows on its own
slide with the file, the line and a hint.

## Make the deck

- **With an AI agent:** open the folder with your coding agent and describe the talk: topic,
  sources, audience, length and the look you want. `AGENTS.md` explains SlideBreeze to it, and
  how to check its own slides.
- **By hand:** each slide is a folder in `slides/` with its design in `slide.tsx` and every word in
  `text.yaml`. `pnpm slidebreeze add slide data` adds one at the end of the deck.

Anyone can edit the words in `text.yaml` without touching the design. `**bold**` and `*italic*`
work, and `notes` are speaker notes that never show on the slide.

## Check it

```bash
pnpm validate   # reviews every file without a browser, in under a second
pnpm check      # screenshots every slide at every step and looks for problems
```

`check` saves its screenshots in `.slidebreeze/check/` and reports text that does not fit, low
contrast, images that do not load and errors, with the file and the `text.yaml` key to fix. The
first time, it downloads Chromium (about 150 MB). See the [CLI reference](cli.md) for every rule.

## Share it

```bash
pnpm build
```

It writes `output/my-talk.html`: one file with the slides, styles, fonts and images inside. It opens
with a double click and works offline.

For a vector PDF with embedded fonts, selectable text and links:

```bash
pnpm pdf          # output/pdf/my-talk.pdf
pnpm pdf --steps  # one page per step: my-talk-steps.pdf
pnpm pdf --notes  # A4 slide and speaker notes: my-talk-notes.pdf
```

You can select slides with `--slides 1,3,5-7` or use `--raster` when an effect does not print well.
See the [PDF options and errors](cli.md#slidebreeze-pdf-folder).

Without the CLI, open the HTML file and print it (Ctrl+P, or Cmd+P on a Mac), choosing **Save as PDF**.
Each slide goes on its own 16:9 page of 1920 × 1080 px, in its final state: every step revealed and
every animation finished, without the progress bar or the overview. Videos print as their poster,
or else their first frame. Closing the print dialog leaves the presentation where it was. It looks
best in Chrome and Edge.
