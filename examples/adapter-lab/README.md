# The Adapter Lab

An original eight-slide explainer with real lit WebGL geometry, staged matrices, code and charts.
It builds one offline HTML file and a PDF with meaningful static equivalents. The renderer and
model content stay in the example; **`slidebreeze/visuals` now owns the reusable scene lifecycle**.

## Quick path

From the repository root, after `pnpm install`:

```bash
pnpm --filter adapter-lab dev
pnpm --filter adapter-lab typecheck
pnpm --filter adapter-lab check
pnpm --filter adapter-lab build
pnpm --filter adapter-lab pdf
pnpm --filter adapter-lab test:visual
```

Outputs: `output/adapter-lab.html`, `output/pdf/adapter-lab.pdf`, screenshots in
`.slidebreeze/check/`. The HTML works from `file://`, without network requests.

`check` retains three software-GPU warnings from Chromium's SwiftShader: "GPU stall due to
ReadPixels". They are reported, not suppressed; they are not JavaScript errors.

## The story

| #   | Slide      | Explanation                                                      |
| --- | ---------- | ---------------------------------------------------------------- |
| 1   | Promise    | Frozen weights plus a compact update; live 3D, Replay and Rotate |
| 2   | Multiply   | W · x = y, with computed matrix products                         |
| 3   | Frozen     | The adapter appears from step 1 beside the frozen weights        |
| 4   | Factor     | A rank-1 outer product, with every cell computed                 |
| 5   | Count      | Parameter arithmetic and a hypothetical model comparison         |
| 6   | Code       | A semantic code block, with focused line highlights              |
| 7   | Trade-offs | Adapter size by rank, with a semantic data table                 |
| 8   | Closing    | Freeze the big part, learn the small part, measure               |

Every deck word, control label, description and speaker note lives in `text.yaml`. Arithmetic is
computed from those inputs and tested; the model/table/geometry are explicitly illustrative,
not trained or measured benchmarks.

## Reusable framework, local renderer

| Piece            | File                          | Responsibility                                                        |
| ---------------- | ----------------------------- | --------------------------------------------------------------------- |
| Public lifecycle | `slidebreeze/visuals`         | Readiness, clocks, visibility, commands, copies, fallback and cleanup |
| Thin adapter     | `components/lab-scene.ts`     | `sceneElement({create})`, width/height, orbit and pose mapping        |
| Geometry         | `components/adapter-scene.ts` | Procedural Three.js lighting/meshes, `pose()` and `dispose()`         |
| Still            | `components/scene-still.tsx`  | The same explanation in isometric SVG, including its step             |
| Styles           | `styles/global.css`           | Live/still layout and visible Rotate/Pause labels                     |

The adapter returns a `SceneRenderer` with a canvas view, `draw(frame)`, `reset()` and `dispose()`.
It uses `frame.entrance`, `frame.delta`, `frame.playing` and `frame.reveal(element)`, not private
navigator markers or its own observers. `sceneCommand` attaches Replay/Toggle actions to buttons.
The example retains getters used by its tests (`renderedFrames`, `meshCount`, `rotating`).

The public lifecycle draws the first frame synchronously, stops work on hidden slides/tabs,
respects reduced motion, ends persistent play on leaving a slide and disposes resources on
disconnection. Rotation is opt-in and has a visible keyboard-operable Pause control. A lost
context falls back permanently to the SVG; it does not attempt to restore the GPU.

Print and overview copies are detected before renderer creation: no extra GPU contexts and no
blank cloned canvas. The SVG preserves the current step in a steps PDF. Keep the fallback laid
out while ready (`opacity: 0` plus `visibility: hidden`, positioned absolutely), rather than using
`display: none`, so its step animations can still supply progress.

## Reuse in another deck

1. Read the [public scene guide](../../docs/en/scenes.md) and [visual API](../../docs/en/visuals.md).
2. Keep renderer geometry separate from the lifecycle. Choose a compatible optional renderer;
   Three.js is a dependency of this example, never the default runtime.
3. Return a renderer from `sceneElement({ create })`, with a meaningful static fallback and a
   semantic HTML description. All labels stay in YAML.
4. Use `sceneCommand`, the frame's progress/reveal information, and normal `step`/`animate` values.
   Do not copy private runtime selectors into a new deck.
5. Keep tests for offline playback, visible geometry, pause/hidden/reduced motion, context loss,
   disposal, overview copies and PDF content. A passing static validation is not full accessibility
   certification; the `graphic-alt` warning only catches statically provable missing alternatives.

## Licenses

- Original deck text, drawings and source: MIT with the repository.
- Three.js 0.187.0: MIT, copyright 2010–2026 three.js authors. The full notice is carried into
  the built HTML by `components/three-license.ts`; no CDN is used.
- Inter: supplied by SlideBreeze under the SIL Open Font License.
- Visual targets: `design/reference-quality/02-spatial-lab.html` and `03-evidence-lab.html`;
  no third-party slide identity/content or private user images were copied.

Automated proof is Chromium local. Manual Firefox/Safari, real GPUs/drivers and Windows/Linux
remain separate checks; the example does not claim them.
