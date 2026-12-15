# Landing page — planning doc

> **This is a planning document for a future implementation session.**
> It describes the HTML structure and copy the landing page should have, not the actual HTML.
> Implementation: use `assets/brand/slidebreeze-banner-light-animated.gif` / dark variant for the
> hero; the animated Breeze icon HTML (`assets/brand/`) as a reusable component with timer cleanup
> on unmount; Inter Display for headlines; JetBrains Mono for code blocks.

---

## Page structure

### 1. Hero

**Visual:** full-width animated wordmark banner (light/dark variants via CSS `prefers-color-scheme`
or a JS toggle). Breeze's eyes blink autonomously; motion suspended when tab is hidden and when
`prefers-reduced-motion` is set (use a static PNG fallback).

**Headline (h1):** Ideas in motion.

**Subhead:** The open-source presentation framework built for AI agents.

**CTA buttons:**

- Primary: "Get started" → `docs/en/getting-started.md`
- Secondary: "See examples" → `#examples` anchor on this page

**Below the fold hint:** subtle scroll indicator.

---

### 2. Code / YAML pair

**Headline:** Design and content, side by side.

**Concept:** two columns (or stacked on mobile). Left: `slide.tsx` with JSX and `defineSlide`.
Right: `text.yaml` with the matching content fields. Syntax highlighting with JetBrains Mono.
Show how changing `text.yaml` alone updates the presentation without touching design code.

```
slide.tsx                       text.yaml
─────────────────────────       ─────────────────────────
import { defineSlide }          title: Meet **SlideBreeze**
  from "slidebreeze";           subtitle: Slides that breathe
                                cta: Get started
export default defineSlide(
  ({ text }) => (
    <h1>{text.title}</h1>
    <p>{text.subtitle}</p>
  )
);
```

---

### 3. Offline demo link

**Headline:** Works offline. No server needed.

**Body:** Every SlideBreeze presentation builds into one self-contained HTML file. Open it with a
double-click. Share it as an email attachment. Present without internet access.

**CTA:** "Download example (HTML)" → link to a prebuilt `showcase.html` artifact from the latest
release (or the `examples/showcase/output/` path in the repo).

---

### 4. Agent workflow quality loop

**Headline:** Agents check their own work.

**Visual:** a four-step loop with icons and brief labels:

```
validate → check → fix → build
```

| Step                   | What it does                                                    |
| ---------------------- | --------------------------------------------------------------- |
| `slidebreeze validate` | Static review: schema, missing text, contrast rules             |
| `slidebreeze check`    | Headless screenshots — overflow, broken images, visual problems |
| fix                    | Agent reads the report and corrects the issues                  |
| `slidebreeze build`    | One offline HTML file, clean and verified                       |

**Body copy:** Breeze isn't just decorative — `check` renders every slide in a headless browser,
takes screenshots, and writes a machine-readable report the agent can act on without human input.

---

### 5. Examples gallery

**Headline:** Made with SlideBreeze.

Three cards (or a horizontal scroll on mobile), one per product example:

| Card | Example      | Description                                                                            | Link                              |
| ---- | ------------ | -------------------------------------------------------------------------------------- | --------------------------------- |
| 1    | Feature tour | 36 source-backed slides with editorial plans, shared entities and step-directed scenes | `examples/feature-tour/README.md` |
| 2    | Radar        | Nine-slide editorial workflow with original diagrams and contextual zoom               | `examples/radar/README.md`        |
| 3    | Adapter Lab  | Eight slides with optional Three.js, matrices and live charts                          | `examples/adapter-lab/README.md`  |

Each card shows a static screenshot from the example's `check` output, the example name, and a
"View source" link to the folder in the repository.

---

### 6. Feature list

**Headline:** Everything you need. Nothing you don't.

Quick scannable list (two columns on desktop):

- One self-contained HTML file — works offline
- Fixed 1920×1080 canvas, scales to any screen
- Content in YAML — anyone can edit it
- Design in JSX — the agent writes it
- Steps, presets, staggering, animated numbers
- Transitions between slides
- Visual checks with Breeze — overflow, contrast, broken images
- PDF export (vector with selectable text by default; `--raster` for effects that do not print well)
- Optional 3D and interactive scenes (`slidebreeze/visuals`)
- MIT license, open source

---

### 7. Footer

- Logo (Breeze icon + wordmark, light/dark)
- Links: Docs · GitHub · npm · Contributing · License
- "Built with SlideBreeze" (eating our own cooking note, not a forced footer stamp on user decks)
- © SlideBreeze contributors · MIT

---

## Implementation notes for the build session

- Use `<picture>` with `srcset` for light/dark GIF variants (same pattern as the README banner).
- Breeze animated icon: embed the HTML variant inline as a reusable web component or vanilla JS
  class; clear the blink/gaze timer on `disconnectedCallback` / component unmount; expose a
  `reduced-motion` attribute that freezes the eyes.
- No remote fonts — Inter Display glyphs are converted to paths in the SVG assets; body text uses
  the system `ui-sans-serif` stack or a locally hosted Inter subset.
- No external JS dependencies for the landing itself.
- Keyboard accessible: all CTAs reachable by Tab; focus rings visible.
- Test: light mode, dark mode, `prefers-reduced-motion`, mobile viewport (375 px), and all links.
