# slidebreeze

## 1.0.0

### Major Changes

- 8a51283: SlideBreeze 1.0: new animation presets (`split-words`, `typewriter`, `ken-burns`, `code-reveal`,
  a springier `pop`) with `animate-delay`/`animate-duration` attributes; optional visuals
  `ProgressBar`, `Timeline`, `Hotspot`, `Compare` and `ZoomPan`; overview captions and
  `build --no-index`; an optional `theme.dark` with an audience dark/light toggle (button and key T,
  `build --no-toggle`); optional top-level `sections` with generated chapter covers,
  `showSectionProgress` and `sectionBreak`; and the commands `add image`, `inspect` and `thumbnail`.
  `slidebreeze pdf` is vector by default again, as spec §15 says (selectable text); `--raster` gives
  screenshots and `--vector` stays as an alias. Existing decks keep working unchanged.

## 0.7.0

No changes in this release.

## 0.6.0

### Minor Changes

- 1b693f7: Make PDF export raster by default so text is not selectable in the output file. Add --vector to opt into the previous vector/selectable-text behaviour. Keep --raster working as a no-op alias.

## 0.5.0

### Minor Changes

- 59a199d: Add PDF export, print styles, accessibility checks, performance tests, and two reference examples (Radar editorial workflow and Adapter Lab 3D explainer).
  
  **PDF export (`slidebreeze pdf`)**
  
  Export the full presentation or a page range to a vector PDF. Options:
  - `--steps`: one page per step, not per slide.
  - `--notes`: speaker notes as A4 portrait pages instead of slides.
  - `--raster`: rasterize each step at 3840×2160 for maximum visual fidelity.
  - `--slides 2,3`: export a subset of slides.
  
  **Print styles**
  
  Ctrl+P / Cmd+P prints the current slide at its natural aspect ratio, without the navigation chrome. Accessibility overlays and dev tools are excluded from the printed output.
  
  **`slidebreeze check` visual validation**
  
  Takes a headless Chromium screenshot at every slide step and reports console errors, warnings and blocked network requests as a machine-readable JSON report. Runs cold from an installed package without a Vite cache.
  
  **`slidebreeze validate` static review**
  
  Checks YAML content, TypeScript types and slide configuration before opening a browser. Writes the per-slide text type definitions that `tsc` and your editor use.
  
  **Accessibility and performance tests**
  
  The framework ships a full keyboard-navigation, focus-ring, focus-trap and semantic-announcement test suite (Chromium and Firefox). A load-time and large-deck performance suite guards the startup budget.
  
  **Reference examples**
  
  - `examples/radar/`: 9-slide editorial workflow deck with animated diagrams, zoom highlights and a progressive story arc. Recipe in `docs/en/visual-storytelling.md`.
  - `examples/adapter-lab/`: 8-slide technical explainer with an optional Three.js scene, matrix visualizations, code panels, animated charts and data comparisons.

## 0.4.1

### Patch Changes

- 7cb3eca: Keep the already-bundled SDK out of Vite dependency prebundling and wait across startup reloads when checking a cold installed presentation. Avoid destroyed execution contexts while retaining consumer dependency optimization, structured error reporting and existing PDF readiness behavior.
- 52a5abd: Regenerate dev preview modules after manifest and global stylesheet changes using Vite public module graph APIs, and canonicalize watcher paths on Windows and through aliased project roots.
- 2542f7d: Precompose the showcase closing glow against its opaque theme background for printing, avoiding the gradient transparency lost by native WebKit/Quartz. Keep on-screen OKLab colors and theme variables unchanged; document the narrowly scoped disjoint-tile fallback.
- 74dcbd7: Complete public package metadata and documentation, and preserve the template's .gitignore in the creator tarball without shipping generated caches or output.
- c590648: Fit browser-printed slides to narrower paper such as A4 landscape without clipping their right edge. Preserve the default CLI PDF page size and print cleanup behavior.

## 0.4.0

### Minor Changes

- Compile packages for npm publish; fix `pnpm create slidebreeze` from npm.
  
  **Build pipeline (S1, S2)**
  
  Both `slidebreeze` and `create-slidebreeze` now ship compiled JavaScript in `dist/` instead of TypeScript source. The `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` error that broke `pnpm create slidebreeze` and the `slidebreeze` CLI when installed from npm is fixed.
  
  - `slidebreeze`: `tsdown` compiles `src/ → dist/` (ESM `.mjs` + `.d.mts`). `publishConfig` overrides `bin` and `exports` to `dist/` on publish; the monorepo bin stays on `src/cli/bin.ts` (Node 22 type-stripping) so the dev workflow is unchanged.
  - `create-slidebreeze`: same treatment; the `template/` folder (copy of `templates/default/`) is now bundled inside the package so `pnpm create slidebreeze` works offline without cloning the repo.
  - Vite plugin: `runtimeFile()` now resolves to `dist/runtime/*.mjs` when running from the compiled package, fixing "Could not load …/src/runtime/icons.ts" during `slidebreeze build` in npm-installed projects.
  
  **Dependency update**
  
  - `vite` bumped from 8.4.1 to 8.4.2.

