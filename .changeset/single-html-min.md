---
"slidebreeze": patch
---

A first build turns a presentation into one self-contained file, `output/<id>.html`, that opens with
a double click and works offline: code, styles, images and theme fonts are all inlined. Theme fonts
are read from `assets/fonts/<Family>-<weight>.woff2` and embedded in both `dev` and the final HTML.
