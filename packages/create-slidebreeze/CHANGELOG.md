# create-slidebreeze

## 1.0.0

### Major Changes

- 8a51283: SlideBreeze 1.0: new animation presets (`split-words`, `typewriter`, `ken-burns`, `code-reveal`,
  a springier `pop`) with `animate-delay`/`animate-duration` attributes; optional visuals
  `ProgressBar`, `Timeline`, `Hotspot`, `Compare` and `ZoomPan`; overview captions and
  `build --no-index`; an optional `theme.dark` with an audience dark/light toggle (button and key T,
  `build --no-toggle`); optional top-level `sections` with generated chapter covers,
  `showSectionProgress` and `sectionBreak`; and the commands `add image`, `inspect` and `thumbnail`.
  `slidebreeze pdf` is vector by default again, as spec §15 says (selectable text); `--raster` gives
  screenshots and `--vector` stays as an alias. Existing decks keep working unchanged.

## 0.7.0

### Minor Changes

- 66076f0: Synchronize with slidebreeze 0.6.0 so new projects depend on the version that defaults to raster PDF output.

## 0.6.0

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.1

### Patch Changes

- 74dcbd7: Complete public package metadata and documentation, and preserve the template's .gitignore in the creator tarball without shipping generated caches or output.

## 0.4.0

### Minor Changes

- Compile packages for npm publish; fix `pnpm create slidebreeze` from npm.
  
  **Build pipeline (S1, S2)**
  
  Both `slidebreeze` and `create-slidebreeze` now ship compiled JavaScript in `dist/` instead of TypeScript source. The `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` error that broke `pnpm create slidebreeze` and the `slidebreeze` CLI when installed from npm is fixed.
  
  - `slidebreeze`: `tsdown` compiles `src/ → dist/` (ESM `.mjs` + `.d.mts`). `publishConfig` overrides `bin` and `exports` to `dist/` on publish; the monorepo bin stays on `src/cli/bin.ts` (Node 22 type-stripping) so the dev workflow is unchanged.
  - `create-slidebreeze`: same treatment; the `template/` folder (copy of `templates/default/`) is now bundled inside the package so `pnpm create slidebreeze` works offline without cloning the repo.
  - Vite plugin: `runtimeFile()` now resolves to `dist/runtime/*.mjs` when running from the compiled package, fixing "Could not load …/src/runtime/icons.ts" during `slidebreeze build` in npm-installed projects.
  
  **Dependency update**
  
  - `vite` bumped from 8.4.1 to 8.4.2.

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
