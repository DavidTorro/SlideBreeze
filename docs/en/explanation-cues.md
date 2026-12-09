# Explanation cues and literal code

These optional runtime-only helpers coordinate authored explanations; they do not execute code or infer the next teaching step. Import `cueStage` and `CodePanel` from `slidebreeze/visuals`. Importing them is Node-safe; invoking `cueStage` needs a browser, like `sceneElement`. Neither registers a tag automatically.

## One phase at a time

```tsx
import { cueStage } from "slidebreeze/visuals";

const ExplanationStage = cueStage({
  cues: "[data-recipe-cue]",
  views: "[data-recipe-view]",
  onError: (error) => console.error(error),
});
customElements.define("recipe-stage", ExplanationStage);

// Inside defineSlide; all deck words come from text.yaml.
<recipe-stage>
  <span data-recipe-cue step={1} aria-hidden="true" />
  <span data-recipe-cue step={2} aria-hidden="true" />
  <section data-recipe-view>{text.base}</section>
  <section data-recipe-view hidden>
    {text.first}
  </section>
  <section data-recipe-view hidden>
    {text.second}
  </section>
</recipe-stage>;
```

- `cues` and `views` are nonempty CSS selectors scoped to the host. Use stable, deck-namespaced attributes, not selectors depending on `hidden`, styles, active classes or the reflected phase. Supply children before connecting the element and keep matched nodes/order unchanged during a visit.
- DOM order determines phase order: one base view plus one per cue, including a cue-free stage with one base view. Views must be HTML elements and must not nest; cues must be HTML elements outside every view (including not matching a view themselves). A cue can be inside an ordinary step wrapper outside the views.
- The highest cue with `frame.reveal(cue) > 0` wins, even if an earlier cue is hidden. No revealed cues selects phase 0. Forward, backward and direct navigation derive state from existing steps, never from an incremental counter.
- The host reflects `data-explanation-phase="0"`, `"1"`, etc. Exactly one matched view has `hidden=false`; the rest use native `hidden`, removing their contents from layout, accessibility and keyboard navigation. Do not override `[hidden]` with display rules or hide the selected view with separate CSS. Keep navigation controls outside changing views; the helper does not move keyboard focus or add live announcements.
- Selector syntax, HTML matches, view count and containment are checked before changing any phase attribute or view visibility. Live failures follow `sceneElement` fallback/onError behavior; static failures are reported through `onError` while remaining still. Existing scene lifecycle attributes may still change on failure.
- The existing scene lifecycle owns all observation, scheduling, reduced-motion handling and disposal. Settled draws write nothing when phase/visibility already agree and retain no frame loop. Hidden slides allocate no renderer; revisits resolve fresh nodes/current cues. Overview, print/PDF and continuity copies resolve **their own** settled cue visibility through `revealProgress(cue, true)`, without a renderer or requested frame. Do not use the stage for persistent play.

## Authored code focus

```tsx
import { CodePanel } from "slidebreeze/visuals";

<CodePanel
  label={String(text.codeLabel)}
  lines={text.codeLines.map(String)}
  activeLines={[2, 3]}
  class="recipe-code"
/>;
```

`label` is a nonempty literal string; `lines` is a readonly array of literal strings (empty lines and an empty array are valid). HTML-like content, `<`, `&`, whitespace and quotes remain text, never HTML or rich-text markup. Convert YAML text values with `String` as shown. The caption and code stay caller-owned; there are no built-in deck words, syntax highlighting, interpreter or debugger claims.

`activeLines` is required: distinct **one-based** integers within the authored lines. An empty array selects nothing. Zero, negative, fractional, nonfinite, duplicate or out-of-range values throw `RangeError`; invalid label/line/selection types throw `TypeError`, before constructing output. Caller arrays are never changed. Each invocation returns a fresh figure and fresh selection, with no accumulated focus or fixed pixel offsets. To coordinate different selections, author a CodePanel in each stage view; this is static JSX, not a reactive update API.

### Styling and evidence hooks

CodePanel emits a semantic `figure > figcaption` and `ol > li > code`; the ordered list supplies line numbering and code preserves whitespace with wrapping. No static content is added to the tab order. Style via the caller's `class` and these namespaced hooks:

| Hook                                           | Meaning                           |
| ---------------------------------------------- | --------------------------------- |
| `[data-visual="code-panel"]`, `.sb-code-panel` | Panel root                        |
| `.sb-code-panel__caption`                      | Visible semantic caption          |
| `.sb-code-panel__lines`                        | Ordered source lines              |
| `.sb-code-panel__line`                         | One source line                   |
| `[data-slidebreeze-code-line="2"]`             | Authored one-based line number    |
| `.sb-code-panel__active`, `[data-code-active]` | Currently authored selection only |

`data-code-active` remains generic inspection evidence; scope styles to the panel. Selection styling is deck-owned: use more than color alone (for example a border and font weight), preserve native focus indicators on any authored controls, and keep code readable on the fixed slide canvas. No additional motion, responsive slide variants or dependencies are introduced.

Selectors must survive static copies, which strip IDs. Use stable `data-*` attributes or classes, not ID-dependent selectors; this helper does not rewrite selectors or promise arbitrary CSS-copy equivalence.
