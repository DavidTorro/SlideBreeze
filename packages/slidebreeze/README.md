# SlideBreeze

Animated web presentations made with AI coding agents. Build one self-contained HTML file
that works offline, or export a PDF. Slides use SlideBreeze's own JSX runtime, not React.

## Start a presentation

Requires **Node.js 22.18 or newer** and **pnpm**.

```bash
pnpm create slidebreeze my-talk
cd my-talk
pnpm install
pnpm dev
```

Content lives in `text.yaml`; slide design lives in `slide.tsx`. The generated `AGENTS.md`
guides the AI agent. Run `pnpm slidebreeze check` for screenshots and visual checks,
`pnpm build` for offline HTML, and `pnpm slidebreeze pdf` for PDF export.

## Documentation

- [Getting started](https://github.com/DavidTorro/SlideBreeze/blob/main/docs/en/getting-started.md)
- [Documentación en español](https://github.com/DavidTorro/SlideBreeze/blob/main/docs/es/README.md)
- [CLI reference](https://github.com/DavidTorro/SlideBreeze/blob/main/docs/en/cli.md)
- [Contributing](https://github.com/DavidTorro/SlideBreeze/blob/main/CONTRIBUTING.md)

[MIT license](https://github.com/DavidTorro/SlideBreeze/blob/main/LICENSE).
