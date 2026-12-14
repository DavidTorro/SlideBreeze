# MVP completion

Complete the local v0.1 acceptance criteria in specification §24. Branch: `feat/mvp-completion`.
Delivery: ask-on-risk; local work-unit commits, no publication. Runner: pnpm / Vitest / Playwright.

## Specs

- **S1** — «mira lo q tenemos hecho, por donde nos hemos quedado y todo y sigue hasta tener el MVP». Reconcile actual implementation and approved plans, then complete the functional MVP per specification §24 AND the subsequently accepted reference-quality scope in `reference-quality-mvp.md`. Existing phase-3 acceptance remains canonical in `print-styles.md`, `a11y-performance.md`, and `pdf-export.md`; technical checklist completion alone no longer closes the product MVP.
- **S2** — Preserve repository invariants and run lint, typecheck, unit tests, visual tests, showcase/template checks and PDF acceptance. Do not claim cross-platform or manual browser results without executing them. Cross-platform verification remains subject to `cross-os-tests.md` T0 (no GitHub remote).

## Tasks

- T1 — S1: reconcile phases and establish baseline; inline; done; baseline 75 files / 693 tests; tracking in `7f662fa`.
- T2 — S1, S2: print-styles and a11y-performance; print worker first, then a11y/PDF parallel and parent integration; implemented (`7f662fa`, `329620e`, `e4b01b2`, `d8a6f0e`); closure blocked on due native review, original a11y verification and manual Firefox/Safari.
- T3 — S1, S2: pdf-export; bounded writer parallel with a11y and parent fatal-readiness fix; implemented and functionally checked in `cf18910`; closure blocked on original independent-verification gap and due native review.
- T4 — S1, S2: original and expanded product acceptance; docs in `e1fab3c`, Radar `17dc014`, Lab `0b81dd0`; functional proof passed, Lab independently verified; blocked on remaining native/original-unit/manual proof, not awaiting more implementation.

## Log

- Current 0.4.1 release readiness is tracked in `release-ready.md`: fresh independent a11y/PDF source/artifact acceptance found no blockers; current full parent suites pass, Firefox accessibility passes and native WebKit clipping/gradient defects were reproduced and corrected. CI covers Linux/macOS/Windows functionality. Historical native-review records are not retroactively approved, and reviewed cross-OS visual references/full native print-dialog coverage are not claimed. This release acceptance does not silently declare every original phase-3/manual criterion closed.

- Local implementation/handoff: source and docs are in behavior-specific commits on `feat/mvp-completion`, no push/publication. Final proof: 761 unit + 170 browser tests (116 framework + 35 Radar + 19 Lab), workspace lint/types/build, showcase/template checks and all three PDFs passed. `pnpm test:reference` alias also ran successfully, 35 + 19 tests. Default runtime budget unchanged. Radar 9-page PDF; Lab 8-page PDF; Lab has 3 visible SwiftShader warnings. Final original a11y/PDF proof is still missing after its rate_limit; the later FIRST verifier of the NEW Lab unit passed 19 tests + 7 probes and must not be misrepresented as retrying or covering the old candidate. The original check can resume only after the required explicit human request; native review needs configured review-resilience routing then fresh bound STATUS. Manual Firefox/Safari and real Windows/Linux remain unrun. Engram mirror/session handoff persistence pending because its runtime contract is incompatible.

- Scope correction, user verbatim: «a ver es que yo lo que quiero llegar es a este tipo de producto que puedes ver en el zip adjunto y las webs que te paso aqui:» followed by https://slides.gdguam.es/huggingface/#1.1, https://slides.gdguam.es/ml-contest/#1.1, https://slides.gdguam.es/ml-contest-final/#1.1 and radar.zip. User then selected «Radar y también el nivel visual de las tres webs». Preserve existing phase-3 work, expand product acceptance through `odd/tasks/reference-quality-mvp.md`; T4 cannot close on CLI/PDF checks alone.

- Final independent a11y/PDF verification `mxdl8td8-8-88j9` failed with `rate_limit`, no verdict. Automatic verifier cycle ended; no fallback or retry. A fresh bounded verification requires restored availability plus an explicit human request. Existing parent proof remains: 760 unit tests, 116 visual tests, lint/types, both checks and 5/13/5-page PDFs green. Parent is completing remaining authorized functional diagnostics and local handoff; independent verification and native routing remain blockers, not approvals.

- Native review of print slice (`62d78136fb07852faff044a3dfe0103ab27bd929` → `329620e`) is bound to `review-4dc7916e8802410d`. First inspect rejected abbreviated SHA; corrected selector used full SHA. First consent became invalid when concurrent PDF writer changed untracked inventory; no lineage then. Fresh user grant created lineage. Capture blocked before launching/submitting any reviewer: no model configured for `review-resilience`. Forecast: transport `pi_host_relay`, model_runs 3, lenses `review-resilience`, `review-readability`, `review-reliability`. Do not retry until human configures routing, then fresh STATUS and exact offered continuation. Functional work continues; native approval/closure must not be claimed.
- Parent final acceptance launched (job-3): types, unit suite, full visuals, showcase/template checks, normal/steps/notes PDFs and template PDF. Independent final a11y/PDF verifier running. `pnpm lint` passed after formatting spec tables. Engram remains unavailable; no mirror write was attempted after the contract rejection.

- Print work-unit commit `7f662fa` (base `62d7813`): 1257 additions/deletions including complete print fixture/tests. This exceeded the approximate 400-line review target; keep it as a single cohesive behavior/test unit, flag reviewer workload, and do not infer publication approval. Native assessment/independent verification still pending. Follow-on units must not be accumulated into this candidate.

- L1 — User request verbatim: «mira lo q tenemos hecho, por donde nos hemos quedado y todo y sigue hasta tener el MVP».
- L2 — Reconciliation: clean `main` at `62d7813`; phases 0–2 implemented, phase 3 documents approved but all pending. No PDF module or print runtime exists. No remote configured. §24's remaining functional deliverable is PDF export; phase 3 also includes approved accessibility/performance work. Phase 4 publication is not inferred as required for the local functional MVP.
- L3 — Engram runtime rejected its contract before dispatch; mirror pending, local documents canonical. `gentle-ai` is not on PATH (`command not found`, exit 127); native assessment must report actual availability, never infer review closure or disable the user-owned switch.
- L4 — Forecast: print/a11y/PDF likely exceed 400 authored lines each; preserve behavior-specific local commits and record slice boundaries. Publication remains separate. Risk: item 3 (runtime and validator/check shared code affects existing deck behavior); independent verification required. New PDF-only command additions do not alone change existing contracts.
