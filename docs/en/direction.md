# Directed scenes

A directed scene moves a camera, layers and annotations with the slide's own steps: step 1 zooms
into a region, step 2 brings in a detail layer, step 3 labels it. `slidebreeze/visuals` turns
those moves into poses. They are driven by the step progress the scene lifecycle already reports
(see [scenes.md](scenes.md)): there is no new clock, no autoplay and no second navigator.

It works for a DOM or SVG stage (`directedStage`) and for any renderer you write yourself
(canvas 2D, WebGL, Three.js) through `direction.at(...)` and `cameraMatrix(...)`. Words stay in
`text.yaml`. The styles change only `transform`, `opacity` and `filter`.

## Quick path

1. Describe each move: an opening pose `from`, then `moves`, each tied to a step `cue`.
2. Build a stage from those directions and use it as a scene element.
3. In the slide, mark the cues with `step`, and put the annotations outside the camera target.

```ts
// components/tour-stage.ts
import { direct, directedStage, sceneElement } from "slidebreeze/visuals";

const stage = directedStage({
  viewport: { width: 1600, height: 900 },
  camera: {
    target: "[data-camera]",
    direction: direct({
      from: { x: 800, y: 450 }, // the stage point at the viewport centre
      moves: [
        { cue: '[data-cue="zoom"]', to: { x: 520, y: 300, scale: 1.8 } },
        { cue: '[data-cue="wide"]', to: { x: 800, y: 450, scale: 1 } },
      ],
    }),
  },
  layers: [
    {
      target: '[data-layer="detail"]',
      direction: direct({
        from: { opacity: 0, blur: 6 },
        moves: [{ cue: '[data-cue="zoom"]', to: { opacity: 1, blur: 0 } }],
      }),
    },
  ],
  annotations: [{ target: "[data-note]", at: { x: 520, y: 300 }, cue: '[data-cue="zoom"]' }],
});

export class TourStage extends sceneElement({ create: stage.create, still: stage.still }) {}
if (!customElements.get("tour-stage")) customElements.define("tour-stage", TourStage);
```

```tsx
// slides/12-zoom/slide.tsx (excerpt)
import "../../components/tour-stage.ts";

<tour-stage class="relative block h-[900px] w-[1600px] overflow-hidden">
  <div data-camera="" class="absolute inset-0">
    <svg viewBox="0 0 1600 900" aria-hidden="true">
      …the map…
    </svg>
    <div data-layer="detail" class="absolute left-[400px] top-[220px]">
      …
    </div>
  </div>
  <p data-note="" class="absolute left-0 top-0">
    {text.zoom.note}
  </p>
  <span data-cue="zoom" step={1} />
  <span data-cue="wide" step={2} />
</tour-stage>;
```

The cues can be any element with a step, including visible content such as a caption that appears
at the same time.

## How a pose is computed

| Input                                              | Result                                                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| No cue revealed                                    | `direction.start`, the `from` pose.                                                              |
| A cue's step reveals with an animation             | The move eases from the pose before it to its `to`, following that reveal (0 to 1).              |
| A move without `cue`                               | It follows the host's entrance (`frame.entrance`), 1 when none runs.                             |
| Back, or a jump that reveals several steps at once | The same steps always give the same pose.                                                        |
| Reduced motion                                     | Every revealed cue counts 1: the step's final pose at once.                                      |
| Overview, print/PDF, continuity copy               | `still` poses the copy for its own steps, never half-way. Overview pages show `direction.final`. |
| Slide hidden                                       | The lifecycle disposes the stage, which leaves it still on its current steps.                    |

A move's `to` names only what changes. The other fields keep the value of the move before.
`ease` is `"in-out"` (default), `"out"` or `"linear"`.

## Camera, layers and annotations

| Part       | Pose meaning                                                                                                                       | Style                                                                                                |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Camera     | `x`, `y`: the stage point at the viewport centre; `scale`: zoom; `rotate`: camera roll; `opacity`/`blur` for the whole stage.      | `cameraStyle(pose, viewport)`. The target has the viewport's size and its default centre origin.     |
| Layer      | Offset `x`, `y`, `scale`, `rotate` around its own centre, `opacity`, `blur`.                                                       | `poseStyle(pose)`.                                                                                   |
| Annotation | A stage point `at`, projected through the camera, so the label follows the zoom without being scaled. Its opacity follows its cue. | `translate(...)` and `opacity`. Place it at the top-left of the viewport, outside the camera target. |

For your own renderer, compute the poses and draw them:

```ts
const direction = direct({ from: { x: 800, y: 450 }, moves: [{ cue: "[data-cue]", to: { scale: 2 } }] });

create({ host, document }) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  return {
    view: canvas,
    draw(frame) {
      const camera = direction.at(host, frame); // a SceneFrame works as the cues
      context.setTransform(...cameraMatrix(camera, { width: 1600, height: 900 }));
      // …draw the stage in stage pixels…
    },
    dispose() {},
  };
}
```

## API

| Export                                                           | Use                                                                                           |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `direct({ from?, moves })`                                       | A checked direction: `start`, `final`, `moves`, `at(root, cues)`, `still(root)`.              |
| `directedStage({ viewport, camera?, layers?, annotations? })`    | A DOM stage: `frame(root, cues)`, `apply(root, cues)`, and `create`/`still` for a scene.      |
| `pose(input?)`                                                   | A complete, frozen pose; the neutral one is `x 0, y 0, scale 1, rotate 0, opacity 1, blur 0`. |
| `mixPose(from, to, t)`                                           | The pose `t` of the way (t clamped to 0..1).                                                  |
| `poseStyle(pose)`, `cameraStyle(pose, viewport)`                 | `{ transform, opacity, filter }` strings.                                                     |
| `cameraMatrix(pose, viewport)`, `project(point, pose, viewport)` | The camera as a 2D matrix, and where a stage point appears.                                   |

`cues` is anything with `reveal(element)` and an optional `entrance`; a `SceneFrame` is one.

Everything is checked when it is created, with an error that names the field: non-finite numbers,
`scale` 0 or below, `opacity` outside 0 to 1, negative `blur`, unknown pose fields, an empty `to`,
an unknown `ease`, a cue or target that is not a valid selector, and a non-positive viewport. A cue
or a target that matches nothing in the stage fails when the stage is drawn: the scene shows its
fallback and `onError` reports it.

## Checklist

- [ ] Every move has a reason in the story; nothing moves by itself.
- [ ] The final pose reads well: it is what reduced motion, the overview and the PDF show.
- [ ] Annotation words live in `text.yaml`, and the visible text says what the camera shows.
- [ ] The camera target has the viewport's size; annotations are outside it.
- [ ] Back and jumps land on the same pose as walking forward.
