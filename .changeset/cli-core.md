---
"slidebreeze": patch
---

The `slidebreeze` command. `slidebreeze dev [folder]` previews a presentation with no
`vite.config.ts` (options `--port` and `--open`); a slide that does not compile shows its error in
place of that slide, with `file:line:column`, the code around it and a hint, while the other slides
keep working, and the slide comes back without a reload when the fix is saved. Errors of the whole
presentation (`presentation.json`, the theme, `styles/global.css`) show over the canvas instead of
Vite's overlay, and the terminal prints the same message. `slidebreeze build [folder]` writes
`output/<id>.html` and reports errors without stack traces. `slidebreeze add slide <name>` creates
`slides/NN-<name>/` from base files and adds it to `presentation.json`, at the end or after another
slide with `--after <id>`. `--help`, `--version`, suggestions for mistyped commands and exit code 1
on errors. Vite is now a dependency of the package, so projects do not install it.
