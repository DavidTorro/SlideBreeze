# Radar — an editorial workflow deck

A complete nine-slide SlideBreeze example about a small local-AI news workflow: read two sources
every morning, keep only what changed, let a local model draft one short email. It shows the
editorial quality bar for SlideBreeze decks (cream, near-black and magenta, strong sans type,
quiet folios) and a reusable recipe for **workflow diagrams with staged paths, highlights and a
contextual zoom**, built from the public slide API and optional `slidebreeze/visuals` helpers.

## Quick path

```bash
pnpm install                    # once, at the repository root
pnpm --filter radar dev         # live preview
pnpm --filter radar check       # screenshots of every step in .slidebreeze/check/
pnpm --filter radar build       # output/radar.html, one offline file
pnpm --filter radar pdf         # output/pdf/radar.pdf
pnpm --filter radar test:visual # real-browser tests of the built file and the PDF
```

Keys in the HTML: → / ← move, H overview, F full screen. Ctrl+P / Cmd+P prints every slide.

## The story

| #   | Slide id   | Idea                             | What moves                                  |
| --- | ---------- | -------------------------------- | ------------------------------------------- |
| 1   | `cover`    | One signal, not more noise       | Radar mark draws in; the signal pops        |
| 2   | `noise`    | Too much input                   | Step 1 veils ten sources, keeps two         |
| 3   | `workflow` | The whole loop on one page       | Step 1 draws one item's path; step 2 zones  |
| 4   | `focus`    | Highlight in context             | Step 1 veils around three nodes and frames  |
| 5   | `zoom`     | Zoom into the frame              | The camera grows out of the frame; callouts |
| 6   | `local`    | Local inference, bounded context | Inside the boundary; what stays out         |
| 7   | `prompt`   | Prompt and illustrative output   | The draft, then its bullets                 |
| 8   | `limits`   | Honest limits                    | One limit per step                          |
| 9   | `demo`     | Hand-off to the live demo        | What to watch                               |

Every word, label, alt text and speaker note lives in `slides/*/text.yaml`.

## Illustrative content

- The workflow, the sources wall, the prompt and the email are **illustrative**: written for this
  deck, not captured from a run. Each place that shows them says so on the slide.
- No performance, accuracy or reliability figures are claimed. Ollama is named only as an example
  of a local runner. No real email addresses, tokens or private data appear.

## Recipe: a workflow diagram with highlight and zoom

- **Graph** (`components/workflow.tsx`): positions in code, words from YAML (`nodes`, in the
  order of `NODES`). Public `Box`, `scaleBox`, `regionOf`, `edgePath` and `place` own the geometry.
  The example keeps its graph content; edges are SVG and nodes are measurable HTML.
- **Shared styles** (`styles/global.css`): Tailwind only scans slide folders, so the components
  use plain classes (`wf-*`, `folio`).
- **Staged path** (`03-workflow`): a second SVG of accent paths with `step={1} animate="draw"`.
- **Highlight** (`04-focus`): `step={1}` reveals four veil bands _around_ the frame, and the
  frame. Nothing is drawn twice.
- **Zoom** (`04-zoom`): its own slide with `"transition": "none"`. The zoomed copy is laid out at
  `scale={2}` (sizes, fonts and strokes through `--wf-scale`). Public `zoomFrom` computes the
  custom entrance and transform origin; `sequence` coordinates the locator to start 200 ms
  before the zoom ends. Only `transform` animates; reduced motion uses the runtime's short fade.

Two traps this example found, worth repeating in any deck:

1. **Never stack text over text.** `check` measures text even under an opaque layer and reports
   contrast errors. Reveal veils around the subject, not over a copy of it.
2. **Never zoom by transforming a large layout.** A CSS `transform: scale(2)` over the full graph,
   clipped by `overflow: hidden`, made Chromium print every PDF page at two thirds of its size
   whenever the zoom slide was not the last page. Laying the copy out at its zoomed size fixed it;
   the PDF test compares every page with a screenshot to catch this.

## Artwork and licenses

| Asset                                         | Source                                         | License                                    |
| --------------------------------------------- | ---------------------------------------------- | ------------------------------------------ |
| Radar mark, workflow schematic, veils, frames | Drawn for this example in SVG/CSS              | MIT, with the repository                   |
| Inter                                         | Built into SlideBreeze                         | OFL                                        |
| JetBrains Mono                                | Downloaded by SlideBreeze into `assets/fonts/` | OFL (`assets/fonts/OFL-JetBrainsMono.txt`) |
| Arrow icon                                    | Lucide via `slidebreeze/icons`                 | ISC                                        |

No pixels from the original Radar screenshots (which contain masked private data) or third-party
brand assets are used.

## Evidence

`tests/radar.spec.ts` opens `output/radar.html` from `file://` with the network blocked and checks:
every position (title, no console or page errors, a screenshot), → through all 24 positions and ←
back, the workflow path and zones, the veil and frame, the zoomed layout and its transform-only
entrance, the overview, reduced motion and the illustrative labels. `tests/pdf.spec.ts` runs the
public `slidebreeze pdf` on a temporary copy and compares every page (default and `--steps`) with a
screenshot of the same position, plus `--notes`.
