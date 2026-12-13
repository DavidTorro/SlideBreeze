# Windows CI cleanup

Restore dev reload correctness and obtain a green cross-platform CI run without suppressing tests.
Branch: `fix/windows-ci-reload`; delivery: single focused fix (<400 authored lines forecast); runner: pnpm/Vitest and GitHub Actions.

## Specs

- S1: "tenemos que arreglar lo del CIs y todo y denjando todo limpio". Acceptance: fix the failing dev reload tests, retain the three-platform CI matrix, run repository checks, and leave the work committed with a clean worktree. Existing dev behavior remains per spec §14.3.

## Tasks

- T1 | S1 | parent + bounded worker | done | Fix virtual-module invalidation and canonical watcher paths with focused RED/GREEN tests, bilingual docs and changeset | commits: `093665a`, `f2f050b`.
- T2 | S1 | parent + independent verifier | blocked | Local checks pass; independent proof blocked on verifier isolation capability | commit: `093665a`.
- T3 | S1 | inline parent | in_progress | Prepare Chromium before parallel CI tests, publish focused work, observe all three platforms, and confirm clean Git state | commit: pending.

## Log

- L1: "tenemos que arreglar lo del CIs y todo y denjando todo limpio"
- L2: Baseline HEAD `1381ae2`; latest CI run `48893440126`: Ubuntu/macOS pass, Windows has three stale-transform failures in `dev-errors.test.ts`. Existing local modification removes broad invalidation without installing the promised hotUpdate hook; preserve its intent by replacing unsupported cache manipulation with public Vite APIs. No release-policy changes or history rewrites in scope.
- L3: Local reproduction against the initial working tree: `pnpm exec vitest run packages/slidebreeze/test/dev-errors.test.ts`, exit 1, 4 failed / 5 passed. Log `/tmp/slidebreeze-ci-red.log`. Risk: item 3 (shared virtual-module invalidation), item 4 (watcher/transform overlap). Independent verifier required.
- L5: Focused GREEN: 2 files / 19 tests pass. Public per-environment invalidation replaces broad private cache manipulation; test watcher emits deterministic events, stylesheet lookup uses normalized paths, global CSS covers add/change/unlink, and HTTP checks three consecutive saves. An initially overbroad negative CSS assertion also matched Tailwind reset CSS; narrowed it to the old `.badge` declaration and reran successfully.
- L6: Local checks: lint corrected by formatting this task document and rerun successfully; typecheck exit 0; full Vitest 97 files / 1031 tests exit 0; build exit 0; showcase check (13 screenshots) and template check (3 screenshots), both no problems / exit 0. Independent verifier ran zero tests: first setup required a committed input; corrected attempt at `093665a` still cannot isolate 422 MB dependencies within its 256 MiB package limit, and installs/symlinks are forbidden. Preparation budget exhausted; no reproduced code defect, independent proof remains unavailable. Continue remote CI without claiming complete independent verification.
- L7: PR #9 native CI run `49096096160`: Ubuntu/macOS pass, Windows 5 failures / 1026 passes, all in dev-errors including new HTTP check. Reopen T1; public invalidation alone is insufficient on Windows. Raw failure log `/tmp/slidebreeze-ci-windows-2.log`. Need determine event/path matching before another cache change. No further independent verifier setup attempts are authorized by its exhausted preparation budget.
- L8: Worker reproduced mismatched root aliases locally (junction/symlink root versus Vite native realpath): focused RED 2 failed /21 passed, GREEN 27 passed across three files. Fix canonicalizes incoming events and comparison paths with native realpath; removed files resolve through nearest surviving parent. Public cache invalidation retained. YAML types and stylesheet add/unlink preservation tests included. Native Windows exact-cause confirmation still pending.
- L9: Parent spot-check and complete validation after canonicalization: focused 27 tests pass; full 98 files /1039 tests pass; lint, typecheck, build, showcase check and template check all exit 0. No checks skipped. Native cross-platform confirmation remains T3; independent proof remains blocked under T2.
- L10: Native CI `49097092951` at `f2f050b`: Windows and Ubuntu pass all steps; macOS 1 failed /1038 passed. First showcase PDF browser launch returns `spawn Unknown system error -88` (Darwin EBADMACHO, malformed executable); later PDF tests on the same revision pass. Raw log `/tmp/slidebreeze-ci-macos.log`. Installed Playwright protects installers with a lock, but launch checks executable presence, not the extraction completion marker; launch-during-extraction is plausible, not proven. CI previously depended on lazy runtime acquisition from parallel test workers. Prepare Chromium explicitly before Test; no skips, assertion changes or retries. Risk: item 5 (CI environment); independent verifier remains unavailable under the existing exhausted setup boundary.
- L4: Engram mirror pending: installed Engram rejects runtime contract (`engram.pi-http-runtime/v1` expected). Local document is canonical; do not retry failed memory writes blindly.
