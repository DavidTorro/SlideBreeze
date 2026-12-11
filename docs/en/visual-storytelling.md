# Build an explanation, not a template

Use SlideBreeze to make a presentation with its own visual language. The framework supplies the
canvas, navigation, steps, animation and export; the agent supplies the story and the composition.
A passing `check` is necessary, but it does not establish that the presentation explains anything.

## Start with a working example

From a repository clone after `pnpm install`:

| Example                                             | Run it                          | What to reuse                                                            |
| --------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------ |
| [Radar](../../examples/radar/README.md)             | `pnpm --filter radar dev`       | Original workflow diagram, staged paths, spotlight and contextual zoom   |
| [Adapter Lab](../../examples/adapter-lab/README.md) | `pnpm --filter adapter-lab dev` | Real 3D, semantic fallback, matrix arithmetic, code and data explanation |
| [Showcase](../../examples/showcase/)                | `pnpm --filter showcase dev`    | Small, stable reference for the framework's built-in animation API       |

Radar and Adapter Lab remain complete content examples. Their reusable mechanisms now come from
[`slidebreeze/visuals`](visuals.md): geometry, Diagram/BarChart/Matrix, sequence and zoom helpers,
and a [generic scene lifecycle](scenes.md). The optional API has no cost in decks that do not
import it; Three.js and the model-specific drawings stay local to Adapter Lab.

## Give the agent a product brief

State the audience, the one thing they should understand, the source material, the time available
and the visual references. Ask for the result, not a count of animated cards. For example:

> Explain this workflow to a technical audience in ten minutes. Show the whole system first,
> highlight the relevant path, then zoom into the model's input. Keep the limits visible. Use
> original diagrams, not private screenshots. Every slide should advance the explanation.

Ask for an outline before composition. Keep all words, labels, descriptions and speaker notes in
`text.yaml`; reusable geometry can live in an example-local `components/` folder. Mark invented
samples and hypothetical values as illustrative. Do not turn a teaching illustration into a
claim about a real model's speed or accuracy.

## Match the technique to the explanation

- **Diagram:** establish the whole system before revealing a path. Keep labels measurable HTML or
  SVG text, with an accessible description. Use `draw` or `step` to explain causality.
- **Zoom:** preserve context. Radar follows a framed overview with a no-transition zoom slide,
  laying out its enlarged diagram at the final size. A custom transform animation joins the two.
  Its PDF tests pin a Chromium printing limitation with oversized transformed/clipped content;
  do not assume any arbitrary CSS zoom will print correctly.
- **Numbers:** compute arithmetic from the same YAML inputs that appear on the slide. Adapter Lab
  checks products, outer products, parameter counts and chart values in browser tests.
- **Code:** use semantic `pre`/`code`, a readable measure and focused line highlights. Avoid showing
  a whole implementation when only one operation matters.
- **3D:** use depth to distinguish meaningful parts, not to obscure labels. The frozen weights and
  the learned update have semantic equivalents outside the canvas.

## Optional 3D without changing every deck

Adapter Lab keeps Three.js (MIT) in its own package, never in the default framework runtime.
It bundles the dependency into the HTML; there is no CDN, remote model or runtime request.
The full third-party license notice is retained in the output.

Its scene module owns geometry, lighting, `pose()` and `dispose()`. A custom element owns the
browser lifecycle: draw the first frame synchronously, stop frames when the slide or tab is
hidden, honor reduced motion, expose keyboard controls and dispose GPU resources on disconnect.
Persistent rotation is opt-in and has a visible pause button.

Canvas pixels do not survive `cloneNode`. Keep a meaningful static SVG in the DOM for missing
WebGL, overview thumbnails and print/PDF pages; it must reflect the current step. Copies must not
allocate new WebGL contexts. Use the public scene helper instead of duplicating copy markers or animation observers.
It encapsulates that runtime integration; keep the example's browser/PDF tests when adapting it.

Use a normal HTML description and semantic data table where appropriate. No information should
be available only through color, hover, motion or WebGL.

## Verify the actual deliverable

1. Run `validate`/typecheck and `check`. Read the report and **open every step screenshot**.
2. Build the single HTML, open it from `file://` with network requests blocked, navigate both ways
   and test overview, keyboard controls and reduced motion.
3. Export the PDF. Check page count, text and non-blank figures; compare rendered pages to the
   same slide/step, not merely to a second screenshot of the print DOM.
4. For a live scene, test no-WebGL fallback, pause/resume, hidden tabs/slides, disposal and still
   copies. Adapter Lab reports software-GPU warnings under Chromium's SwiftShader; these remain
   visible in its `check` report rather than being suppressed.

Repository shortcuts: `pnpm radar:check`, `pnpm radar:pdf`, `pnpm adapter-lab:check`,
`pnpm adapter-lab:pdf` and `pnpm test:reference`. PDF raster comparisons additionally require
Poppler's `pdftoppm`; generating a PDF does not. See [Contributing](../../CONTRIBUTING.md).

The automated proof is currently local Chromium. Manual Firefox/Safari printing and real
Windows/Linux visual runs remain separate, pending checks; passing here does not claim them.
