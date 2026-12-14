---
"slidebreeze": minor
---

Add PDF export, print styles, accessibility checks, performance tests, and two reference examples (Radar editorial workflow and Adapter Lab 3D explainer).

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
