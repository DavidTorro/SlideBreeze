---
"slidebreeze": patch
---

`presentation.json` is now checked with a schema: `id`, `title` and `slides` are required, `lang`
defaults to `"en"` and `transition` to `"fade"`, unknown keys are errors with a "Did you mean"
hint, slide ids and folders must be unique and folders must exist with `slide.tsx` and `text.yaml`,
and a section may not come back after other slides. Every error names the file, the field and what
to write; `dev` shows it in Vite's overlay. The package publishes `schema/presentation.schema.json`
for editor autocompletion. A presentation now mounts all its slides, in the order of
`presentation.json`, and `dev` hot-updates each slide on its own.
