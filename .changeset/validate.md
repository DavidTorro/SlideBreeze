---
"slidebreeze": patch
---

`slidebreeze validate [folder]`: a static review of the presentation, without a browser, in well
under a second. It reports `presentation.json` and slide folder problems, files that do not parse,
texts the design reads that `text.yaml` lacks (error) and keys no design reads (warning, except
`notes`), text written in the code instead of `text.yaml`, image paths that do not exist, `count`
values that cannot be read with the `lang`, `html`/`body`/`:root`/`@theme` in CSS, viewport units
(`vw`, `vh`, `h-screen`…), Tailwind variants that depend on the device, media queries on the window,
hex colors repeated across slides, external links, remote resources and remote CSS `@import`. The
report is readable text with colors, or one JSON object with `--json`: each issue has its severity,
rule, `file:line:column`, YAML key and hint. Errors exit with 1, warnings with 0. `--slide <id>`
reports one slide. It also writes the `text.yaml` types in `.slidebreeze/types/`.
