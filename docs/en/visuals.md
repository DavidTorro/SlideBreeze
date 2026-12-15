# Visuals: diagrams, charts, matrices, zoom and sequences

`slidebreeze/visuals` is an optional module of small, typed helpers for explanatory slides. A deck
that does not import it ships none of it. Every helper takes its words from the caller (normally
`text.yaml`), colors with `currentColor`, and checks its input before anything is drawn: a mistake
shows as the slide's error, never as a half-drawn visual.

## Quick path

```tsx
import { defineSlide } from "slidebreeze";
import { Diagram } from "slidebreeze/visuals";
import type { Text } from "./text.yaml";

const NODES = [
  { id: "in", box: { x: 0, y: 100, w: 240, h: 140 } },
  { id: "model", box: { x: 400, y: 100, w: 240, h: 140 } },
] as const;

export default defineSlide<Text>(({ text }) => (
  <section class="p-[112px] text-text">
    <h1>{text.title}</h1>
    <Diagram
      width={640}
      height={340}
      label={text.diagram.label}
      description={text.diagram.description}
      nodes={NODES.map((node, i) => ({ ...node, content: text.diagram.nodes[i] }))}
      edges={[{ from: "in", to: "model" }]}
      drawEdges
      class="text-accent"
    />
  </section>
));
```

1. Keep positions in code and every word in `text.yaml`.
2. Run `slidebreeze check`: it measures the real text of nodes and labels.
3. Review the screenshots, reduced motion and the PDF.

## Geometry

All values are canvas pixels (§9). Boxes are `{ x, y, w, h }` with finite numbers and a size of 0
or more.

| Helper                     | Returns                                                                   |
| -------------------------- | ------------------------------------------------------------------------- |
| `regionOf(boxes, margin)`  | The box around all boxes, grown by `margin` (0 or more)                   |
| `scaleBox(box, s, offset)` | The box scaled by `s` (above 0) around 0,0, then moved by `offset`        |
| `centerOf(box)`            | The centre point                                                          |
| `place(box)`               | `{ left, top, width, height }` in px, for `style` on a positioned element |
| `edgePath(from, to)`       | An SVG `d` from the right edge of `from` to the left edge of `to`         |
| `checkBox(box, name)`      | The same box, or a `VisualError` naming the bad value                     |

`edgePath` draws left-to-right connectors. To draw an enlarged copy, scale the boxes first with
`scaleBox` and lay it out at its final size instead of scaling text with a transform.

## Components

| Component  | Draws                                              | Text alternative                                                                                         |
| ---------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `Diagram`  | Nodes as positioned HTML boxes over SVG connectors | `label` names the figure; nodes are real text in an ordered list; `description` explains the connections |
| `BarChart` | Vertical or horizontal SVG bars with labels/values | `label` names the figure; a hidden table with `headers` holds the data                                   |
| `Matrix`   | A real `<table>` of numbers                        | `label` is its hidden caption; optional row/column headers                                               |

- **Steps and animation.** Each component accepts `class`, `step` and `animate` on its root.
  `Diagram` nodes accept them too, edges accept `class` and `step`, and `drawEdges` with
  `edgeStagger` draws the connectors. `BarChart` has `grow` and `stagger`. `Matrix` has
  `cell(row, column)`, which returns `class`, `step` or `animate` for one cell.
- **Styling.** Hooks are `data-visual`, `data-node`, `data-edge`, `data-bar`, `data-label`,
  `data-value`, `data-row` and `data-column`. No global CSS is assumed.
- **Errors.** Duplicate node ids, edges to missing nodes, empty labels, rows of different lengths,
  header counts that do not match, and values that are not finite numbers are refused.

### Deliberate limits

- `BarChart` values are 0 or more: bars grow from a zero baseline. All-zero data draws empty bars.
  `max` defaults to the largest value and may not be smaller. `gap` is from 0 up to (not
  including) 1. Space for labels and values is explicit: `labelSize` (default 2 × `fontSize`
  under vertical bars, 30 % of the width beside horizontal ones) and `valueSize` (default 1.5 ×
  `fontSize` above, 4 × `fontSize` after). If they leave no room, the chart is refused.
- `Matrix` shows numbers; use `format(value, row, column)` for how they are written.
- Bars use `transform-box: fill-box`, so `grow` pivots on each bar's own base.

## Progress, timelines and annotated images

```tsx
import { ProgressBar, Timeline, Hotspot, Compare, ZoomPan } from "slidebreeze/visuals";

// Project progress or a comparison of several metrics:
<div stagger={100}>
  {text.metrics.map(metric => <ProgressBar {...metric} showValue />)}
</div>

// Product roadmap, company history or project milestones:
<Timeline events={text.events} revealSteps direction="horizontal" />

// Annotations from inspect (put these directly in a canvas-sized positioned section):
{ text.workflow_screenshot.hotspots.map((point, i) =>
  <Hotspot {...point} step={i + 1} />
) }

// Design or data before/after:
<Compare before={text.before} after={text.after}
  beforeLabel={text.beforeLabel} afterLabel={text.afterLabel} />

<ZoomPan file={text.workflow_screenshot.file}
  crop={text.workflow_screenshot.crop}
  zoom_target={text.workflow_screenshot.zoom_target}
  label={text.workflowAlt} width={1200} height={680} />
```

