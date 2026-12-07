---
"slidebreeze": minor
---

Full build. `slidebreeze build` now optimizes images (3840 px at most on the longer side, WebP when
lighter, SVG and animated GIF untouched), downloads theme fonts without files from Google Fonts into
`assets/fonts/` with their license (also in `dev`), cuts fonts down to the language subsets the
deck's texts use, and downloads remote images and fonts (from `text.yaml`, `src` in `slide.tsx` and
CSS `url()`), checking that they really are images or fonts, or fails naming the file, the key and
the address. A remote `@import` in CSS is an error with what to do instead. Before writing the file,
the build checks that no address the browser would load is left; links (`<a href>`) are allowed and
clicking one does not change the slide. `text.yaml` paths ending in `.mp4` or `.webm` are videos,
inlined like images; videos imported in `slide.tsx` too. The build warns from 25 MB on, listing what
weighs most, and about videos longer than 30 s. Downloads and processed files are cached in
`.slidebreeze/cache/`.
