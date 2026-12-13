# Windows CI cleanup

Restore dev reload correctness and obtain a green cross-platform CI run without suppressing tests.
Branch: `fix/windows-ci-reload`; delivery: single focused fix (<400 authored lines forecast); runner: pnpm/Vitest and GitHub Actions.

## Specs

- S1: "tenemos que arreglar lo del CIs y todo y denjando todo limpio". Acceptance: fix the failing dev reload tests, retain the three-platform CI matrix, run repository checks, and leave the work committed with a clean worktree. Existing dev behavior remains per spec §14.3.

## Tasks

- T1 | S1 | inline parent | done | Fix virtual-module invalidation with focused RED/GREEN tests, bilingual docs and changeset | commit: pending.
- T2 | S1 | parent + independent verifier | in_progress | Run lint, typecheck, complete tests/build and visual checks; verify the risky shared invalidation path | commit: pending.
- T3 | S1 | inline parent | pending | Commit focused work, publish branch for CI, observe all three platforms, and confirm clean Git state | commit: pending.

## Log

- L1: "tenemos que arreglar lo del CIs y todo y denjando todo limpio"
- L2: Baseline HEAD `1381ae2`; latest CI run `48893440126`: Ubuntu/macOS pass, Windows has three stale-transform failures in `dev-errors.test.ts`. Existing local modification removes broad invalidation without installing the promised hotUpdate hook; preserve its intent by replacing unsupported cache manipulation with public Vite APIs. No release-policy changes or history rewrites in scope.
- L3: Local reproduction against the initial working tree: `pnpm exec vitest run packages/slidebreeze/test/dev-errors.test.ts`, exit 1, 4 failed / 5 passed. Log `/tmp/slidebreeze-ci-red.log`. Risk: item 3 (shared virtual-module invalidation), item 4 (watcher/transform overlap). Independent verifier required.
- L5: Focused GREEN: 2 files / 19 tests pass. Public per-environment invalidation replaces broad private cache manipulation; test watcher emits deterministic events, stylesheet lookup uses normalized paths, global CSS covers add/change/unlink, and HTTP checks three consecutive saves. An initially overbroad negative CSS assertion also matched Tailwind reset CSS; narrowed it to the old `.badge` declaration and reran successfully.
- L4: Engram mirror pending: installed Engram rejects runtime contract (`engram.pi-http-runtime/v1` expected). Local document is canonical; do not retry failed memory writes blindly.
