# Brand identity implementation

Apply the approved SlideBreeze brand kit (Breeze V4, `assets/brand/`) to the repository:
redesign the README, integrate the mascot and wordmark, and prepare the foundation for a landing page.
Branch: `feat/brand-identity`. Delivery: ask-on-risk; no npm publish without explicit authorization.

## Specs

- **S1 — Assets already in repo.** `assets/brand/` contains all needed files. Brand specification: `assets/brand/BRAND.md` (read it in full before writing any copy or placing any image). Do NOT commit the full 160-file kit; the selected 21 files already in the repo are the working set.
- **S1b — Mascot name.** The mascot is named **Breeze**. Use this name in all copy, docs and interface text. Examples: "Breeze is thinking...", "say hi to Breeze". Never use "the robot", "the mascot" or "the icon" in user-facing text.
- **S2 — README.md and README.es.md redesign.**
  - Start with the responsive light/dark animated README banner (GitHub `<picture>` markup, as in `BRAND.md §7`).
  - Claim: **"Ideas in motion."** — supporting: _"The open-source presentation framework built for AI agents."_
  - Sections in order: banner → one-line descriptor → badges (npm version, license MIT) → quickstart (`pnpm create slidebreeze my-talk`) → agent workflow loop (validate → check → fix → build) → what you get (offline HTML, animated slides, PDF, visual checks, Radar/Lab examples) → install & CLI table → docs links → license.
  - Preserve all existing links; reconcile any stale CLI flags (PDF raster is default; `--vector` for selectable text).
  - Both `README.md` and `README.es.md` updated together.
- **S3 — BRAND.md at repo root (optional alias).**
  - Add a short `BRAND.md` at root that points to `assets/brand/BRAND.md` and lists the canonical asset paths. Only if it adds navigation value; otherwise skip.
- **S4 — Mascot geometry in the CLI error/success output (optional, low-priority).**
  - The `slidebreeze dev` error slide and `slidebreeze check` report could display the error/success expression SVG inline. Only if it does not change the CLI output format or add a dependency. Skip if it complicates the report format; mark as stretch goal.
- **S5 — Foundation for a future landing page.**
  - Create `docs/en/landing.md` with the HTML structure/copy the landing should have (not the actual HTML): hero with animated wordmark, claim, CTA, code/YAML pair, offline demo link, examples gallery, quick feature list. This is a planning doc for a future session, not an implementation.
  - Mirror as `docs/es/landing.md`.
- **S6 — Verification.**
  - `pnpm lint`, `pnpm typecheck`, `pnpm test` pass.
  - Inspect actual GitHub rendering of the README (open `README.md` in browser after push to a branch; check dark/light mode banner switching).
  - All links in the README resolve; no broken image paths.
  - Do not change `packages/`, `src/`, `examples/` or any runtime code.

## Tasks

- T1 | S1 | parent | done | Audit existing READMEs and assets; confirm asset paths and banner dimensions | commit: pending.
- T2 | S2 | writer | done | Redesign README.md and README.es.md with brand assets and correct copy | commit: pending.
- T3 | S3 | parent | done | Optional root BRAND.md alias | commit: pending.
- T4 | S5 | parent | done | Draft landing.md (EN + ES) as planning doc | commit: pending.
- T5 | S6 | parent | done | Verify rendering, links and suite; commit and push | commit: pending.

## Log

- L3: All tasks completed. Commit 7c7df47 on feat/brand-identity covers S1, S2, S3, S5. S6 verified: pnpm lint, typecheck, test all pass (1056 tests). Branch pushed; PR pending user decision. S4 (CLI mascot geometry) marked stretch goal, not implemented.
- L1: User provided brand kit zip (ChatGPT, Breeze V4). Kit contains 160 files: 7 icon expressions × 2 lockups × 2 themes × 2 backgrounds in SVG/PNG; animated GIF/WebP/SVG/HTML variants; general banner 1600×600 and README banner 1280×480; `BRAND.md` spec and `PREVIEW.png`. 21 canonical files copied to `assets/brand/` by parent session. Full kit retained at `/tmp/slidebreeze-brand-kit/slidebreeze-brand-kit/` (session-local, not committed).
- L2: Brand decisions (from `BRAND.md`): claim "Ideas in motion.", cobalt blue `#3458F5`, canvas `#F5F6F2`, ink `#151820`, Inter Display wordmark, Breeze mascot with 7 expressions, raster PDF default confirmed. Implementation task created for next session.
