# Project structure

A deck has a `presentation.json`, a folder per authored slide containing `slide.tsx` and `text.yaml`, optional slide-local `style.css`, shared `styles/global.css` and `assets/fonts/`. Generated HTML and PDFs live in `output/`; generated types and check screenshots live in `.slidebreeze/`.

The manifest's `slides` entries give each slide a stable `id` and a project-relative `dir`. Folder names do not decide playback order.

## Optional chapters

Use top-level `sections` to order slides into chapters and generate a theme-token-based cover before each one:

```json
{
  "id": "my-talk",
  "title": "My talk",
  "slides": [
    { "id": "intro", "dir": "slides/01-intro" },
    { "id": "data", "dir": "slides/02-data" },
    { "id": "closing", "dir": "slides/03-closing" }
  ],
  "sections": [
    { "title": "Context", "slides": ["data", "intro"] },
    { "title": "Next steps", "slides": ["closing"] }
  ],
  "showSectionProgress": true,
  "sectionBreak": "pause"
}
```

Every authored slide must appear exactly once across the sections, and every listed ID must exist. Sections and their slide lists must be nonempty. `pnpm slidebreeze validate` reports unknown, duplicated or orphaned IDs.

Playback follows section order, then each section's ID list: in this example, **Context cover → data → intro → Next steps cover → closing**. Covers require no folders or YAML files. They use the theme background, text and heading-font tokens.

- `showSectionProgress: true` optionally shows a segmented chapter-progress indicator. It is separate from the existing `progress: true` slide-progress bar.
- `sectionBreak: "pause"` optionally requires a second press in the same direction before crossing a chapter boundary, forwards or backwards. Revealing steps within a slide still takes one press. Direct jumps from the overview or a hash do not pause.
- Generated covers count as slides in the overview, address hashes and PDF selection numbers. Here `#/4` and PDF `--slides 4` refer to the second cover. Covers have no steps or speaker notes.
- Cover IDs start at `section-1`, `section-2`, etc.; `-cover` is appended if an authored ID already uses that name.

Without top-level `sections`, existing slide order and the optional per-slide `section` field work unchanged. Per-slide `section` groups consecutive slides in the overview without generating covers. Do not mix it with top-level `sections` in the same deck.

Press **H** for the overview: captions show a two-digit position and the first heading (or slide ID). Use arrows to select and **Enter** or **Space** to jump. **H** or **Escape** closes it without changing position. Build with `pnpm slidebreeze build --no-index` to disable the overview.
