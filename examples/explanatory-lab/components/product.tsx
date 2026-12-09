import type { Child } from "slidebreeze/jsx-runtime";
import { type Label, Matrix } from "slidebreeze/visuals";

type Grid = readonly (readonly number[])[];
export interface ProductModel {
  readonly left: Grid;
  readonly right: Grid;
  readonly values: Grid;
  readonly row: number;
  readonly column: number;
  readonly inner: number;
  readonly terms: readonly {
    readonly index: number;
    readonly left: number;
    readonly right: number;
    readonly product: number;
  }[];
  readonly sum: number;
}
function grid(input: Grid, name: string): Grid {
  if (!Array.isArray(input) || !input.length || !Array.isArray(input[0]) || !input[0].length)
    throw new Error(`${name} must be a non-empty matrix`);
  const width = input[0].length;
  return Object.freeze(
    Array.from(input, (row, r) => {
      if (!Array.isArray(row) || row.length !== width)
        throw new Error(`${name} row ${r} has an inconsistent width`);
      return Object.freeze(
        Array.from(row, (value, c) => {
          if (typeof value !== "number" || !Number.isFinite(value))
            throw new Error(`${name}[${r}][${c}] must be finite`);
          return value;
        }),
      );
    }),
  );
}
function at(matrix: Grid, row: number, column: number): number {
  const value = matrix[row]?.[column];
  if (value === undefined) throw new Error("Matrix coordinate is outside its shape");
  return value;
}
function finite(value: number): number {
  if (!Number.isFinite(value)) throw new Error("Matrix arithmetic must stay finite");
  return value;
}

/** Benchmark-local first: this will be extracted only after the chapter proves the need. */
export function productModel(leftInput: Grid, rightInput: Grid, row = 0, column = 0): ProductModel {
  const left = grid(leftInput, "left"),
    right = grid(rightInput, "right");
  const inner = left[0]?.length ?? 0,
    columns = right[0]?.length ?? 0;
  if (inner !== right.length) throw new Error("The left width must equal the right height");
  if (
    !Number.isInteger(row) ||
    row < 0 ||
    row >= left.length ||
    !Number.isInteger(column) ||
    column < 0 ||
    column >= columns
  )
    throw new Error("Selected row/column must be integer coordinates inside the output");
  const values = Object.freeze(
    left.map((values) =>
      Object.freeze(
        Array.from({ length: columns }, (_, c) =>
          values.reduce((sum, value, k) => finite(sum + finite(value * at(right, k, c))), 0),
        ),
      ),
    ),
  );
  const terms = Object.freeze(
    (left[row] ?? []).map((value, k) =>
      Object.freeze({
        index: k,
        left: value,
        right: at(right, k, column),
        product: finite(value * at(right, k, column)),
      }),
    ),
  );
  return Object.freeze({
    left,
    right,
    values,
    row,
    column,
    inner,
    terms,
    sum: at(values, row, column),
  });
}
export function addValues(leftInput: Grid, rightInput: Grid): Grid {
  const left = grid(leftInput, "base"),
    right = grid(rightInput, "update");
  if (left.length !== right.length || left[0]?.length !== right[0]?.length)
    throw new Error("Added matrices must have the same shape");
  return left.map((row, r) => row.map((value, c) => finite(value + at(right, r, c))));
}
export interface ProductWords {
  left: Label;
  right: Label;
  result: Label;
  selected: Label;
  contributions: Label;
  pending: Label;
  shape: Label;
}
export function matrixView(
  values: Grid,
  name: Label,
  kind: "left" | "right" | "result" | "plain",
  model: ProductModel,
  activeTerm: number | null = null,
  pending?: Label,
): Child {
  return (
    <figure class={`matrix ${kind}`}>
      <figcaption>
        {name}
        <span class="matrix-shape">
          {values.length} × {values[0]?.length}
        </span>
      </figcaption>
      <Matrix
        label={name}
        values={values}
        rowHeaders={values.map((_, i) => String(i + 1))}
        columnHeaders={(values[0] ?? []).map((_, i) => String(i + 1))}
        cell={(r, c) => ({
          class: [
            kind === "left" && r === model.row ? "active-row" : "",
            kind === "right" && c === model.column ? "active-column" : "",
            kind === "result" && r === model.row && c === model.column ? "active-result" : "",
            activeTerm !== null &&
            ((kind === "left" && r === model.row && c === activeTerm) ||
              (kind === "right" && c === model.column && r === activeTerm))
              ? "active-factor"
              : "",
          ]
            .filter(Boolean)
            .join(" "),
        })}
        format={(value, r, c) =>
          pending !== undefined && kind === "result" && r === model.row && c === model.column
            ? pending
            : value
        }
      />
    </figure>
  );
}
export function ProductView({
  model,
  words,
  activeTerm = null,
  pending,
  visibleTerms = model.inner,
}: {
  model: ProductModel;
  words: ProductWords;
  activeTerm?: number | null;
  pending?: Label;
  visibleTerms?: number;
}): Child {
  const shown = model.terms.slice(0, visibleTerms);
  const sum = shown.reduce((total, t) => total + t.product, 0);
  return (
    <div class="product-view">
      <div class="matrix-equation">
        {matrixView(model.left, words.left, "left", model, activeTerm)}
        <span class="operator" aria-hidden="true">
          ×
        </span>
        {matrixView(model.right, words.right, "right", model, activeTerm)}
        <span class="operator" aria-hidden="true">
          =
        </span>
        {matrixView(model.values, words.result, "result", model, null, pending)}
      </div>
      <p class="selection">
        {words.selected} [{model.row + 1}, {model.column + 1}]
      </p>
      <ol class="trace-terms" aria-label={String(words.contributions)}>
        {shown.map((term) => (
          <li {...(activeTerm === term.index ? { "data-active-term": "" } : {})}>
            <span>
              ({term.left} × {term.right})
            </span>
            <span aria-hidden="true">=</span>
            <strong data-term-product="">{term.product}</strong>
          </li>
        ))}
      </ol>
      <p class="trace-total">
        <span>{shown.map((t) => `(${t.left} × ${t.right})`).join(" + ")}</span>
        <span aria-hidden="true"> = </span>
        <output data-trace-sum="" aria-live="off">
          {shown.length ? sum : words.pending}
        </output>
      </p>
    </div>
  );
}
