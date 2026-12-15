# AGENTS.md — SlideBreeze

Guide for AI agents working on the **SlideBreeze framework itself**.
(Agents that _make presentations_ with SlideBreeze use `templates/default/AGENTS.md` instead.)

## What this is

SlideBreeze is an open-source (MIT) framework that lets AI coding agents create animated web
presentations. Each slide is a folder with a design file (`slide.tsx`) and a content file
(`text.yaml`). The output is **one self-contained HTML file** that works offline, plus a PDF.

**Source of truth:** [`docs/spec/SlideBreeze.md`](docs/spec/SlideBreeze.md) (in Spanish). Read the
relevant section before changing behavior. Key sections: §7 project format · §8 slide API ·
§9 canvas · §10 steps and navigation · §11 animations · §12 styles · §13 build · §14 CLI and
`check` · §15 PDF · §21 repo and tools · §22 how we work · §23 roadmap.

## Current state

- Done: Preparation A and B, phase 0 (`jsx-runtime`, `canvas-scaling`, `single-html-min`) and
  phase 1 (`presentation-schema`, `steps-navigation`, `theme-styles`, `animations`,
  `showcase-demo`). The phase 1 milestone is the five-slide demo in `examples/showcase/`, which is
  also the visual test fixture (reference screenshots in `tests/showcase.spec.ts-snapshots/`).
- Phase 2 (tools for the AI) done: its milestone, an AI making a deck alone with only the docs of a
  new project, passed (`odd/tasks/create-slidebreeze.md`, L8). Its features: `cli-core`, the `slidebreeze` command with `dev`
  (compile errors shown on their own slide, whole-presentation errors over the canvas), `build`
  and `add slide` (spec §14, user docs in `docs/en/cli.md` and `docs/es/cli.md`); `full-build`,
  the complete build of §13 (images, font subsets, remote resources, size warning); `validate`,
  the static review of §14.1 (rules in `src/validate/`), which also writes the `text.yaml` types;
  and `check` (headless Chromium screenshots of every step and visual problems, spec §14.2; code
  in `src/check/`). `validate` and `check` share one report format in `src/cli/report.ts`; and
  `create-slidebreeze` (`packages/create-slidebreeze/`, spec §14.5), which copies
  `templates/default/`, a workspace package with the `AGENTS.md` for the AI that makes decks
  (spec §16). Tests keep that `AGENTS.md` in step with presets, transitions and commands.
- Phase 3 local implementation is available: print styles, PDF (steps/notes/raster/selection),
  accessibility and performance checks. Manual Firefox/Safari, cross-OS and outstanding independent/
  native reviews remain pending; do not describe the whole phase as closed. See `odd/tasks/mvp-completion.md`.
- Product-quality examples: `examples/radar/` (editorial workflow, 9 slides) and
  `examples/adapter-lab/` (optional Three.js scene, matrices/code/charts, 8 slides). Their recipes are
  in `docs/en/visual-storytelling.md` and `docs/es/visual-storytelling.md`. Keep the small showcase
  as the stable framework regression fixture. Three.js belongs only to the optional example,
  not the default runtime. Product acceptance is tracked in `odd/tasks/reference-quality-mvp.md`.
- Optional public visuals live in `src/runtime/visuals/` and are exported as `slidebreeze/visuals`.
  Keep them out of the default player import graph; the default runtime budget is 42,773 bytes (raised in v1).
  The boundary test recurses into runtime subfolders and rejects imports outside runtime. API docs:
  `docs/en/visuals.md`, `scenes.md`, `graphics-validation.md` (mirrored in Spanish).
- v1 (`odd/tasks/v1.md`, contract resolutions in its S11): presets `split-words`, `typewriter`,
  `ken-burns`, `code-reveal` and a springier `pop` (`src/runtime/text-effects.ts`) with
  `animate-delay`/`animate-duration`; visuals `ProgressBar`, `Timeline`, `Hotspot`, `Compare`,
  `ZoomPan`; overview captions and `build --no-index`; optional `theme.dark` with toggle (button +
  T, `--no-toggle`); optional top-level `sections` with generated covers (`playbackSlides` in
  `src/build/project.ts` is the playback order every tool must use); commands `add image`,
  `inspect` (`src/inspect/`) and `thumbnail` (`src/thumbnail/`). Everything is backward compatible.
- The commands below exist. `pnpm showcase:check` and `pnpm template:check` must stay green
  (0 errors); review the screenshots they write in `.slidebreeze/check/`. A change to the slide API,
  presets, transitions or commands also updates `templates/default/AGENTS.md`.