All five accept root `class`, `step` and `animate`. There is no current-step argument to
`defineSlide`: steps come from JSX elements in the DOM.

- **ProgressBar:** `value` is 0–100; `label` is required; `sublabel` and `showValue` are optional.
  `color` defaults to `var(--color-brand)`, `duration` to 1200 ms. The fill has a fixed final
  width and animates only `scaleX` from its left edge. `showValue` uses the existing
  `animate="count"` percentage. Put multiple bars inside `stagger={ms}`.
- **Timeline:** `events` contain `date`, `title`, optional `description`, `icon`, `color`,
  `class`, `step` and `animate`. `direction` defaults to `horizontal` (`vertical` also works).
  `revealSteps` shows the first event at entrance and assigns steps 1, 2… to later events;
  explicit event steps override these. Without it, all events enter with `stagger` (100 ms).
  Connectors enter with their event; previous visible events use the muted token and the latest
  uses `activeColor` (brand by default).
- **Hotspot:** `x` and `y` are canvas pixels, inclusively 0–1920 and 0–1080.
  `label` is required; `body`, `image` and a custom JSX `icon` are optional.
  Hover, focus or tap reveals a canvas-clamped tooltip; Escape dismisses it.
  The default dot has one managed entrance pulse, not an infinite background animation.
- **Compare:** `before` and `after` are required image sources; `initial` is 0–1 (default 0.5).
  `direction` is `horizontal` (default) or `vertical`. Optional `beforeLabel` and `afterLabel`
  label both images and the native range control. Drag with mouse/touch or focus it and use
  arrow keys. The divider has no animated transitions, including under reduced motion.
- **ZoomPan:** use inspect's `file`, `crop: [x,y,w,h]` and `zoom_target: [x,y,w,h]`, plus an
  accessible `label`. The target must be inside the crop; sizes must be positive. `width` and
  `height` default to the crop size, `duration` to 1200 ms. It fits the crop, then uniformly
  zooms/pans to fit the target, without stretching the image.

Image paths belong in `text.yaml`, relative to the slide folder. The existing build embeds
PNG/JPG/WebP/SVG as data URIs; these components never fetch or convert images themselves.
`slidebreeze validate` checks supported visual image paths and hotspot bounds for statically
readable JSX/YAML props (including mapped YAML spreads). Computed expressions remain the caller's
responsibility. Unrelated image usage keeps its existing supported formats.

Animations use the runtime's managed effects: navigation, backwards steps, overview and PDF retain
their ordinary behavior. Reduced motion uses 200 ms fades, preserving stagger, with the final fill,
number and zoom already laid out. Interactive clones are static snapshots.

## Narrative helpers

They return ordinary custom animations (§11.1). The runtime's navigator plays them; final state,
reduced motion, overview and PDF behave as for any other custom animation.

### `zoomFrom(frame, target, options)`

A context-preserving zoom. `frame` is where the content was on the previous slide; `target` is
where it is laid out now. Both are in the pixels of the layer that animates, from its top-left
corner. The layer starts drawn so that `target` sits exactly over `frame`, then grows into place.

```tsx
const zoom = zoomFrom(FRAME, scaleBox(FRAME, 2, OFFSET), { duration: 900 });
<div animate={zoom.animate} style={zoom.style} class="absolute inset-0">
  …
</div>;
```

- `zoom.style.transformOrigin` is the centre of `target`. Apply it on the same element.
- Only `scale`, `x` and `y` move. Options are `duration`, `delay` and `easing`.
- Both boxes need a size above 0 and the same proportions (within 1 %), because the scale is
  uniform. Use a slide transition `none` between the two slides so the frames meet.

### `sequence(animations, { every | after, start })`

Gives a group that appears together (the slide's entrance or one step) coordinated delays.

- `every`: ms between consecutive starts, like `stagger`.
- `after`: ms between the end of one and the start of the next. Negative values overlap them.
- `start`: delay of the first one. Each animation's own `delay` shifts it inside its slot.
- Durations default to 500 ms. A computed start before the trigger is refused.
- The inputs are never changed. Do not also put `stagger` on the parent: the delays would add.

```tsx
const [layer, locator] = sequence([zoom.animate, { from: { opacity: 0 }, duration: 400 }], {
  after: -200, // the locator fades in 200 ms before the zoom ends, at 700 ms
});
```

Missing required YAML words (bar labels and diagram node content) keep the normal `MissingTextError`
with their exact YAML path: they never become blank labels. `orientation` accepts only `vertical`
or `horizontal`, including YAML values; `sequence` rejects option names other than `start`, `every`
and `after`, so misspelled options do not silently change the story.

## Checklist

- [ ] Every label, header and description comes from `text.yaml`.
- [ ] Diagrams have a `description` when the connections carry meaning.
- [ ] `check` is green and the screenshots, reduced motion and PDF were reviewed.
