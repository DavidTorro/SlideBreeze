---
"slidebreeze": patch
---

New command `slidebreeze pdf [folder]`. It builds the final HTML like `build`, prints it with
headless Chromium (no network: any request but the file itself is blocked and reported) and writes
a vector PDF to `output/pdf/<id>.pdf`: one 1920 × 1080 px page per slide in its final state, with
selectable text, clickable links and the theme fonts embedded. `--steps` gives one page per step
(`<id>-steps.pdf`), `--notes` A4 portrait pages with the slide above its speaker notes
(`<id>-notes.pdf`), `--slides 3`, `2-4` or `1,3,5-7` only some slides, and `--raster` pages made of
screenshots at twice the size. A failing build, a page error or a wrong option exits with code 1
and leaves no PDF. Like `check`, it downloads Chromium the first time.
