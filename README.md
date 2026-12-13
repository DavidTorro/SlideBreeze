# SlideBreeze

**Animated web presentations, made with AI coding agents.**

[Leer en español](README.es.md)

> **Status: early release.** `slidebreeze` and `create-slidebreeze` are published on the public
> registry (0.4.0). Use Node.js 22.18+ and pnpm; start with the [getting started guide](docs/en/getting-started.md).
> Remaining cross-platform verification is tracked on the [roadmap](docs/spec/SlideBreeze.md#23-hoja-de-ruta).

SlideBreeze is an open-source framework that lets AI coding agents such as Claude Code and Codex
create expressive, animated presentations. The agent designs every slide; SlideBreeze provides the
engine, the conventions and the tools to preview, check, build and export.

## For AI coding agents

If you are Claude Code, Codex, or another AI agent making a **new presentation**:

1. Read [`templates/default/AGENTS.md`](templates/default/AGENTS.md) — it has everything you need.
2. Run `pnpm create slidebreeze <name>` to scaffold a new project.
3. Use `slidebreeze dev` to preview and `slidebreeze check` to self-verify.

If you are working **on the framework itself**, read [`AGENTS.md`](AGENTS.md) instead.

---

## How it works

Each slide is a folder: the design in `slide.tsx`, the content in `text.yaml`.

```yaml
# slides/01-intro/text.yaml — anyone can edit this
title: Meet **SlideBreeze**
subtitle: Slides that *breathe*
```

```tsx
// slides/01-intro/slide.tsx — the AI writes this
import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section class="grid place-content-center gap-8 bg-bg text-text">
    <h1 animate="fade-up" class="font-heading text-8xl">
      {text.title}
    </h1>
    <p animate="fade-up" class="text-muted">
      {text.subtitle}
    </p>
  </section>
));
```

```bash
# Create a presentation from the published packages:
pnpm create slidebreeze my-talk
cd my-talk
pnpm install
pnpm dev

# Explore examples from a repository clone:
pnpm install
pnpm --filter feature-tour dev   # 36-slide source-backed tour of the framework
pnpm --filter radar dev          # editorial workflow, highlights and zoom
pnpm --filter adapter-lab dev    # real 3D, matrices, code and charts

# Inside a presentation project:
pnpm slidebreeze dev            # live preview
pnpm slidebreeze check          # screenshots + visual checks the agent can read
pnpm slidebreeze build          # one self-contained HTML file
pnpm slidebreeze pdf            # PDF export
```

## Highlights

- **One HTML file.** Works offline with a double click. No server, nothing to install.
- **Same result everywhere.** A fixed 1920×1080 canvas that scales to any screen.
- **Content separate from design.** Non-technical people edit text without touching code.
- **Animation built in.** Steps, presets, staggering, transitions, animated charts and numbers.
- **Agents check their own work.** `check` renders every slide, takes screenshots and reports
  overflowing text, low contrast and broken images.
- **PDF export.** Vector PDF, optionally one page per step or with speaker notes.
- **Reusable visuals, opt-in.** `slidebreeze/visuals` supplies accessible diagrams, charts, matrices,
  coordinated sequences, contextual zoom and a renderer-independent scene lifecycle; unused decks
  keep their original runtime size. See the [API guide](docs/en/visuals.md).
- **Explanation before decoration.** Optional [editorial plans](docs/en/outline.md),
  [shared entities](docs/en/continuity.md), [native parameter controls](docs/en/interactive.md)
  and [directed cameras/layers](docs/en/direction.md) make the relationship observable.

## See the product

- **[Feature tour](examples/feature-tour/README.md):** 36 source-backed slides with an editorial
  plan, real shared-entity continuity, parameter-driven explanations and step-directed scenes.

- **[Radar](examples/radar/README.md):** a nine-slide editorial workflow story with original
  diagrams, staged highlights and a contextual zoom.
- **[Adapter Lab](examples/adapter-lab/README.md):** an eight-slide explainer with optional
  Three.js scenes, matrix arithmetic, code and charts. Static equivalents work in overview and PDF.
- **[Showcase](examples/showcase/):** the small framework regression fixture, kept separate from
  the richer product examples.

Each example builds one offline HTML file and a PDF. The [visual storytelling guide](docs/en/visual-storytelling.md)
explains how an agent can reuse these recipes without making every deck look alike.

## Documentation

- [Specification](docs/spec/SlideBreeze.md) (Spanish)
- [Documentation](docs/en/README.md)
- [Contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE) © SlideBreeze contributors
