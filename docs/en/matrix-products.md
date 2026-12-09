# Matrix products and contribution traces

`matrixProduct` and `MatrixProduct` are optional visuals from `slidebreeze/visuals`.
They extract the linked matrix/trace pattern proven in the explanatory benchmark;
they are not a LoRA API, layout engine, animation clock or numerical library.
Imports and VNode construction work in Node without a DOM. Rendering uses the normal player.

## Model

```ts
const model = matrixProduct(left, right); // row = 0, column = 0
const selected = matrixProduct(left, right, 1, 1);
```

Pass nonempty rectangular arrays of finite numbers. The left width must equal the right
height. Selected output coordinates are **zero-based integers** inside the result.
Invalid shape, values, dimensions, coordinates or non-finite arithmetic throw `VisualError`
before returning a model; caller arrays are never mutated or frozen.

The returned model and every nested array/term are frozen, detached snapshots:

- `left`, `right`: copied inputs; `values`: the complete product.
- `row`, `column`: selection; `inner`: the shared dimension.
- `terms`: ordered `{ index, left, right, product }` contributions for the selected cell.
- `sum`: the selected final value, equal to `values[row][column]`.

Every inner term participates, including zero and negative contributions and cancellation.
Arithmetic uses ordinary JavaScript numbers, in inner-index order, without rounding or
symbolic simplification. Each multiplication and running sum must stay finite (including
unselected cells). It does not promise arbitrary precision.

## Caller-owned meaning

```tsx
import { matrixProduct, MatrixProduct } from "slidebreeze/visuals";

// Café orders × ingredients per product → ingredients per café.
const model = matrixProduct(
  [
    [2, 1],
    [1, 3],
  ],
  [
    [3, 1],
    [1, 2],
  ],
);
// model.values: [[7, 4], [6, 7]]
<MatrixProduct
  model={model}
  labels={text.product.labels}
  rowHeaders={text.product.cafes}
  innerHeaders={text.product.products}
  columnHeaders={text.product.ingredients}
  activeTerm={0}
  visibleTerms={1}
  pending={text.product.labels.pending}
  class="cafe-product"
/>;
```

For example, the caller's `text.yaml` can contain:

```yaml
product:
  labels:
    left: Orders
    right: Recipe quantities
    result: Ingredient totals
    selected: Selected café and ingredient
    contributions: Contributions by product
    pending: Not yet calculated
    shape: Shape
  cafes: [Café A, Café B]
  products: [Coffee, Cake]
  ingredients: [Beans, Milk]
```

All seven `labels` fields are required nonempty `Label` values (`string` or YAML `RichText`).
There are no built-in English deck words. Plain strings remain literal escaped text;
`RichText` retains the existing safe bold/italic semantics.

Optional axis headers must be nonempty labels with the exact axis length:

| Prop            | Meaning                      | Used by                          |
| --------------- | ---------------------------- | -------------------------------- |
| `rowHeaders`    | Output rows (cafés)          | Left rows and result rows        |
| `innerHeaders`  | Shared dimension (products)  | Left columns and right rows      |
| `columnHeaders` | Output columns (ingredients) | Right columns and result columns |

Omitted axes use one-based numeric headers. The three existing `Matrix` tables retain
captions, scoped row/column headers and zero-based `data-row` / `data-column` cells.
Visible figure captions include `labels.shape` and dimensions. The selected coordinate
readout is one-based; semantic headers supply its domain meaning. Arithmetic and ordered
contributions provide a text alternative to colour. No controls or focusable static content
are added, and the passive sum uses `aria-live="off"`.

## Authored states, not a controller

- `activeTerm`: zero-based inner index or `null` (default). Highlights just that factor pair
  and its trace item if visible. A new view replaces focus, never accumulates it.
- `visibleTerms`: integer from `0` to `model.inner` (default: all). Shows that prefix of the
  trace and its running sum. With zero terms the output reads `labels.pending`, **not** a
  misleading calculated zero. A completed cancellation still reads numerical `0`.
- `pending`: optional nonempty `Label` replacing **only the selected result cell**. It is
  independent of the trace count; omit it to show the final selected value. Other result cells
  remain final even during a partial trace. This is not a progressively computed matrix.

Invalid selection, labels and header lengths fail before building the view. Supply a model
from `matrixProduct`; to change row/column, create another snapshot from its `left` and `right`.
The caller coordinates steps, views and completion with existing framework tools. The
component does not mutate an already rendered DOM, schedule frames or introduce navigation.

## Styling and evidence hooks

No stylesheet, auto-layout or theme is injected. Compose at the fixed 1920×1080 canvas size;
leave room for real header/label lengths. All style classes are namespaced:

- Root: `sb-matrix-product`, plus the caller's `class`.
- `sb-matrix-product__equation`, `__matrix`, `__left`, `__right`, `__result`, `__operator`,
  `__shape`, `__selection`, `__terms`, `__total` (each abbreviated suffix uses the full prefix).
- Cell states: `sb-matrix-product__active-row`, `__active-column`, `__active-result`,
  `__active-factor`. Use outlines/weight and the existing arithmetic, not colour alone.

For a starting point in the deck stylesheet:

```css
.cafe-product .sb-matrix-product__equation {
  display: flex;
  align-items: center;
  gap: 24px;
}
.cafe-product .sb-matrix-product__matrix {
  margin: 0;
}
.cafe-product .sb-matrix-product__shape {
  margin-inline-start: 16px;
}
.cafe-product table {
  border-collapse: collapse;
}
.cafe-product th,
.cafe-product td {
  padding: 8px 12px;
}
.cafe-product .sb-matrix-product__active-factor,
.cafe-product .sb-matrix-product__active-result {
  outline: 2px solid currentColor;
}
.cafe-product [data-active-term] {
  font-weight: 700;
}
```

Generic evidence attributes are preserved: `data-term-product` on each contribution value,
`data-active-term` on the single active visible list item, and `data-trace-sum` on the passive
`output`. Scope selectors under your component. These attributes expose authored arithmetic,
not execution of supplied code. Verify your deck's layout and states with `slidebreeze check`;
unit arithmetic evidence alone does not demonstrate explanatory quality or cross-domain reuse.
