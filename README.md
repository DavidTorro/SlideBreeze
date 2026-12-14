<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/slidebreeze-readme-dark-animated.gif">
  <source media="(prefers-color-scheme: light)" srcset="assets/brand/slidebreeze-readme-light-animated.gif">
  <img alt="SlideBreeze — Ideas in motion. The open-source presentation framework built for AI agents." src="assets/brand/slidebreeze-readme-light-animated.gif" width="1280">
</picture>

<br>

<img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
<img src="https://img.shields.io/badge/Node.js%20%E2%89%A522-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js ≥22">
<img src="https://img.shields.io/badge/pnpm-F69220?style=for-the-badge&logo=pnpm&logoColor=white" alt="pnpm">
<img src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest">
<img src="https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white" alt="Playwright">
<img src="https://img.shields.io/badge/Biome-60A5FA?style=for-the-badge&logo=biome&logoColor=white" alt="Biome">

<br>

<a href="https://www.npmjs.com/package/slidebreeze"><img src="https://img.shields.io/npm/v/slidebreeze?style=for-the-badge&color=3458F5&label=slidebreeze&logo=npm&logoColor=white" alt="npm: slidebreeze"></a>
<a href="https://www.npmjs.com/package/create-slidebreeze"><img src="https://img.shields.io/npm/v/create-slidebreeze?style=for-the-badge&color=3458F5&label=create-slidebreeze&logo=npm&logoColor=white" alt="npm: create-slidebreeze"></a>
<img src="https://img.shields.io/badge/offline%20%E2%80%93%20zero%20network%20requests-3458F5?style=for-the-badge" alt="Offline — zero network requests">
<img src="https://img.shields.io/badge/canvas%201920%C3%971080-3458F5?style=for-the-badge" alt="Canvas 1920×1080">
<img src="https://img.shields.io/badge/license-MIT-3458F5?style=for-the-badge" alt="License MIT">

<p>
  <img src="assets/brand/language-en-active.svg" alt="English (current language)" width="56" height="30"><a href="README.es.md"><img src="assets/brand/language-es-inactive.svg" alt="Leer en español" width="56" height="30"></a>
</p>

</div>

---

> **Status: early release.** `slidebreeze` and `create-slidebreeze` are published on the public
> registry (0.6.0). Requires Node.js 22.18+ and pnpm; start with the
> [getting started guide](docs/en/getting-started.md).
> Remaining cross-platform verification is tracked on the [roadmap](docs/spec/SlideBreeze.md#23-hoja-de-ruta).

SlideBreeze is an open-source framework that lets AI coding agents create expressive, animated
presentations. The agent designs every slide; SlideBreeze provides the engine, the conventions and
the tools to preview, check, build and export.

---

## Quickstart

```bash
pnpm create slidebreeze my-talk
cd my-talk
pnpm install
pnpm dev
```

---

## Agent workflow loop

Agents iterate until `validate` and `check` report zero errors, then hand off the finished artifact.

```
slidebreeze validate   # static review: schema, layout rules, missing text
slidebreeze check      # headless screenshots, overflow and broken-image reports
# fix → repeat until clean, then:
slidebreeze build      # one self-contained offline HTML
slidebreeze pdf        # PDF export (raster default; --vector for selectable text)
```

---

## What you get

| Output                                            | Details                                                                      |
| ------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Offline HTML**                                  | One self-contained file. Works with a double-click. Zero network requests.   |
| **Animated slides**                               | Steps, fade/zoom/wipe presets, staggering, number and chart animations.      |
| **Visual checks**                                 | `check` renders every slide, flags overflow, low contrast and broken images. |
| **PDF export**                                    | Raster PDF by default; `--vector` for selectable text; optional notes pages. |
| **[Radar](examples/radar/README.md)**             | Nine-slide editorial workflow story — highlights, zoom, original diagrams.   |
| **[Adapter Lab](examples/adapter-lab/README.md)** | Eight slides with optional Three.js, matrices, code and charts.              |

---

## For AI coding agents

If you are Claude Code, Codex or another AI agent making a **new presentation**:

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

---

## CLI reference

| Command                        | Description                                                 |
| ------------------------------ | ----------------------------------------------------------- |
| `slidebreeze dev`              | Live preview with hot reload                                |
| `slidebreeze validate`         | Static review: schema, missing text, contrast rules         |
| `slidebreeze check`            | Headless screenshots + visual problem report                |
| `slidebreeze build`            | One offline HTML file                                       |
| `slidebreeze pdf`              | PDF export (raster default; `--vector` for selectable text) |
| `slidebreeze add slide <name>` | Add a new slide to the project                              |

Full reference: [`docs/en/cli.md`](docs/en/cli.md)

---

## Examples

- **[Feature tour](examples/feature-tour/README.md):** 36 source-backed slides — editorial plan, shared-entity continuity, parameter-driven explanations and step-directed scenes.
- **[Radar](examples/radar/README.md):** a nine-slide editorial workflow story with original diagrams, staged highlights and contextual zoom.
- **[Adapter Lab](examples/adapter-lab/README.md):** eight slides with optional Three.js scenes, matrix arithmetic, code and charts. Static equivalents work in overview and PDF.
- **[Showcase](examples/showcase/):** the small framework regression fixture, kept separate from the richer product examples.

The [visual storytelling guide](docs/en/visual-storytelling.md) explains how to reuse these recipes without making every deck look alike.

---

## Documentation

- [Getting started](docs/en/getting-started.md)
- [CLI reference](docs/en/cli.md)
- [Visuals API](docs/en/visuals.md)
- [Visual storytelling guide](docs/en/visual-storytelling.md)
- [Outline and editorial plans](docs/en/outline.md)
- [Full documentation index](docs/en/README.md)
- [Specification](docs/spec/SlideBreeze.md) (Spanish)
- [Contributing](CONTRIBUTING.md)

---

## License

[MIT](LICENSE) © SlideBreeze contributors
