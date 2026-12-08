# Live scenes

A live scene is a drawing made by script inside a slide: WebGL (for example Three.js), canvas 2D
or SVG updated per frame. `slidebreeze/visuals` gives it a ready lifecycle, so the deck only
writes the drawing. The scene handles the first frame, the fallback, overview and print copies,
pausing, reduced motion, play/pause/replay and cleanup.

The module is optional: decks that don't import it don't carry it, and importing it registers
nothing. The words of the scene (description, button labels) stay in `text.yaml`, like any text.

## Quick path

1. Write the renderer and turn it into a custom element with `sceneElement`.
2. In the slide, put a meaningful fallback, a description and the controls inside the element.
3. Add three CSS rules: hide the fallback while the scene is `ready`, show the controls only then.

```ts
// components/orbit-scene.ts
import { sceneElement } from "slidebreeze/visuals";
import { createOrbit } from "./orbit.ts"; // your drawing: pose() and dispose()

export class OrbitScene extends sceneElement({
  replayDuration: 2400,
  create({ host, document }) {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2");
    if (!context) return undefined; // no GPU: the fallback stays
    const orbit = createOrbit(canvas, context);
    let angle = 0;
    return {
      view: canvas,
      draw(frame) {
        if (frame.playing) angle += frame.delta * 0.00035;
        const part = frame.reveal(host.querySelector("[data-part]"));
        orbit.pose({ entrance: frame.entrance, part, angle });
      },
      reset() {
        angle = 0;
      },
      dispose() {
        orbit.dispose();
      },
    };
  },
}) {}

if (!customElements.get("orbit-scene")) customElements.define("orbit-scene", OrbitScene);
```

```tsx
// slides/02-model/slide.tsx (excerpt)
import { sceneCommand } from "slidebreeze/visuals";
import "../../components/orbit-scene.ts";

<figure>
  <orbit-scene
    class="block h-[700px] w-[860px]"
    animate={{ from: { scale: 0.97 }, duration: 2000 }}
  >
    <div data-fallback="">
      <svg viewBox="0 0 860 700" aria-hidden="true">
        {/* the same drawing, static; the step lives here */}
        <g data-part="" step={1}>
          …
        </g>
      </svg>
    </div>
    <button type="button" {...sceneCommand("replay")}>
      {text.scene.replay}
    </button>
    <button type="button" {...sceneCommand("toggle")}>
      <span data-when="paused">{text.scene.play}</span>
      <span data-when="playing">{text.scene.pause}</span>
    </button>
  </orbit-scene>
  <figcaption>{text.scene.caption}</figcaption>
  <p class="sr-only">{text.scene.description}</p>
</figure>;
```

```css
orbit-scene {
  display: block;
  position: relative;
}
orbit-scene[data-scene-state="ready"] > [data-fallback] {
  position: absolute;
  inset: 0;
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
}
orbit-scene:not([data-scene-state="ready"]) [data-scene-command] {
  display: none;
}
orbit-scene[data-scene-playing="true"] [data-when="paused"],
orbit-scene:not([data-scene-playing="true"]) [data-when="playing"] {
  display: none;
}
```

Keep the still laid out: `display: none` prevents its step animations from running. Opacity also
covers descendants whose inline step visibility is visible; the root's visibility removes it
from focus/hit testing. Copies become `still`, so these ready-only rules no longer hide them.

## What the scene does for you

