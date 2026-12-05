---
"slidebreeze": patch
---

Steps and navigation. `step={n}` (a whole number above 0) hides an element until "next" reveals
it; elements with the same number appear together and a hidden step keeps its place. → / PageDown,
a click on the right half or a swipe left go forward; ← / PageUp, the left half or a swipe right go
back, and going back to a slide shows it complete. F toggles fullscreen and H opens an overview of
every slide grouped by section (click or Enter to open one, Escape to close). Clicks on links,
buttons, media and form fields never navigate. The address keeps the position as `#/slide/step`
without adding history entries, also from the offline file. `"progress": true` in
`presentation.json` adds a thin progress bar at the bottom of the canvas.
