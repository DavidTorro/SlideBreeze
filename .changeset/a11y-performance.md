---
"slidebreeze": patch
---

Accessibility and performance. Links, buttons and fields of a slide reached with Tab show a clear
ring in the theme's `text` color (a slide may set its own); Tab only visits the slide on screen, and
when the slide that had the focus is left, the focus moves to the canvas instead of getting lost.
Each slide is a group named by its number ("3 / 5") for screen readers, and entering a slide
announces its number and first heading, once (revealing steps announces nothing). `validate` has two
new rules: `img-alt` (error, an `<img>` without `alt`; `alt=""` marks a decorative image) and
`tabindex` (warning, a `tabindex` above 0). `check` has a new rule, `slide-title` (warning, a slide
with no heading at its last step that people can see or screen readers can read). New tests hold the
final HTML to fixed thresholds: the first slide on screen with its fonts in under 1 s (also in a
deck of 50 slides), no animation frame over 50 ms, and a budget for the runtime's code.
