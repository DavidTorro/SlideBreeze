---
"slidebreeze": patch
---

Animations. `animate` says how an element appears and `step` says when: without a step it animates
when the slide is entered going forward, with one when its step is revealed, and a step without
`animate` fades in. Presets: `fade`, `fade-up`, `fade-down`, `fade-left`, `fade-right`, `zoom`,
`blur`, `pop`, plus `draw` (SVG strokes), `count` (numbers from `text.yaml`, read with the
separators of `lang`, digits of fixed width and the final width reserved) and `grow` / `grow-x`
(bars). An unknown name is an error in place of the slide, with a suggestion. `stagger={ms}`
delays the children that appear together, and with `animate` on the same element plays it on each
child. Custom animations: `animate={{ from: { opacity, x, y, scale, rotate, blur }, duration,
delay, easing }}`, with other keys refused by the types. Transitions between slides (`none`,
`fade`, `slide`, `zoom`) use the transition of the slide being entered and reverse `slide` going
back. Everything uses the Web Animations API with one 500 ms ease-out (1200 ms for `count`), jumps
to its end when you navigate fast, never animates when going back or opening at an address, and
becomes a 200 ms fade with `prefers-reduced-motion`.
