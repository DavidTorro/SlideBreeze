---
"slidebreeze": patch
---

Printing. Ctrl+P / Cmd+P on the final HTML gives one 16:9 page of 1920 × 1080 px per slide, with
no bands or margins and the slide backgrounds printed as they look. Every slide prints in its final
state, also the ones never visited: every step revealed and every animation finished, `draw`,
`count` and `grow` included. The progress bar, the overview and the focus are left out, and a
video prints as its poster or else its first frame. Closing the print dialog leaves the presentation
on the same slide and step, without replaying anything. Nothing is loaded from the network.
