---
"slidebreeze": major
"create-slidebreeze": major
---

SlideBreeze 1.0: new animation presets (`split-words`, `typewriter`, `ken-burns`, `code-reveal`,
a springier `pop`) with `animate-delay`/`animate-duration` attributes; optional visuals
`ProgressBar`, `Timeline`, `Hotspot`, `Compare` and `ZoomPan`; overview captions and
`build --no-index`; an optional `theme.dark` with an audience dark/light toggle (button and key T,
`build --no-toggle`); optional top-level `sections` with generated chapter covers,
`showSectionProgress` and `sectionBreak`; and the commands `add image`, `inspect` and `thumbnail`.
`slidebreeze pdf` is vector by default again, as spec §15 says (selectable text); `--raster` gives
screenshots and `--vector` stays as an alias. Existing decks keep working unchanged.
