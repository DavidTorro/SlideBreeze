# The Adapter Lab

An original eight-slide technical explainer about low-rank adapters, made with SlideBreeze. It
proves that a deck can carry a **real 3D scene** (lit WebGL meshes through Three.js), staged
matrix diagrams, a semantic code block and a data chart, and still ship as one offline HTML file
with a truthful PDF.

## Quick path

From the repository root, after `pnpm install`:

| Command                                 | What it does                                           |
| --------------------------------------- | ------------------------------------------------------ |
| `pnpm --filter adapter-lab dev`         | Live preview with reload on save                       |
| `pnpm --filter adapter-lab typecheck`   | `slidebreeze validate`, then `tsc`                     |
| `pnpm --filter adapter-lab check`       | Screenshots of every step in `.slidebreeze/check/`     |
| `pnpm --filter adapter-lab build`       | `output/adapter-lab.html`, one file, no network        |
| `pnpm --filter adapter-lab pdf`         | `output/pdf/adapter-lab.pdf`, one page per slide       |
| `pnpm --filter adapter-lab test:visual` | Browser tests on the built HTML, offline, plus the PDF |

`check` reports two or three `console-warning` lines from headless Chromium's software WebGL
(SwiftShader): "GPU stall due to ReadPixels". Chromium prints it for any WebGL canvas on screen in
that mode; it is not raised by the deck's code and it is not an error.

## The slides

| #   | Slide      | What it explains                               | Technique                              |
| --- | ---------- | ---------------------------------------------- | -------------------------------------- |
| 1   | Promise    | Freeze W, learn a small update                 | Live 3D scene, Replay and Rotate       |
| 2   | Multiply   | A layer is W · x = y                           | Staged SVG matrices, computed products |
| 3   | Frozen     | W stays, ΔW = B·A arrives                      | 3D scene staged on step 1              |
| 4   | Factor     | A rank-1 update is an outer product            | SVG outer-product table, stagger       |
| 5   | Count      | 16,777,216 against 65,536 numbers              | `count`, bars to scale, semantic table |
| 6   | Code       | The idea in twelve lines                       | `<pre><code>`, line highlights by step |
| 7   | Trade-offs | Size by rank, and why quality must be measured | SVG chart with `draw`, data table      |
| 8   | Closing    | Three things to remember                       | Numbered recap                         |

## How the 3D scene works

The scene lives in this example only. The SlideBreeze runtime, its API and the default template
are unchanged, and Three.js never enters the default runtime.

| Piece                 | File                          | Role                                                      |
| --------------------- | ----------------------------- | --------------------------------------------------------- |
| Scene                 | `components/adapter-scene.ts` | Pure Three.js: geometry, lights, `pose()` and `dispose()` |
| Element `<lab-scene>` | `components/lab-scene.ts`     | Lifecycle, clock, controls, fallback, copies              |
| Still                 | `components/scene-still.tsx`  | The same assembly in isometric SVG, no text               |
| Styles                | `styles/global.css`           | Which of canvas or still shows, and when                  |

**Lifecycle.** Connecting the element creates one WebGL2 context, builds the scene and draws the
first frame at once, so the slide never shows an empty canvas; `data-scene-state` becomes
`ready`. Disconnecting frees every geometry, material and texture and the context itself.

**Clock.** The scene draws only while something changes, and it follows the slide instead of
running its own navigator:

- the entrance is the runtime's own `animate` on `<lab-scene>`; the scene reads its progress;
- slide 3's adapter follows the step of `[data-scene-part="adapter"]` inside the still;
- `check`, the PDF and fast navigation finish those animations, so the scene lands on its final
  pose, deterministically;
- **Replay** plays the entrance again; **Rotate** turns the camera until the same button,
  now **Pause rotation**, stops it. Both are real buttons: Tab, Enter and Space work.

**Pausing.** No frames while the slide is hidden (IntersectionObserver) or the tab is in the
background (`visibilitychange`). Leaving the slide also stops Rotate. With
`prefers-reduced-motion: reduce` the entrance and Replay jump to the final pose; Rotate only runs
when someone presses it.

**Fallback and copies.** The still SVG is always inside `<lab-scene>`:

| Situation                         | What shows                                             |
| --------------------------------- | ------------------------------------------------------ |
| WebGL2 works                      | The live canvas; the still is hidden                   |
| No WebGL2, or the context is lost | The still (`data-scene-state="fallback"`), no controls |
| Overview thumbnail                | The still (`still`); the copied canvas is removed      |
| Print and PDF pages               | The still, with the adapter only from its step         |

Copies of a slide are made by the runtime with `cloneNode` and marked with
`[data-slidebreeze-thumbnail]` or `[data-slidebreeze-page]`. A copied `<lab-scene>` sees those
ancestors when it connects and never opens a WebGL context. Every slide with a scene also has a
visually hidden description of the scene next to it, for screen readers.

## Reuse recipe for agents

To add a live 3D scene to another deck:

1. Add `three` to that deck (MIT), never to the framework. Keep scene code in `components/`.
2. Write a pure scene module: build on a WebGL2 context you are given, expose `pose(numbers)`
   and `dispose()`. No timers, no DOM lookups.
3. Wrap it in a custom element registered once
   (`if (!customElements.get(name)) customElements.define(...)`). Connect: draw the first frame
   synchronously. Disconnect: dispose everything. Return early inside
   `[data-slidebreeze-thumbnail]`, `[data-slidebreeze-page]` or `[data-slidebreeze-print]`.
4. Drive motion from the slide: put `animate` on the element and `step` on a part of the still,
   and read their Web Animations progress. Stop frames when hidden; honor reduced motion; give
   any motion longer than five seconds a visible, keyboard pause button.
5. Put a meaningful still (SVG) inside the element and a text description next to it. Keep
   every word in `text.yaml`.
6. Test the built HTML offline: visible lit pixels, frames that start and stop, the fallback
   without WebGL, overview and print copies, and the PDF pages.

## Honest numbers

Every number in the deck is arithmetic on sizes stated on the slide, computed in `slide.tsx` from
`text.yaml` and checked by the tests (W · x, b_i · a_j, d · k, r · (d + k), bytes per GiB and MiB).
The hypothetical model of slide 5 is labelled as such. No model was trained, measured or
benchmarked; the 3D geometry is illustrative and not to scale. The code on slide 6 is a reading
sketch, not a published library.

## Licensing

- Deck text, code and drawings: original, MIT like the rest of the repository.
- [Three.js](https://github.com/mrdoob/three.js) 0.187.0, MIT, © 2010–2026 three.js authors.
  Bundled into the built HTML; nothing is fetched from a CDN. The build drops license comments,
  so `components/three-license.ts` carries the full MIT notice into the file as a string.
- Inter, the deck's only font, comes with the `slidebreeze` package (SIL Open Font License).
- The visual direction follows `design/reference-quality/02-spatial-lab.html` and
  `03-evidence-lab.html`; no third-party slide content, identity or assets were copied.
