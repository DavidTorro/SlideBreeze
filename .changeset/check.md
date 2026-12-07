---
"slidebreeze": patch
---

`slidebreeze check [folder]`: opens the presentation in a headless Chromium at 1920×1080, shows every
slide in every step in its final state and saves a screenshot of each in
`.slidebreeze/check/<slide>@<step>.png`. It reports text that goes past the canvas or its box, text
below WCAG AA contrast (measured on the screenshot, so also over images and gradients; a warning
there), images that do not load (also CSS `url()`), slides that show an error, console errors and
warnings, uncaught exceptions and blocked remote resources. Each problem names the file, the
`text.yaml` key and line, the slide, the step and a hint. `--slide <id>` checks one slide, `--json`
prints one JSON object for agents, and errors exit with code 1. Nothing leaves the computer: every
request outside the local server is blocked. The first run downloads Chromium (~150 MB) into
Playwright's shared cache; `dev` and `build` never load it. In `dev`, elements that show a YAML value
carry `data-slidebreeze-file` and `data-slidebreeze-key`; the final HTML does not.
