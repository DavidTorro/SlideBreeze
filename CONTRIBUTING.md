# Contributing to SlideBreeze

Thanks for your interest in SlideBreeze! This guide explains how to set up the repo, how we work
and what a good pull request looks like.

> SlideBreeze is pre-alpha. The [specification](docs/spec/SlideBreeze.md) (in Spanish) describes
> what we are building. Discussing an idea in an issue before writing code saves everyone time.

## Setup

You need **Node.js 22.18 or newer** and **pnpm** (we use pnpm only; please don't commit npm or yarn
lockfiles).

```bash
git clone <repo-url>
cd slidebreeze
pnpm install
```

Useful commands:

```bash
pnpm lint        # format and lint with Biome
pnpm format      # apply Biome fixes
pnpm typecheck   # TypeScript checks across packages
pnpm test        # Vitest
pnpm build       # build all packages
pnpm changeset   # record a user-visible change
```

## Browser and PDF checks

`pnpm test:visual`, `pnpm showcase:check`, `pnpm template:check` and `pnpm showcase:pdf` exercise
Chromium and the final offline HTML. The first check/PDF run installs Chromium into Playwright's
shared cache. PDF page-image comparisons additionally require Poppler's `pdftoppm` on PATH;
the test fails explicitly when it is missing. This is a test-only prerequisite, not a requirement
for creating presentations or running `slidebreeze pdf`.

CI runs lint, type checks, unit/integration tests and builds on Linux, macOS and Windows. Visual
reference images currently cover macOS; reviewed cross-OS reference images and native print-dialog
coverage are separate from that CI matrix. Current Chromium/Firefox and native WebKit acceptance is
recorded in `odd/tasks/release-ready.md`; the original plan remains in `odd/tasks/cross-os-tests.md`.
Do not widen image or performance tolerances to bypass failures.

## How we work

We follow **ODD (Organic Driven Development)**: the amount of process grows with the risk of the
change. The full rules are in [AGENTS.md](AGENTS.md); in short:

- **Small change** (easy to understand and to review from the diff alone): just open a pull request.
- **Big change** (several sessions, real risk, or long requirements): first write a feature document
  in `odd/tasks/<feature>.md` with `## Specs`, `## Tasks` and `## Log`, then implement it task by task.
- **Always big**, even if it is one line: changes to the `presentation.json` or `text.yaml` format,
  to the slide API (`defineSlide`, `text`, `step`, `animate`, `stagger`), to the guarantee that the
  final HTML makes no network requests, or to the release process. These also update the
  specification.

## Rules of thumb

- No React: slides use SlideBreeze's own JSX runtime. Use `class`, not `className`.
- The final HTML never makes network requests.
- Slides use a fixed 1920×1080 canvas: no `vw`/`vh`, media queries or Tailwind responsive variants.
- Only `packages/slidebreeze/src/runtime/` ships inside the final HTML.
- Write a failing test first when an executable test is possible.
- Code, comments and commit messages are in English. User docs live in `docs/en` and `docs/es`:
  update both.
- New dependencies need a clear reason and an MIT-compatible license.

## Pull requests

- Keep them focused and reviewable (around 400 changed lines is a good upper bound).
- Add a changeset (`pnpm changeset`) for any user-visible change.
- Make sure `pnpm lint`, `pnpm typecheck` and `pnpm test` pass.
- If rendering changed, include screenshots.
- Link the feature document for big changes.

## Using AI agents

AI-assisted contributions are welcome. Agents should read [AGENTS.md](AGENTS.md) (Claude Code reads
[CLAUDE.md](CLAUDE.md), which imports it). You are responsible for every line you submit: review
and test what your agent writes.

## Code of conduct

By participating you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