## 0.3.0

### Minor Changes

- 93a45ce: Add optional step-directed cameras, layers and annotations with static-copy poses. Allocate scene
  renderers only on shown slides, dispose hidden renderers, and recreate them on revisit so long
  decks do not eagerly allocate every scene. Preserve pause, fallback and reduced-motion behavior.
- 9a6489e: Add optional source-led outline.yaml planning and a read-only outline command with source, count,
  composition and completion diagnostics. Guide agents to size the story from material and audience,
  not a fixed slides-per-minute rule or a universal minimum.
- fe2b460: Add optional cueStage phase coordination on the existing scene lifecycle and semantic CodePanel views for literal authored code with validated one-based line selections.
- 141f907: Add optional matrix product snapshots and a caller-labeled matrix/contribution view with semantic axis headers, validated arithmetic and namespaced styling hooks.
- 97a8deb: Add optional visual components, geometry, sequence and contextual zoom helpers, plus a generic
  scene lifecycle with static-copy fallbacks. Add conservative graphic-alt authoring diagnostics.
  Keep the default runtime bundle unchanged; migrate the reference decks to the public APIs.
- c55075d: Full build. `slidebreeze build` now optimizes images (3840 px at most on the longer side, WebP when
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
- d2c3f95: Add optional parameter-driven explanations with labelled native range controls, pure computed
  views, atomic/reentrancy-safe updates, reset and static current/default-state export snapshots.
  No timer, network request, storage or import-time element registration is added.
- 7426763: Add opt-in shared-entity visual continuity between adjacent slides, with logical canvas geometry,
  interruption cleanup, reduced-motion/jump fallbacks and inert final-state copies. Keep the
  navigator and default runtime unchanged.

### Patch Changes

- e4b01b2: Accessibility and performance. Links, buttons and fields of a slide reached with Tab show a clear
  ring in the theme's `text` color (a slide may set its own); Tab only visits the slide on screen, and
  when the slide that had the focus is left, the focus moves to the canvas instead of getting lost.
  Each slide is a group named by its number ("3 / 5") for screen readers, and entering a slide
  announces its number and first heading, once (revealing steps announces nothing). `validate` has two
  new rules: `img-alt` (error, an `<img>` without `alt`; `alt=""` marks a decorative image) and
  `tabindex` (warning, a `tabindex` above 0). `check` has a new rule, `slide-title` (warning, a slide
  with no heading at its last step that people can see or screen readers can read). New tests hold the
  final HTML to fixed thresholds: the first slide on screen with its fonts in under 1 s (also in a
  deck of 50 slides), no animation frame over 50 ms, and a budget for the runtime's code.
- b2d4c20: Animations. `animate` says how an element appears and `step` says when: without a step it animates
  when the slide is entered going forward, with one when its step is revealed, and a step without
  `animate` fades in. Presets: `fade`, `fade-up`, `fade-down`, `fade-left`, `fade-right`, `zoom`,
  `blur`, `pop`, plus `draw` (SVG strokes), `count` (numbers from `text.yaml`, read with the
  separators of `lang`, digits of fixed width and the final width reserved) and `grow` / `grow-x`
  (bars). An unknown name is an error in place of the slide, with a suggestion. `stagger={ms}`
  delays the children that appear together, and with `animate` on the same element plays it on each
  child. Custom animations: `animate={{ from: { opacity, x, y, scale, rotate, blur }, duration,
  delay, easing }}`, with other keys refused by the types. Transitions between slides (`none`,
  `fade`, `slide`, `zoom`) use the transition of the slide being entered and reverse `slide` going
  back. Everything uses the Web Animations API with one 500 ms ease-out (1200 ms for `count`), jumps
  to its end when you navigate fast, never animates when going back or opening at an address, and
  becomes a 200 ms fade with `prefers-reduced-motion`.
- 00e7773: Slides are drawn on a fixed 1920×1080 canvas that is scaled to fit the window, centered and refitted
  on resize. The space around it is filled with a band color derived from `theme.colors.bg` (same hue,
  darker, never pure black), or with `theme.letterbox` when it is set.
- 7d64e1b: `slidebreeze check [folder]`: opens the presentation in a headless Chromium at 1920×1080, shows every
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
- 3f72db7: The `slidebreeze` command. `slidebreeze dev [folder]` previews a presentation with no
  `vite.config.ts` (options `--port` and `--open`); a slide that does not compile shows its error in
  place of that slide, with `file:line:column`, the code around it and a hint, while the other slides
  keep working, and the slide comes back without a reload when the fix is saved. Errors of the whole
  presentation (`presentation.json`, the theme, `styles/global.css`) show over the canvas instead of
  Vite's overlay, and the terminal prints the same message. `slidebreeze build [folder]` writes
  `output/<id>.html` and reports errors without stack traces. `slidebreeze add slide <name>` creates
  `slides/NN-<name>/` from base files and adds it to `presentation.json`, at the end or after another
  slide with `--after <id>`. `--help`, `--version`, suggestions for mistyped commands and exit code 1
  on errors. Vite is now a dependency of the package, so projects do not install it.
- 3717c88: Add a source-backed 36-slide feature tour with editorial planning, continuity, native interactive
  explanations and step-directed DOM scenes. Document the optional APIs and their static/export
  contracts in the agent template and mirrored guides.
- c288189: Add the JSX runtime (JSX → DOM without React), `defineSlide` with `text` loaded from each slide's
  `text.yaml`, rich text (`**bold**`, `*italic*`), image paths resolved from the slide folder, and a
  Vite plugin that serves the first slide of `presentation.json` in `dev`.
  Slides can type their texts with `import type { Text } from "./text.yaml"` and
  `defineSlide<Text>(...)`: types are generated from each `text.yaml` into `.slidebreeze/types/`.
- 0859485: Set an interactive parameter interval as the native input step rather than the JSX slide-reveal
  directive. Controls remain visible at slide entry and keyboard increments use the authored interval.
- cf18910: New command `slidebreeze pdf [folder]`. It builds the final HTML like `build`, prints it with
  headless Chromium (no network: any request but the file itself is blocked and reported) and writes
  a vector PDF to `output/pdf/<id>.pdf`: one 1920 × 1080 px page per slide in its final state, with
  selectable text, clickable links and the theme fonts embedded. `--steps` gives one page per step
  (`<id>-steps.pdf`), `--notes` A4 portrait pages with the slide above its speaker notes
  (`<id>-notes.pdf`), `--slides 3`, `2-4` or `1,3,5-7` only some slides, and `--raster` pages made of
  screenshots at twice the size. A failing build, a page error or a wrong option exits with code 1
  and leaves no PDF. Like `check`, it downloads Chromium the first time.
- a17da84: `presentation.json` is now checked with a schema: `id`, `title` and `slides` are required, `lang`
  defaults to `"en"` and `transition` to `"fade"`, unknown keys are errors with a "Did you mean"
  hint, slide ids and folders must be unique and folders must exist with `slide.tsx` and `text.yaml`,
  and a section may not come back after other slides. Every error names the file, the field and what
  to write; `dev` shows it in Vite's overlay. The package publishes `schema/presentation.schema.json`
  for editor autocompletion. A presentation now mounts all its slides, in the order of
  `presentation.json`, and `dev` hot-updates each slide on its own.
- 7f662fa: Printing. Ctrl+P / Cmd+P on the final HTML gives one 16:9 page of 1920 × 1080 px per slide, with
  no bands or margins and the slide backgrounds printed as they look. Every slide prints in its final
  state, also the ones never visited: every step revealed and every animation finished, `draw`,
  `count` and `grow` included. The progress bar, the overview and the focus are left out, and a
  video prints as its poster or else its first frame. Closing the print dialog leaves the presentation
  on the same slide and step, without replaying anything. Nothing is loaded from the network.
- e1fab3c: Document visual-storytelling recipes with complete editorial and optional 3D example decks.
  Keep live scenes local to their deck, with semantic stills for offline overview and PDF output.
- a3f8bbb: The showcase is now the five-slide demo of the engine: an editorial cover, a problem slide with an
  asymmetric layout, data with counted metrics and animated charts, a pipeline diagram drawn step by
  step, and a closing with a custom entrance. It uses every animation preset, the four transitions,
  the theme, a slide `style.css`, `styles/global.css`, Lucide icons, an image and the progress bar,
  and its reference screenshots guard the framework against visual regressions.
- e3d0097: A first build turns a presentation into one self-contained file, `output/<id>.html`, that opens with
  a double click and works offline: code, styles, images and theme fonts are all inlined. Theme fonts
  are read from `assets/fonts/<Family>-<weight>.woff2` and embedded in both `dev` and the final HTML.
- c08b900: Steps and navigation. `step={n}` (a whole number above 0) hides an element until "next" reveals
  it; elements with the same number appear together and a hidden step keeps its place. → / PageDown,
  a click on the right half or a swipe left go forward; ← / PageUp, the left half or a swipe right go
  back, and going back to a slide shows it complete. F toggles fullscreen and H opens an overview of
  every slide grouped by section (click or Enter to open one, Escape to close). Clicks on links,
  buttons, media and form fields never navigate. The address keeps the position as `#/slide/step`
  without adding history entries, also from the offline file. `"progress": true` in
  `presentation.json` adds a thin progress bar at the bottom of the canvas.
- 31cd64d: Styles, theme, fonts and icons. Tailwind v4 is built in: classes are read from each slide's code
  and only the ones used are embedded in the single HTML. The theme of `presentation.json` becomes
  Tailwind theme variables, so `bg-accent`, `text-muted` or `font-heading` paint its values. Sizes
  are doubled for the 1920 px canvas (1 rem = 32 px: `text-base` is 32 px, `p-1` 8 px), and screen
  variants (`sm:` to `2xl:`) and `dark:` generate nothing, so a slide looks the same everywhere.
  Slides start from Tailwind's reset, with 96/72/48 px `h1`–`h3` and 32 px text when they have no
  classes. A slide's optional `style.css` applies only to that slide, `@keyframes` included, and
  `styles/global.css` goes through Tailwind (`@apply`, `@utility`) inside the canvas; neither may
  style `html`, `body` or `:root`, nor use `@theme`. Inter (OFL) is bundled as the default font.
  Icons come from Lucide: `import { ArrowRight } from "slidebreeze/icons"`, inline SVG in the text
  color, only the imported ones embedded.
- ab15373: `slidebreeze validate [folder]`: a static review of the presentation, without a browser, in well
  under a second. It reports `presentation.json` and slide folder problems, files that do not parse,
  texts the design reads that `text.yaml` lacks (error) and keys no design reads (warning, except
  `notes`), text written in the code instead of `text.yaml`, image paths that do not exist, `count`
  values that cannot be read with the `lang`, `html`/`body`/`:root`/`@theme` in CSS, viewport units
  (`vw`, `vh`, `h-screen`…), Tailwind variants that depend on the device, media queries on the window,
  hex colors repeated across slides, external links, remote resources and remote CSS `@import`. The
  report is readable text with colors, or one JSON object with `--json`: each issue has its severity,
  rule, `file:line:column`, YAML key and hint. Errors exit with 1, warnings with 0. `--slide <id>`
  reports one slide. It also writes the `text.yaml` types in `.slidebreeze/types/`.

## 0.2.0

### Minor Changes

- 93a45ce: Add optional step-directed cameras, layers and annotations with static-copy poses. Allocate scene
  renderers only on shown slides, dispose hidden renderers, and recreate them on revisit so long
  decks do not eagerly allocate every scene. Preserve pause, fallback and reduced-motion behavior.
- 9a6489e: Add optional source-led outline.yaml planning and a read-only outline command with source, count,
  composition and completion diagnostics. Guide agents to size the story from material and audience,
  not a fixed slides-per-minute rule or a universal minimum.
- fe2b460: Add optional cueStage phase coordination on the existing scene lifecycle and semantic CodePanel views for literal authored code with validated one-based line selections.
- 141f907: Add optional matrix product snapshots and a caller-labeled matrix/contribution view with semantic axis headers, validated arithmetic and namespaced styling hooks.
- 97a8deb: Add optional visual components, geometry, sequence and contextual zoom helpers, plus a generic
  scene lifecycle with static-copy fallbacks. Add conservative graphic-alt authoring diagnostics.
  Keep the default runtime bundle unchanged; migrate the reference decks to the public APIs.
- c55075d: Full build. `slidebreeze build` now optimizes images (3840 px at most on the longer side, WebP when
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
- d2c3f95: Add optional parameter-driven explanations with labelled native range controls, pure computed
  views, atomic/reentrancy-safe updates, reset and static current/default-state export snapshots.
  No timer, network request, storage or import-time element registration is added.
- 7426763: Add opt-in shared-entity visual continuity between adjacent slides, with logical canvas geometry,
  interruption cleanup, reduced-motion/jump fallbacks and inert final-state copies. Keep the
  navigator and default runtime unchanged.

### Patch Changes

- e4b01b2: Accessibility and performance. Links, buttons and fields of a slide reached with Tab show a clear
  ring in the theme's `text` color (a slide may set its own); Tab only visits the slide on screen, and
  when the slide that had the focus is left, the focus moves to the canvas instead of getting lost.
  Each slide is a group named by its number ("3 / 5") for screen readers, and entering a slide
  announces its number and first heading, once (revealing steps announces nothing). `validate` has two
  new rules: `img-alt` (error, an `<img>` without `alt`; `alt=""` marks a decorative image) and
  `tabindex` (warning, a `tabindex` above 0). `check` has a new rule, `slide-title` (warning, a slide
  with no heading at its last step that people can see or screen readers can read). New tests hold the
  final HTML to fixed thresholds: the first slide on screen with its fonts in under 1 s (also in a
  deck of 50 slides), no animation frame over 50 ms, and a budget for the runtime's code.
- b2d4c20: Animations. `animate` says how an element appears and `step` says when: without a step it animates
  when the slide is entered going forward, with one when its step is revealed, and a step without
  `animate` fades in. Presets: `fade`, `fade-up`, `fade-down`, `fade-left`, `fade-right`, `zoom`,
  `blur`, `pop`, plus `draw` (SVG strokes), `count` (numbers from `text.yaml`, read with the
  separators of `lang`, digits of fixed width and the final width reserved) and `grow` / `grow-x`
  (bars). An unknown name is an error in place of the slide, with a suggestion. `stagger={ms}`
  delays the children that appear together, and with `animate` on the same element plays it on each
  child. Custom animations: `animate={{ from: { opacity, x, y, scale, rotate, blur }, duration,
  delay, easing }}`, with other keys refused by the types. Transitions between slides (`none`,
  `fade`, `slide`, `zoom`) use the transition of the slide being entered and reverse `slide` going
  back. Everything uses the Web Animations API with one 500 ms ease-out (1200 ms for `count`), jumps
  to its end when you navigate fast, never animates when going back or opening at an address, and
  becomes a 200 ms fade with `prefers-reduced-motion`.
- 00e7773: Slides are drawn on a fixed 1920×1080 canvas that is scaled to fit the window, centered and refitted
  on resize. The space around it is filled with a band color derived from `theme.colors.bg` (same hue,
  darker, never pure black), or with `theme.letterbox` when it is set.
- 7d64e1b: `slidebreeze check [folder]`: opens the presentation in a headless Chromium at 1920×1080, shows every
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
- 3f72db7: The `slidebreeze` command. `slidebreeze dev [folder]` previews a presentation with no
  `vite.config.ts` (options `--port` and `--open`); a slide that does not compile shows its error in
  place of that slide, with `file:line:column`, the code around it and a hint, while the other slides
  keep working, and the slide comes back without a reload when the fix is saved. Errors of the whole
  presentation (`presentation.json`, the theme, `styles/global.css`) show over the canvas instead of
  Vite's overlay, and the terminal prints the same message. `slidebreeze build [folder]` writes
  `output/<id>.html` and reports errors without stack traces. `slidebreeze add slide <name>` creates
  `slides/NN-<name>/` from base files and adds it to `presentation.json`, at the end or after another
  slide with `--after <id>`. `--help`, `--version`, suggestions for mistyped commands and exit code 1
  on errors. Vite is now a dependency of the package, so projects do not install it.
- 3717c88: Add a source-backed 36-slide feature tour with editorial planning, continuity, native interactive
  explanations and step-directed DOM scenes. Document the optional APIs and their static/export
  contracts in the agent template and mirrored guides.
- c288189: Add the JSX runtime (JSX → DOM without React), `defineSlide` with `text` loaded from each slide's
  `text.yaml`, rich text (`**bold**`, `*italic*`), image paths resolved from the slide folder, and a
  Vite plugin that serves the first slide of `presentation.json` in `dev`.
  Slides can type their texts with `import type { Text } from "./text.yaml"` and
  `defineSlide<Text>(...)`: types are generated from each `text.yaml` into `.slidebreeze/types/`.
- 0859485: Set an interactive parameter interval as the native input step rather than the JSX slide-reveal
  directive. Controls remain visible at slide entry and keyboard increments use the authored interval.
- cf18910: New command `slidebreeze pdf [folder]`. It builds the final HTML like `build`, prints it with
  headless Chromium (no network: any request but the file itself is blocked and reported) and writes
  a vector PDF to `output/pdf/<id>.pdf`: one 1920 × 1080 px page per slide in its final state, with
  selectable text, clickable links and the theme fonts embedded. `--steps` gives one page per step
  (`<id>-steps.pdf`), `--notes` A4 portrait pages with the slide above its speaker notes
  (`<id>-notes.pdf`), `--slides 3`, `2-4` or `1,3,5-7` only some slides, and `--raster` pages made of
  screenshots at twice the size. A failing build, a page error or a wrong option exits with code 1
  and leaves no PDF. Like `check`, it downloads Chromium the first time.
- a17da84: `presentation.json` is now checked with a schema: `id`, `title` and `slides` are required, `lang`
  defaults to `"en"` and `transition` to `"fade"`, unknown keys are errors with a "Did you mean"
  hint, slide ids and folders must be unique and folders must exist with `slide.tsx` and `text.yaml`,
  and a section may not come back after other slides. Every error names the file, the field and what
  to write; `dev` shows it in Vite's overlay. The package publishes `schema/presentation.schema.json`
  for editor autocompletion. A presentation now mounts all its slides, in the order of
  `presentation.json`, and `dev` hot-updates each slide on its own.
- 7f662fa: Printing. Ctrl+P / Cmd+P on the final HTML gives one 16:9 page of 1920 × 1080 px per slide, with
  no bands or margins and the slide backgrounds printed as they look. Every slide prints in its final
  state, also the ones never visited: every step revealed and every animation finished, `draw`,
  `count` and `grow` included. The progress bar, the overview and the focus are left out, and a
  video prints as its poster or else its first frame. Closing the print dialog leaves the presentation
  on the same slide and step, without replaying anything. Nothing is loaded from the network.
- e1fab3c: Document visual-storytelling recipes with complete editorial and optional 3D example decks.
  Keep live scenes local to their deck, with semantic stills for offline overview and PDF output.
- a3f8bbb: The showcase is now the five-slide demo of the engine: an editorial cover, a problem slide with an
  asymmetric layout, data with counted metrics and animated charts, a pipeline diagram drawn step by
  step, and a closing with a custom entrance. It uses every animation preset, the four transitions,
  the theme, a slide `style.css`, `styles/global.css`, Lucide icons, an image and the progress bar,
  and its reference screenshots guard the framework against visual regressions.
- e3d0097: A first build turns a presentation into one self-contained file, `output/<id>.html`, that opens with
  a double click and works offline: code, styles, images and theme fonts are all inlined. Theme fonts
  are read from `assets/fonts/<Family>-<weight>.woff2` and embedded in both `dev` and the final HTML.
- c08b900: Steps and navigation. `step={n}` (a whole number above 0) hides an element until "next" reveals
  it; elements with the same number appear together and a hidden step keeps its place. → / PageDown,
  a click on the right half or a swipe left go forward; ← / PageUp, the left half or a swipe right go
  back, and going back to a slide shows it complete. F toggles fullscreen and H opens an overview of
  every slide grouped by section (click or Enter to open one, Escape to close). Clicks on links,
  buttons, media and form fields never navigate. The address keeps the position as `#/slide/step`
  without adding history entries, also from the offline file. `"progress": true` in
  `presentation.json` adds a thin progress bar at the bottom of the canvas.
- 31cd64d: Styles, theme, fonts and icons. Tailwind v4 is built in: classes are read from each slide's code
  and only the ones used are embedded in the single HTML. The theme of `presentation.json` becomes
  Tailwind theme variables, so `bg-accent`, `text-muted` or `font-heading` paint its values. Sizes
  are doubled for the 1920 px canvas (1 rem = 32 px: `text-base` is 32 px, `p-1` 8 px), and screen
  variants (`sm:` to `2xl:`) and `dark:` generate nothing, so a slide looks the same everywhere.
  Slides start from Tailwind's reset, with 96/72/48 px `h1`–`h3` and 32 px text when they have no
  classes. A slide's optional `style.css` applies only to that slide, `@keyframes` included, and
  `styles/global.css` goes through Tailwind (`@apply`, `@utility`) inside the canvas; neither may
  style `html`, `body` or `:root`, nor use `@theme`. Inter (OFL) is bundled as the default font.
  Icons come from Lucide: `import { ArrowRight } from "slidebreeze/icons"`, inline SVG in the text
  color, only the imported ones embedded.
- ab15373: `slidebreeze validate [folder]`: a static review of the presentation, without a browser, in well
  under a second. It reports `presentation.json` and slide folder problems, files that do not parse,
  texts the design reads that `text.yaml` lacks (error) and keys no design reads (warning, except
  `notes`), text written in the code instead of `text.yaml`, image paths that do not exist, `count`
  values that cannot be read with the `lang`, `html`/`body`/`:root`/`@theme` in CSS, viewport units
  (`vw`, `vh`, `h-screen`…), Tailwind variants that depend on the device, media queries on the window,
  hex colors repeated across slides, external links, remote resources and remote CSS `@import`. The
  report is readable text with colors, or one JSON object with `--json`: each issue has its severity,
  rule, `file:line:column`, YAML key and hint. Errors exit with 1, warnings with 0. `--slide <id>`
  reports one slide. It also writes the `text.yaml` types in `.slidebreeze/types/`.

## 0.1.0

### Minor Changes

- 93a45ce: Add optional step-directed cameras, layers and annotations with static-copy poses. Allocate scene
  renderers only on shown slides, dispose hidden renderers, and recreate them on revisit so long
  decks do not eagerly allocate every scene. Preserve pause, fallback and reduced-motion behavior.
- 9a6489e: Add optional source-led outline.yaml planning and a read-only outline command with source, count,
  composition and completion diagnostics. Guide agents to size the story from material and audience,
  not a fixed slides-per-minute rule or a universal minimum.
- fe2b460: Add optional cueStage phase coordination on the existing scene lifecycle and semantic CodePanel views for literal authored code with validated one-based line selections.
- 141f907: Add optional matrix product snapshots and a caller-labeled matrix/contribution view with semantic axis headers, validated arithmetic and namespaced styling hooks.
- 97a8deb: Add optional visual components, geometry, sequence and contextual zoom helpers, plus a generic
  scene lifecycle with static-copy fallbacks. Add conservative graphic-alt authoring diagnostics.
  Keep the default runtime bundle unchanged; migrate the reference decks to the public APIs.
- c55075d: Full build. `slidebreeze build` now optimizes images (3840 px at most on the longer side, WebP when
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
- d2c3f95: Add optional parameter-driven explanations with labelled native range controls, pure computed
  views, atomic/reentrancy-safe updates, reset and static current/default-state export snapshots.
  No timer, network request, storage or import-time element registration is added.
- 7426763: Add opt-in shared-entity visual continuity between adjacent slides, with logical canvas geometry,
  interruption cleanup, reduced-motion/jump fallbacks and inert final-state copies. Keep the
  navigator and default runtime unchanged.

### Patch Changes

- e4b01b2: Accessibility and performance. Links, buttons and fields of a slide reached with Tab show a clear
  ring in the theme's `text` color (a slide may set its own); Tab only visits the slide on screen, and
  when the slide that had the focus is left, the focus moves to the canvas instead of getting lost.
  Each slide is a group named by its number ("3 / 5") for screen readers, and entering a slide
  announces its number and first heading, once (revealing steps announces nothing). `validate` has two
  new rules: `img-alt` (error, an `<img>` without `alt`; `alt=""` marks a decorative image) and
  `tabindex` (warning, a `tabindex` above 0). `check` has a new rule, `slide-title` (warning, a slide
  with no heading at its last step that people can see or screen readers can read). New tests hold the
  final HTML to fixed thresholds: the first slide on screen with its fonts in under 1 s (also in a
  deck of 50 slides), no animation frame over 50 ms, and a budget for the runtime's code.
- b2d4c20: Animations. `animate` says how an element appears and `step` says when: without a step it animates
  when the slide is entered going forward, with one when its step is revealed, and a step without
  `animate` fades in. Presets: `fade`, `fade-up`, `fade-down`, `fade-left`, `fade-right`, `zoom`,
  `blur`, `pop`, plus `draw` (SVG strokes), `count` (numbers from `text.yaml`, read with the
  separators of `lang`, digits of fixed width and the final width reserved) and `grow` / `grow-x`
  (bars). An unknown name is an error in place of the slide, with a suggestion. `stagger={ms}`
  delays the children that appear together, and with `animate` on the same element plays it on each
  child. Custom animations: `animate={{ from: { opacity, x, y, scale, rotate, blur }, duration,
  delay, easing }}`, with other keys refused by the types. Transitions between slides (`none`,
  `fade`, `slide`, `zoom`) use the transition of the slide being entered and reverse `slide` going
  back. Everything uses the Web Animations API with one 500 ms ease-out (1200 ms for `count`), jumps
  to its end when you navigate fast, never animates when going back or opening at an address, and
  becomes a 200 ms fade with `prefers-reduced-motion`.
- 00e7773: Slides are drawn on a fixed 1920×1080 canvas that is scaled to fit the window, centered and refitted
  on resize. The space around it is filled with a band color derived from `theme.colors.bg` (same hue,
  darker, never pure black), or with `theme.letterbox` when it is set.
- 7d64e1b: `slidebreeze check [folder]`: opens the presentation in a headless Chromium at 1920×1080, shows every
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
- 3f72db7: The `slidebreeze` command. `slidebreeze dev [folder]` previews a presentation with no
  `vite.config.ts` (options `--port` and `--open`); a slide that does not compile shows its error in
  place of that slide, with `file:line:column`, the code around it and a hint, while the other slides
  keep working, and the slide comes back without a reload when the fix is saved. Errors of the whole
  presentation (`presentation.json`, the theme, `styles/global.css`) show over the canvas instead of
  Vite's overlay, and the terminal prints the same message. `slidebreeze build [folder]` writes
  `output/<id>.html` and reports errors without stack traces. `slidebreeze add slide <name>` creates
  `slides/NN-<name>/` from base files and adds it to `presentation.json`, at the end or after another
  slide with `--after <id>`. `--help`, `--version`, suggestions for mistyped commands and exit code 1
  on errors. Vite is now a dependency of the package, so projects do not install it.
- 3717c88: Add a source-backed 36-slide feature tour with editorial planning, continuity, native interactive
  explanations and step-directed DOM scenes. Document the optional APIs and their static/export
  contracts in the agent template and mirrored guides.
- c288189: Add the JSX runtime (JSX → DOM without React), `defineSlide` with `text` loaded from each slide's
  `text.yaml`, rich text (`**bold**`, `*italic*`), image paths resolved from the slide folder, and a
  Vite plugin that serves the first slide of `presentation.json` in `dev`.
  Slides can type their texts with `import type { Text } from "./text.yaml"` and
  `defineSlide<Text>(...)`: types are generated from each `text.yaml` into `.slidebreeze/types/`.
- 0859485: Set an interactive parameter interval as the native input step rather than the JSX slide-reveal
  directive. Controls remain visible at slide entry and keyboard increments use the authored interval.
- cf18910: New command `slidebreeze pdf [folder]`. It builds the final HTML like `build`, prints it with
  headless Chromium (no network: any request but the file itself is blocked and reported) and writes
  a vector PDF to `output/pdf/<id>.pdf`: one 1920 × 1080 px page per slide in its final state, with
  selectable text, clickable links and the theme fonts embedded. `--steps` gives one page per step
  (`<id>-steps.pdf`), `--notes` A4 portrait pages with the slide above its speaker notes
  (`<id>-notes.pdf`), `--slides 3`, `2-4` or `1,3,5-7` only some slides, and `--raster` pages made of
  screenshots at twice the size. A failing build, a page error or a wrong option exits with code 1
  and leaves no PDF. Like `check`, it downloads Chromium the first time.
- a17da84: `presentation.json` is now checked with a schema: `id`, `title` and `slides` are required, `lang`
  defaults to `"en"` and `transition` to `"fade"`, unknown keys are errors with a "Did you mean"
  hint, slide ids and folders must be unique and folders must exist with `slide.tsx` and `text.yaml`,
  and a section may not come back after other slides. Every error names the file, the field and what
  to write; `dev` shows it in Vite's overlay. The package publishes `schema/presentation.schema.json`
  for editor autocompletion. A presentation now mounts all its slides, in the order of
  `presentation.json`, and `dev` hot-updates each slide on its own.
- 7f662fa: Printing. Ctrl+P / Cmd+P on the final HTML gives one 16:9 page of 1920 × 1080 px per slide, with
  no bands or margins and the slide backgrounds printed as they look. Every slide prints in its final
  state, also the ones never visited: every step revealed and every animation finished, `draw`,
  `count` and `grow` included. The progress bar, the overview and the focus are left out, and a
  video prints as its poster or else its first frame. Closing the print dialog leaves the presentation
  on the same slide and step, without replaying anything. Nothing is loaded from the network.
- e1fab3c: Document visual-storytelling recipes with complete editorial and optional 3D example decks.
  Keep live scenes local to their deck, with semantic stills for offline overview and PDF output.
- a3f8bbb: The showcase is now the five-slide demo of the engine: an editorial cover, a problem slide with an
  asymmetric layout, data with counted metrics and animated charts, a pipeline diagram drawn step by
  step, and a closing with a custom entrance. It uses every animation preset, the four transitions,
  the theme, a slide `style.css`, `styles/global.css`, Lucide icons, an image and the progress bar,
  and its reference screenshots guard the framework against visual regressions.
- e3d0097: A first build turns a presentation into one self-contained file, `output/<id>.html`, that opens with
  a double click and works offline: code, styles, images and theme fonts are all inlined. Theme fonts
  are read from `assets/fonts/<Family>-<weight>.woff2` and embedded in both `dev` and the final HTML.
- c08b900: Steps and navigation. `step={n}` (a whole number above 0) hides an element until "next" reveals
  it; elements with the same number appear together and a hidden step keeps its place. → / PageDown,
  a click on the right half or a swipe left go forward; ← / PageUp, the left half or a swipe right go
  back, and going back to a slide shows it complete. F toggles fullscreen and H opens an overview of
  every slide grouped by section (click or Enter to open one, Escape to close). Clicks on links,
  buttons, media and form fields never navigate. The address keeps the position as `#/slide/step`
  without adding history entries, also from the offline file. `"progress": true` in
  `presentation.json` adds a thin progress bar at the bottom of the canvas.
- 31cd64d: Styles, theme, fonts and icons. Tailwind v4 is built in: classes are read from each slide's code
  and only the ones used are embedded in the single HTML. The theme of `presentation.json` becomes
  Tailwind theme variables, so `bg-accent`, `text-muted` or `font-heading` paint its values. Sizes
  are doubled for the 1920 px canvas (1 rem = 32 px: `text-base` is 32 px, `p-1` 8 px), and screen
  variants (`sm:` to `2xl:`) and `dark:` generate nothing, so a slide looks the same everywhere.
  Slides start from Tailwind's reset, with 96/72/48 px `h1`–`h3` and 32 px text when they have no
  classes. A slide's optional `style.css` applies only to that slide, `@keyframes` included, and
  `styles/global.css` goes through Tailwind (`@apply`, `@utility`) inside the canvas; neither may
  style `html`, `body` or `:root`, nor use `@theme`. Inter (OFL) is bundled as the default font.
  Icons come from Lucide: `import { ArrowRight } from "slidebreeze/icons"`, inline SVG in the text
  color, only the imported ones embedded.
- ab15373: `slidebreeze validate [folder]`: a static review of the presentation, without a browser, in well
  under a second. It reports `presentation.json` and slide folder problems, files that do not parse,
  texts the design reads that `text.yaml` lacks (error) and keys no design reads (warning, except
  `notes`), text written in the code instead of `text.yaml`, image paths that do not exist, `count`
  values that cannot be read with the `lang`, `html`/`body`/`:root`/`@theme` in CSS, viewport units
  (`vw`, `vh`, `h-screen`…), Tailwind variants that depend on the device, media queries on the window,
  hex colors repeated across slides, external links, remote resources and remote CSS `@import`. The
  report is readable text with colors, or one JSON object with `--json`: each issue has its severity,
  rule, `file:line:column`, YAML key and hint. Errors exit with 1, warnings with 0. `--slide <id>`
  reports one slide. It also writes the `text.yaml` types in `.slidebreeze/types/`.
