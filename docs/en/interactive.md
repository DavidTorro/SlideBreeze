# Make an explanation respond to a parameter

`Interactive` from `slidebreeze/visuals` builds a labelled native fieldset: range controls,
formatted values, an explanation computed from them and an optional Reset button. It returns a
normal DOM element accepted by SlideBreeze JSX—not React, a virtual-DOM app or a second navigator.

## Quick path

```tsx
import { Interactive } from "slidebreeze/visuals";

<Interactive
  id="work-experiment"
  label={text.experiment}
  resetLabel={text.reset}
  parameters={[{ name: "items", label: text.items, min: 1, max: 24, value: 8 }]}
  compute={({ items }) => ({ linear: items, pairwise: items * items })}
  view={(counts) => (
    <table>
      <caption>{text.counts}</caption>
      <tbody>
        <tr>
          <th scope="row">{text.linear}</th>
          <td>{counts.linear}</td>
        </tr>
        <tr>
          <th scope="row">{text.pairwise}</th>
          <td>{counts.pairwise}</td>
        </tr>
      </tbody>
    </table>
  )}
/>;
```

These are illustrative operation counts, not measured speed. Words, units and explanations come
from YAML; algorithm/geometry belongs in code. IDs must be unique within the document. Literal
parameter names preserve typed numeric values in `compute`/`view`.

## Contract

| Part      | Rule                                                                                                                                                            |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parameter | `name`, visible `label`, finite `min < max`, initial `value`; optional positive `step` (default1), `format(number)` returning non-empty text.                   |
| Values    | Within bounds and on the step grid; passed as a frozen record.                                                                                                  |
| `compute` | Pure calculation; no network, storage or mutation.                                                                                                              |
| `view`    | Pure: fresh JSX or detached DOM; never reuse connected nodes from the live explanation.                                                                         |
| Commit    | Validate, format, compute and render before replacing the explanation/state.                                                                                    |
| Failure   | Programmatic update throws; last valid inputs, values, output and revision are unchanged. A native failed input is restored and its error announced in context. |
| No-op     | Same values do not recompute or increment a revision.                                                                                                           |
| Reparent  | Moving the original DOM retains its state/listeners.                                                                                                            |

Style the fieldset and `[data-interactive-controls]`, `[data-interactive-control]`,
`[data-interactive-view]` through classes/CSS. Inputs retain native appearance, keyboard handling
and focus; their hit area has a64px logical minimum height. Do not remove focus outlines.
`format` also supplies `aria-valuetext`. Passive outputs have live announcements off, avoiding a
whole-diagram announcement on every slider tick. Native button Space/Enter is not turned into
slide navigation; arrow keys remain with their normal owner.

## Updates and snapshots

- `root.value` and `interactiveState(root)` return current values.
- `updateInteractive(root, { items: 12 })` applies a checked atomic update.
- `resetInteractive(root)` restores the original values.
- `disposeInteractive(root)` removes the component's listeners; the DOM remains a snapshot.

The component has no timer/observer/global registry to leak on disconnection. A clone has the
current attributes and rendered explanation but no listeners or controller. The framework's
inert overview/print copies cannot recompute or reset state. `interactiveState(copy)` can read
that snapshot, while update/reset reject it. For custom copies, use the framework copy markers
and `inert`, not a live original moved into the copy.

CLI PDF opens a fresh deck and exports its deterministic authored defaults. Browser printing
copies the current in-page values. Neither silently reproduces a previous browser session;
there is no storage or hidden network request. Step animation/export remains owned by the core.

A parameter's `step` is the native range interval; it does not add a presentation reveal step.

Keep `step`/core `animate` on a stable outer component, not a changing navigation topology inside
`view`. Reentrant updates are rejected, including a callback attempting another update before it
throws: they cannot commit a nested state into a failed outer transaction.

## Verify

Use real keyboard/range input, not only programmatic calls. Check the computed diagram, numeric
values, visible labels/focus and that a focused control does not advance the deck. Check reset,
error rollback, two independent instances, reduced motion, overview and current/default PDF
snapshots. Static validation alone cannot establish that the mathematics or explanation is right.
