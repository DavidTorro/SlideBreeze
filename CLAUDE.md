@AGENTS.md

## Claude-specific

- **Talk to the maintainer in Spanish.** Code, commits and identifiers stay in English.
- **Explain step by step.** The maintainer prefers one topic per turn, plain language, and a
  closing check question. Visual widgets help for design explanations.
- **Memory (Engram):** save every decision, convention or non-obvious finding with `mem_save`,
  using topic keys like `decision/slidebreeze-<topic>`. Search memory before starting work that
  may have been discussed before.
- **Feature docs in memory:** when you create or update `odd/tasks/<feature>.md`, also save a
  short pointer in Engram so the feature can be resumed in another session. If Engram is not
  available, say so.
- **Before closing a session:** call `mem_session_summary`.
