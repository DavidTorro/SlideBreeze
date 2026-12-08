# Plan the deck with `outline.yaml`

An optional `outline.yaml` at the root of a project holds the editorial plan of a deck: who it is
for, what it must achieve, how long it lasts, which sources back it and what each slide is for.
`slidebreeze outline` reviews that plan before or while the slides are made. It reads files only:
it writes nothing, uses no network and generates no text.

## Quick path

1. Read the sources and ask about audience, purpose and duration if they are not given.
2. Write `outline.yaml`: chapters, one intent and one composition per slide, the sources each slide
   uses. Add a slide-count `target` only when the person asked for one or the material justifies it.
3. Run `pnpm slidebreeze outline` and fix every error; read every warning.
4. Make the slides (`pnpm slidebreeze add slide <id>`, using the planned ids).
5. When the deck is built, `pnpm slidebreeze outline --deck` compares the plan with
   `presentation.json`.

The plan never reaches the final HTML, and `presentation.json` and `text.yaml` keep their formats:
slide words still live in each `text.yaml`.

## Example

```yaml
audience: Engineering leads new to SlideBreeze
purpose: Decide whether to try it for the next review
duration: 45 # minutes
target: # optional
  min: 30
  max: 40
  reason: The person asked for a detailed deck; six documents with two demos
sources:
  - id: spec
    title: SlideBreeze specification
    ref: docs/spec/SlideBreeze.md
    required: true
  - id: cli
    title: CLI reference
    ref: docs/en/cli.md
chapters:
  - id: why
    title: Why it matters
    slides:
      - id: intro
        intent: One file that works offline
        composition: cover
      - id: problem
        intent: Thin decks lose the audience
        composition: big-number
        sources: [spec]
```

## Format

| Key                   | Required | Value                                                                        |
| --------------------- | -------- | ---------------------------------------------------------------------------- |
| `audience`            | yes      | Who the deck is for                                                          |
| `purpose`             | yes      | What the audience should know or decide afterwards                           |
| `duration`            | yes      | Length of the talk in minutes (more than 0)                                  |
| `target`              | no       | `min`, `max` (whole numbers, `min` ≤ `max`) and the `reason` for that count  |
| `sources`             | no       | List of `id`, `title`, optional `ref` (path or address) and `required: true` |
| `chapters`            | yes      | List of `id`, `title` and `slides` (at least one)                            |
| `chapters[].slides[]` | yes      | `id` (a future `presentation.json` id), `intent`, `composition`, `sources`   |

Ids use letters, digits, `-` and `_`, and are unique among sources, chapters and slides. An unknown
key is an error with a suggestion for typos. `ref` is a note for people: it is never opened or
downloaded.

Compositions: `cover`, `section`, `statement`, `big-number`, `list`, `split`, `comparison`,
`matrix`, `chart`, `diagram`, `timeline`, `process`, `table`, `code`, `quote`, `image`, `scene`,
`interactive`, `demo`, `summary`, `closing`.

## How many slides

There is no fixed number and no slide-per-minute rule. Size the deck from the sources, the audience
and the time: a dense technical topic may need 30–50 slides, a short update may need eight.
Each slide has one clear purpose; never add slides to reach a count. A `target` records a count the
person asked for or the material justifies, with its `reason`, and `outline` warns when the plan
falls outside it.

## Rules

| Rule                   | Severity | What it finds                                                        |
| ---------------------- | -------- | -------------------------------------------------------------------- |
| `yaml-syntax`          | error    | `outline.yaml` cannot be read                                        |
| `outline`              | error    | Schema: missing or unknown keys, typos, wrong values, repeated ids   |
| `unknown-source`       | error    | A slide cites a source id that `sources` does not declare            |
| `unused-source`        | warning  | A `required: true` source no slide cites                             |
| `slide-count`          | warning  | The planned slides fall outside the `target` the plan chose          |
| `repeated-composition` | warning  | Three or more slides in a row with the same composition (once a run) |
| `slide-not-built`      | error    | With `--deck`: a planned slide id is not in `presentation.json` yet  |
| `slide-not-planned`    | warning  | With `--deck`: a slide of `presentation.json` is not in the outline  |

Without `--deck`, planned slides do not need to exist yet: a draft plan is valid on its own.

## Limits

`outline` reviews the structure of the plan only. It cannot tell whether a fact is true, whether a
source says what a slide claims, or whether a slide looks good: check sources yourself, and use
`validate`, `check` and the screenshots for the slides. A repeated composition can be deliberate;
the warning asks you to decide, not to change it.

## Report

The report has the format of `validate` (see [the CLI reference](cli.md)) and ends with one line
about the plan:

```text
No problems found.
Plan: 5 slides in 2 chapters for 45 minutes, without a slide-count target.
```

With `--json`: `{ ok, errors, warnings, issues, plan }`, where `plan` is
`{ chapters, slides, duration, target? }`, or `null` when the file cannot be read as a plan.
Errors exit with code 1; warnings alone with 0. A project without `outline.yaml` gets an error
that says the file is optional.