- New CLI commands go in `packages/slidebreeze/src/cli/commands/<name>.ts` and are listed in
  `src/cli/commands/index.ts`. Repo scripts that generate files of the repository (schema, icons)
  live in `packages/slidebreeze/scripts/`. The showcase's `typecheck` runs `slidebreeze validate`
  first, which writes the text types `tsc` needs.

## Repo map (planned)

```text
packages/slidebreeze/src/
  runtime/   ships inside the final HTML: JSX→DOM, scaling, navigation, animations
  build/     YAML, Tailwind, images, fonts, single-HTML inlining
  validate/  static review without a browser (slidebreeze validate)
  check/     headless Chromium screenshots and measurements
  pdf/       PDF export
  schema/    presentation.json schema (Zod → JSON Schema)
  cli/       dev, add, validate, check, build, pdf
packages/create-slidebreeze/   `pnpm create slidebreeze`
templates/default/             project template (has its own AGENTS.md)
examples/showcase/             5-slide demo, also the visual test fixture
docs/en · docs/es · docs/spec  user docs (mirrored) and specification
odd/tasks/                     feature documents for big changes
```

## Commands (planned)

```bash
pnpm install          # install everything
pnpm test             # Vitest
pnpm lint             # Biome (format + lint)
pnpm typecheck        # tsc --noEmit across packages
pnpm build            # build all packages with tsdown
pnpm test:visual      # Playwright on the showcase and the framework fixtures
pnpm --filter showcase dev     # slidebreeze dev on the showcase
pnpm --filter showcase build   # slidebreeze build: examples/showcase/output/showcase.html
pnpm showcase:check   # run slidebreeze check on examples/showcase
pnpm template:check   # run slidebreeze check on templates/default
pnpm changeset        # record a user-visible change
```

## Non-negotiable rules

- **pnpm only.** Never write npm or yarn commands in code, docs or scripts.
- **No React.** Slides use our own JSX runtime that produces DOM. Use `class`, not `className`.
- **The final HTML makes zero network requests.** Everything is inlined at build time.
- **Fixed 1920×1080 canvas.** No `vw`/`vh`, no media queries, no Tailwind responsive variants
  inside slides.
- **Only `runtime/` ships in the HTML.** Never import build-time dependencies (Tailwind, sharp,
  Playwright, Vite…) from `runtime/`.
- **Deck text lives in `text.yaml`.** Templates and the showcase never hardcode text in `slide.tsx`.
- **Animate only `transform`, `opacity` and `filter`.** Always honor `prefers-reduced-motion`.
- **Language:** code, comments, commit messages and identifiers in English. User docs exist in
  both `docs/en` and `docs/es`; change both together. The spec is in Spanish.
- **Dependencies:** add one only with a clear reason; MIT-compatible licenses only.
- **Never claim a feature works** unless a test or `check` proves it.

## How we work (ODD)

The process grows with the risk of the change, not out of habit.

1. **Authorize.** Questions, reviews and proposals are read-only: don't edit files.
2. **Explore** related code in proportion to the task.
3. **Resolve uncertainty.** At most one focused question if there is a product decision.
   Challenge a risky premise once.
4. **Classify** with the diff test:
   - **Small:** understood, contained, and resumable from the request plus the git diff alone.
     Do it directly.
   - **Big:** spans sessions, waits on something external, or has requirements too long to
     survive context compaction. File count never decides.
5. **Big → write `odd/tasks/<feature>.md` before coding**, and say in one line how many tasks it has:
   - `## Specs`: S1, S2… with the user's literal words in quotes, plus acceptance criteria.
     Reference spec sections (e.g. "per §11.2") instead of copying them.
   - `## Tasks`: one line per task, the S# it covers, and its commit (or `pending`).
   - `## Log`: L1 is the original request, verbatim. Add new entries for later changes.
6. **Implement task by task.** Write a failing test first when an executable test exists
   (red → green → refactor). Visual behavior is verified with Playwright screenshots of the
   showcase. Commits are reviewable chunks of about 400 changed lines.
7. **Close.** Report what was verified, what failed or is pending, and the next step.

When delegating to a subagent, pass the path of the feature doc, never a summary of it.

### SlideBreeze traps: always big, even for one line

- The format of `presentation.json` or `text.yaml`.
- The slide API: `defineSlide`, `text`, `step`, `animate`, `stagger` and the preset names.
- The guarantee that the final HTML makes no network requests.
- Publishing a release.

These changes also update `docs/spec/SlideBreeze.md` in the same change, because users' existing
decks depend on them.

## Definition of done (every change)

- `pnpm lint`, `pnpm typecheck` and `pnpm test` pass.
- If rendering changed: `pnpm showcase:check` is green and screenshots were reviewed.
- User-visible change: a changeset exists and `docs/en` + `docs/es` are updated.
- Contract change (traps above): the spec is updated.
- Big change: every task in the feature doc has its commit.
