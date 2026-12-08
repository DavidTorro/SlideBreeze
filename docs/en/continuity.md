# Carry an element into the next slide

`slidebreeze/visuals` can connect two appearances of the same entity: a diagram node becomes a
large detail, or an image moves from an overview into an explanation. This is opt-in. The normal
player, navigation and runtime bundle do not change in decks that do not import it.

## Quick path

Register one custom element in a shared component file:

```ts
import { continuityElement } from "slidebreeze/visuals";
if (!customElements.get("shared-flight")) {
  customElements.define(
    "shared-flight",
    continuityElement({ duration: 600, onError: console.error }),
  );
}
```

Import that file in the slides, put `<shared-flight />` in them, and mark the same entity with the
same key. Keys begin with a letter and use letters, digits, hyphens or underscores; one key may
appear only once per slide.

```tsx
// First slide; words come from its text.yaml.
<section>
  <shared-flight />
  <div data-continuity="asset" class="asset-small">{text.asset}</div>
</section>
// Next slide: same entity, new position/size. Use transition: none for an uninterrupted flight.
<section>
  <shared-flight />
  <div data-continuity="asset" class="asset-large">{text.asset}</div>
</section>
```

Give shared content self-contained styling: global classes, explicit box sizes and inherited
text styles. The flying snapshot leaves its original ancestor tree; ancestor-dependent selectors
and SVG fragment references that depend on stripped IDs are not a portable snapshot contract.
Prefer a self-contained diagram/image, not a live input, video or raw canvas. Scene wrappers
must provide their normal static fallback. Do not put a core `animate` transform on the same
shared element: the module skips elements the core is animating.

## Behaviour

| Change                                                          | Result                                                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Adjacent forward/back                                           | Old and new snapshots move between their real boxes; only transform/opacity animate. |
| Non-adjacent jump, reduced motion, unavailable Web Animations   | Immediate final view, no flight.                                                     |
| An entity is step-hidden, missing or being animated by the core | No conflicting flight for it.                                                        |
| Rapid navigation                                                | Previous flight is cancelled before the new one.                                     |
| Content/layout changes while still                              | Refresh the cached source geometry before leaving.                                   |
| Overview, print, tab hidden, disposal                           | Finish/remove the flight; original DOM has no transient inline transform.            |
| Thumbnail/PDF/continuity copy                                   | No controller or renderer is initialized.                                            |

Snapshots are inert and hidden from assistive technology; the core retains focus ownership.
Text and graphics remain normal final-state DOM for PDF. This is not arbitrary path/mesh morphing
and does not require the View Transitions API: the module cannot wrap the core's already completed
navigation mutation, so it uses geometry and Web Animations instead.

## Controller API

For imperative integration, `createContinuity(canvas, { duration?, easing?, onError? })` accepts the
canvas that directly owns `[data-slide-index]` containers. It returns `active`, `running`,
`finish()` and `dispose()`. One controller owns each canvas; `continuityOf(canvas)` finds it.
`canvasBox(element, slide)` reports logical canvas geometry; `continuityKeys(slide)` checks keys.
`continuityElement(options)` shares a controller among the registered elements and releases it
when the last owner disconnects. Nothing is registered by importing the public module in Node.

Bad options/keys produce `VisualError`; use `onError` for dynamic failures (console by default).
A browser animation failure cancels already-created animations and removes the overlay rather
than leaving an invisible/inert obstruction. Unknown option names are rejected, not ignored.

## Check

Test actual forward/back/jump and interruption at more than one viewport scale. Inspect the
intermediate flight, not only its final screenshot. Also check keyboard focus, reduced motion,
overview and PDF. Unit geometry tests alone are not browser visual proof.
