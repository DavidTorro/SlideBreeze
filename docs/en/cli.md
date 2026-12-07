# CLI reference

The `slidebreeze` command comes with the `slidebreeze` package. Inside a presentation project, run it
with `pnpm slidebreeze <command>` or from the scripts of the project's `package.json`:

```json
{
  "scripts": {
    "dev": "slidebreeze dev",
    "build": "slidebreeze build"
  }
}
```

A project needs only `presentation.json` and its slides: no `vite.config.ts`, no Vite or Tailwind
to install.

| Command                        | What it does                                                   |
| ------------------------------ | -------------------------------------------------------------- |
| `slidebreeze dev [folder]`     | Live preview that updates on save; errors show on their slide  |
| `slidebreeze build [folder]`   | Builds `output/<id>.html`, one self-contained file             |
| `slidebreeze add slide <name>` | Creates a slide folder with base files and adds it to the deck |

`validate`, `check` and `pdf` will be added to this page when they arrive.

## Common behavior

- **Which project.** `dev` and `build` work on the current folder or on the folder you pass:
  `slidebreeze build talks/q3`. `add slide` works on the current folder. Without a
  `presentation.json` there, the command says so and suggests `pnpm create slidebreeze`.
- **Help and version.** `slidebreeze --help` lists the commands, `slidebreeze <command> --help`
  shows the options of one, and `slidebreeze --version` prints the version.
- **Errors.** A problem is printed as a message that names the file and says what to do, without a
  stack trace, and the command exits with code 1. A mistyped command gets a suggestion:
  `slidebreeze biuld` → "Did you mean `build`?". Success exits with code 0.
- **Node.** Node 22.18 or later.

## `slidebreeze dev [folder]`

Starts the preview and prints its address. Saving a file updates the page.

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
