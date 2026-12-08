# Text alternatives for graphics (`graphic-alt`)

`slidebreeze validate` warns when an `<svg>`, a `<canvas>` or an element with `role="img"` clearly
has no text alternative, so screen readers cannot tell what it shows. It is a **warning**: the
command still exits with 0. `<img>` has its own rule, `img-alt` (an error).

## Quick path

1. Run `slidebreeze validate` (or `--json` for agents).
2. For each `graphic-alt` warning, pick one fix:

   | The graphic is…              | Write                                                                                               |
   | ---------------------------- | --------------------------------------------------------------------------------------------------- |
   | Informative SVG              | `<svg role="img" aria-label={text.chartAlt}>` or a `<title>{text.chartAlt}</title>` child           |
   | Informative canvas           | `aria-label={text.chartAlt}`, or fallback content inside: `<canvas><p>{text.chartAlt}</p></canvas>` |
   | An element with `role="img"` | `aria-label={text.chartAlt}` or `aria-labelledby="<id of visible text>"`                            |
   | Explained by its figure      | put it in a `<figure>` with a `<figcaption>{text.caption}</figcaption>`                             |
   | Only decorative              | `aria-hidden="true"` (or `role="presentation"`)                                                     |

3. Put the words in `text.yaml` (`chartAlt: Sales grew 20% in Q3`), never in `slide.tsx`.
4. Run `validate` again: the warning is gone.

## Example

```text
warning slides/03-data/slide.tsx:12:7 [graphic-alt] <svg> has no text alternative: screen readers cannot tell what it shows.
```

```tsx
<svg viewBox="0 0 800 400" role="img" aria-label={text.chartAlt}>
  {/* … */}
</svg>;
```

## What counts as a text alternative

| Source                                                 | Counts when                                                                  |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `aria-label`, `aria-labelledby`, `title`               | it is not empty; a value from `{text.…}` always counts                       |
| `<title>` or `<desc>` child of `<svg>`                 | it holds text or a value                                                     |
| Content inside `<canvas>`                              | it holds text or a value (not with `role="img"`, whose content is not read)  |
| Enclosing `<figure>`                                   | it has a `<figcaption>` with text, or its own `aria-label`/`aria-labelledby` |
| `aria-hidden="true"` or `role="presentation"`/`"none"` | always: the graphic is decorative                                            |
| A hidden ancestor, or one with `role="img"`            | always: the ancestor is what is read                                         |

Empty values (`aria-label=""`, a bare `aria-label`, `<title></title>`) warn at the attribute or
element, because they name nothing.

## Limits

The rule is static and conservative. It is not an accessibility certification.

- It says nothing when it cannot know: spread attributes (`{...props}`) on the graphic or an
  ancestor, or a computed `role` or `aria-hidden`.
- It does not check that a label is meaningful, or that an `aria-labelledby` id exists.
- Components (`<Chart />`) and custom tags (`<my-chart>`) without `role="img"` are not taken for
  graphics. Graphics a component renders are checked in its file when that file is in the slide
  folder; shared files outside slide folders are not reviewed.
- Graphics created from code (`document.createElement("canvas")`) are not seen.
- Only a real screen reader proves what is announced.