| Situation                                                 | Behavior                                                                                                                                                                      |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Connected on the slide on screen                          | `create` runs once; its `view` is inserted first in the host, with `aria-hidden="true"`; the first frame is drawn before the browser paints, then `data-scene-state="ready"`. |
| Connected on a slide that is not shown                    | `suspended`: no `create`, no renderer, no frames. The fallback and the controls stay in the host.                                                                             |
| `create` returns nothing, throws, or the first draw fails | `data-scene-state="fallback"`: the fallback stays, nothing is left allocated, `onError` is told why. It does not retry on reconnection.                                       |
| Overview thumbnail, print/PDF page or continuity copy     | The copy never calls `create` (no second GPU context), removes the cloned view and becomes `still`; the controls don't work. `still(context)`, when given, runs once.         |
| Host entrance (`animate` on the host) or Replay           | `frame.entrance` follows it from 0 to 1, with frames only while it runs.                                                                                                      |
| A step inside the host is revealed                        | The scene redraws; `frame.reveal(element)` is 0 while hidden, the reveal's progress, then 1.                                                                                  |
| Slide hidden                                              | Play stops, Replay ends, `dispose()` runs and the view is removed: `suspended`. A slide being left through a transition keeps its renderer until it is hidden.                |
| Slide shown again                                         | `create` runs again and draws the slide's current steps; `frames` keeps counting, play starts paused.                                                                         |
| Tab in the background                                     | No frames, but the renderer stays. Coming back resumes without a time jump (`delta` is 0).                                                                                    |
| `prefers-reduced-motion: reduce`                          | `entrance` and `reveal` are 1 at once, Replay redraws without motion. Play still runs, only when pressed.                                                                     |
| Context lost (`webglcontextlost`, `contextlost`)          | Falls back and frees the renderer.                                                                                                                                            |
| Disconnected                                              | Pending frame, Replay clock, observers and listeners stop; `dispose()` runs once and the view is removed. Reconnecting builds a new renderer.                                 |

### Many slides, one live renderer

A deck mounts every slide at the start. Only the scene on the slide on screen holds a renderer
(two for the length of a transition), so a 40-slide deck with a scene on every slide never holds
40 GPU contexts. Keep in `create` what the drawing needs to start again, and read the slide's
state (steps, controls) from the host in `draw`, not from variables that only live in the renderer.
A `fallback` is for good: a slide whose scene could not draw does not retry when it is shown again.

Nothing plays on its own: persistent motion (`frame.playing`) only starts from a control or
`play()`, and the scene never changes the slide or step.

## API

| Export                              | Use                                                                                                                                      |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `sceneElement(options)`             | A custom element class (not registered) that connects and disconnects a scene. Extend it to add members; its controller is `this.scene`. |
| `createScene(host, options)`        | The same lifecycle for an element you manage: call `connect()` and `disconnect()` yourself.                                              |
| `sceneCommand(command)`             | The attribute for a control: `"play"`, `"pause"`, `"toggle"` or `"replay"`.                                                              |
| `isStillCopy(element)`              | Whether an element is inside an overview thumbnail, a print page or a continuity copy (`data-slidebreeze-continuity-copy`).              |
| `revealProgress(element, reduced?)` | 0 hidden by a step, the reveal's progress, or 1.                                                                                         |
| `animationProgress(element)`        | Progress of the element's running animation, or `undefined`.                                                                             |

**Options:** `create(context)` returns `{ view?, draw(frame), reset?(), dispose() }` or nothing;
`replayDuration` in ms (2000 by default); `onError(error)`; `still(context)`, called once in a copy
instead of `create`, for drawing that needs no context (a DOM stage, see [direction.md](direction.md)).

**Controller:** `state`, `renderer`, `playing`, `frames`, `connect()`, `disconnect()`, `play()`,
`pause()`, `toggle()`, `replay()` (each returns `false` and changes nothing unless the scene is
`ready`), and `request()` for one redraw.

**On the host:** `data-scene-state` (`suspended`, `loading`, `ready`, `fallback`, `still`) and, while ready,
`data-scene-playing` (`true`/`false`). Style from these; don't set them.

Invalid options fail before anything is touched: a host that is not an element, a missing
`create`, a negative or non-finite `replayDuration`, a `still` that is not a function, or an
unknown command.

## Accessibility

- The view is hidden from assistive technologies; say what the scene shows in visible text or an
  `sr-only` description next to it. Nothing should exist only in the moving drawing.
- The fallback is the same explanation, static. It is what the PDF, the overview and browsers
  without a GPU show, so it must follow the same steps.
- Controls are native `<button>`s, so keyboard and focus work. When a button's label changes
  between play and pause, don't also add `aria-pressed`.

## Checklist

- [ ] No GPU (`create` returns nothing): the fallback explains the same thing.
- [ ] Overview and PDF show the fallback at the final step; no blank canvas.
- [ ] Reduced motion shows the final explanation, never a half-way pose.
- [ ] Play stops on its button, on leaving the slide and in a background tab.
- [ ] `dispose()` frees every resource; test it with your renderer in a real browser.
- [ ] Leaving the slide and coming back draws the same steps again, from a fresh renderer.
