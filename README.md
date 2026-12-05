# SlideBreeze

**Animated web presentations, made with AI coding agents.**

[Leer en español](README.es.md)

> **Status: pre-alpha.** SlideBreeze is at the specification stage. There is no installable package
> yet. Follow the [roadmap](docs/spec/SlideBreeze.md#23-hoja-de-ruta) to see what comes next.

SlideBreeze is an open-source framework that lets AI coding agents such as Claude Code and Codex
create expressive, animated presentations. The agent designs every slide; SlideBreeze provides the
engine, the conventions and the tools to preview, check, build and export.

## How it will work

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
pnpm create slidebreeze my-talk   # new project
slidebreeze dev                   # live preview
slidebreeze check                 # screenshots + visual checks the agent can read
slidebreeze build                 # one self-contained HTML file
slidebreeze pdf                   # PDF export
```

## Highlights

- **One HTML file.** Works offline with a double click. No server, nothing to install.
- **Same result everywhere.** A fixed 1920×1080 canvas that scales to any screen.
- **Content separate from design.** Non-technical people edit text without touching code.
- **Animation built in.** Steps, presets, staggering, transitions, animated charts and numbers.
- **Agents check their own work.** `check` renders every slide, takes screenshots and reports
  overflowing text, low contrast and broken images.
- **PDF export.** Vector PDF, optionally one page per step or with speaker notes.

## Documentation

- [Specification](docs/spec/SlideBreeze.md) (Spanish)
- [Documentation](docs/en/README.md)
- [Contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE) © SlideBreeze contributors
