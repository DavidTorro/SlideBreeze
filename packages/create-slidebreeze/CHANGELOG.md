# create-slidebreeze

## 0.3.0

### Patch Changes

- e80ce28: `pnpm create slidebreeze <name>` creates a presentation project in the folder `<name>`, whose name
  is also the presentation id; the title starts from it ("my-talk" → "My Talk") and `--lang <tag>`
  sets the language. Without a name it asks once in a terminal, and fails asking for the name when
  there is none (an AI agent). A folder that is not empty is never touched, and nothing is installed:
  it prints the next steps. The project brings a theme with its fonts (it works offline from the
  start), an example slide that shows text from YAML, steps, presets, stagger and an icon, the
  `dev`, `build`, `validate`, `check` and `typecheck` scripts, and an `AGENTS.md` (imported by
  `CLAUDE.md`) that teaches an AI agent the whole API and the validate → check loop.

## 0.2.0

### Patch Changes

- e80ce28: `pnpm create slidebreeze <name>` creates a presentation project in the folder `<name>`, whose name
  is also the presentation id; the title starts from it ("my-talk" → "My Talk") and `--lang <tag>`
  sets the language. Without a name it asks once in a terminal, and fails asking for the name when
  there is none (an AI agent). A folder that is not empty is never touched, and nothing is installed:
  it prints the next steps. The project brings a theme with its fonts (it works offline from the
  start), an example slide that shows text from YAML, steps, presets, stagger and an icon, the
  `dev`, `build`, `validate`, `check` and `typecheck` scripts, and an `AGENTS.md` (imported by
  `CLAUDE.md`) that teaches an AI agent the whole API and the validate → check loop.

## 0.1.0

### Patch Changes

- e80ce28: `pnpm create slidebreeze <name>` creates a presentation project in the folder `<name>`, whose name
  is also the presentation id; the title starts from it ("my-talk" → "My Talk") and `--lang <tag>`
  sets the language. Without a name it asks once in a terminal, and fails asking for the name when
  there is none (an AI agent). A folder that is not empty is never touched, and nothing is installed:
  it prints the next steps. The project brings a theme with its fonts (it works offline from the
  start), an example slide that shows text from YAML, steps, presets, stagger and an icon, the
  `dev`, `build`, `validate`, `check` and `typecheck` scripts, and an `AGENTS.md` (imported by
  `CLAUDE.md`) that teaches an AI agent the whole API and the validate → check loop.
