# MVP completion

Complete the local v0.1 acceptance criteria in specification §24. Branch: `feat/mvp-completion`.
Delivery: ask-on-risk; local work-unit commits, no publication. Runner: pnpm / Vitest / Playwright.

## Specs

- **S1** — «mira lo q tenemos hecho, por donde nos hemos quedado y todo y sigue hasta tener el MVP». Reconcile actual implementation and approved plans, then complete the functional MVP per specification §24. Existing approved acceptance criteria remain canonical in `print-styles.md`, `a11y-performance.md`, and `pdf-export.md`.
- **S2** — Preserve repository invariants and run lint, typecheck, unit tests, visual tests, showcase/template checks and PDF acceptance. Do not claim cross-platform or manual browser results without executing them. Cross-platform verification remains subject to `cross-os-tests.md` T0 (no GitHub remote).

## Tasks

- T1 — S1: reconcile phases and establish baseline; inline; done; baseline lint/types and 75 files / 693 tests passed; commit pending.
- T2 — S1, S2: print-styles and a11y-performance, per their approved feature documents; parallel bounded workers (independent behavior, each several files and >100 lines), parent integrates shared documentation; in_progress; commit pending.
- T3 — S1, S2: pdf-export, per its approved feature document; bounded writer parallel with a11y after print returned; in_progress (timed-out writer resumed from applied files); commit pending.
- T4 — S1, S2: functional acceptance and repository documentation state; inline plus independent verification for named risk items; pending; commit pending.

## Log

- L1 — User request verbatim: «mira lo q tenemos hecho, por donde nos hemos quedado y todo y sigue hasta tener el MVP».
- L2 — Reconciliation: clean `main` at `62d7813`; phases 0–2 implemented, phase 3 documents approved but all pending. No PDF module or print runtime exists. No remote configured. §24's remaining functional deliverable is PDF export; phase 3 also includes approved accessibility/performance work. Phase 4 publication is not inferred as required for the local functional MVP.
- L3 — Engram runtime rejected its contract before dispatch; mirror pending, local documents canonical. `gentle-ai` is not on PATH (`command not found`, exit 127); native assessment must report actual availability, never infer review closure or disable the user-owned switch.
- L4 — Forecast: print/a11y/PDF likely exceed 400 authored lines each; preserve behavior-specific local commits and record slice boundaries. Publication remains separate. Risk: item 3 (runtime and validator/check shared code affects existing deck behavior); independent verification required. New PDF-only command additions do not alone change existing contracts.
