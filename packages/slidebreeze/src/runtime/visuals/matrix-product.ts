/** Optional, stateless matrix multiplication and explanatory trace (spec §8.4). */
import { jsx, type VNode } from "../jsx-runtime.ts";
import { type Label, Matrix } from "./components.ts";
import { VisualError } from "./geometry.ts";

type Grid = readonly (readonly number[])[];
export interface MatrixProductModel {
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
export interface MatrixProductLabels {
  readonly left: Label;
  readonly right: Label;
  readonly result: Label;
  readonly selected: Label;
  readonly contributions: Label;
  readonly pending: Label;
  readonly shape: Label;
}
export interface MatrixProductProps {
  /** A snapshot returned by matrixProduct. */
  readonly model: MatrixProductModel;
  readonly labels: MatrixProductLabels;
  /** Zero-based inner index; null removes term focus. Does not change the trace prefix. */
  readonly activeTerm?: number | null;
  /** Number of contributions shown, from 0 to model.inner (default: all). */
  readonly visibleTerms?: number;
  /** Replaces only the selected result cell; independent of visibleTerms. */
  readonly pending?: Label;
  /** Shared by the left and result rows, e.g. cafés. */
  readonly rowHeaders?: readonly Label[];
  /** Shared by left columns and right rows, e.g. products. */
  readonly innerHeaders?: readonly Label[];
  /** Shared by the right and result columns, e.g. ingredients. */
  readonly columnHeaders?: readonly Label[];
  readonly class?: string;
}
function grid(input: Grid, name: string): Grid {
  if (!Array.isArray(input) || !input.length || !Array.isArray(input[0]) || !input[0].length)
    throw new VisualError(`${name} must be a non-empty matrix`);
  const width = input[0].length;
  return Object.freeze(
    Array.from(input, (row, r) => {
      if (!Array.isArray(row) || row.length !== width)
        throw new VisualError(`${name} row ${r} has an inconsistent width`);
      return Object.freeze(
        Array.from(row, (value, c) => {
          if (typeof value !== "number" || !Number.isFinite(value))
            throw new VisualError(`${name}[${r}][${c}] must be finite`);
          return value;
        }),
      );
    }),
  );
}
function at(matrix: Grid, row: number, column: number): number {
  const value = matrix[row]?.[column];
  if (value === undefined) throw new VisualError("Matrix coordinate is outside its shape");
  return value;
}
function finite(value: number): number {
  if (!Number.isFinite(value)) throw new VisualError("Matrix arithmetic must stay finite");
  return value;
}

/** Detached, deeply frozen snapshots; coordinates are zero-based. No rounding or symbolic math. */
export function matrixProduct(
  leftInput: Grid,
  rightInput: Grid,
  row = 0,
  column = 0,
): MatrixProductModel {
  const left = grid(leftInput, "left"),
    right = grid(rightInput, "right");
  const inner = left[0]?.length ?? 0,
    columns = right[0]?.length ?? 0;
  if (inner !== right.length) throw new VisualError("The left width must equal the right height");
  if (
    !Number.isInteger(row) ||
    row < 0 ||
    row >= left.length ||
    !Number.isInteger(column) ||
    column < 0 ||
    column >= columns
  )
    throw new VisualError("Selected row/column must be integer coordinates inside the output");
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

function label(value: Label | undefined, name: string): Label {
  if (value === undefined || value === null || String(value).trim() === "")
    throw new VisualError(`MatrixProduct: ${name} needs a non-empty label.`);
  return value;
}
function headers(
  input: readonly Label[] | undefined,
  count: number,
  name: string,
): readonly Label[] {
  if (input === undefined) return Array.from({ length: count }, (_, i) => String(i + 1));
  if (!Array.isArray(input) || input.length !== count)
    throw new VisualError(`MatrixProduct: ${name} needs ${count} labels.`);
  return Array.from(input, (value, i) => label(value, `${name}[${i}]`));
}
const hook = (part: string) => `sb-matrix-product__${part}`;

/** Build a fresh view from a matrixProduct snapshot; selection never accumulates between views. */
export function MatrixProduct(input: MatrixProductProps): VNode {
  const {
    model,
    labels,
    activeTerm = null,
    visibleTerms = model.inner,
    pending,
    rowHeaders,
    innerHeaders,
    columnHeaders,
    class: className,
  } = { ...input };
  // Read required keys explicitly: YAML missing-text diagnostics must not be bypassed by spreading.
  const words = {
    left: label(labels.left, "labels.left"),
    right: label(labels.right, "labels.right"),
    result: label(labels.result, "labels.result"),
    selected: label(labels.selected, "labels.selected"),
    contributions: label(labels.contributions, "labels.contributions"),
    pending: label(labels.pending, "labels.pending"),
    shape: label(labels.shape, "labels.shape"),
  };
  if (
    activeTerm !== null &&
    (!Number.isInteger(activeTerm) || activeTerm < 0 || activeTerm >= model.inner)
  )
    throw new VisualError(
      "MatrixProduct: activeTerm must be null or an integer inside the inner dimension.",
    );
  if (!Number.isInteger(visibleTerms) || visibleTerms < 0 || visibleTerms > model.inner)
    throw new VisualError(
      "MatrixProduct: visibleTerms must be an integer from 0 to the inner dimension.",
    );
  if (pending !== undefined) label(pending, "pending");
  const rows = headers(rowHeaders, model.left.length, "rowHeaders");
  const inner = headers(innerHeaders, model.inner, "innerHeaders");
  const columns = headers(columnHeaders, model.right[0]?.length ?? 0, "columnHeaders");
  const shown = model.terms.slice(0, visibleTerms);
  const sum = shown.reduce((total, term) => finite(total + term.product), 0);
  function matrix(
    values: Grid,
    name: Label,
    kind: "left" | "right" | "result",
    rowNames: readonly Label[],
    columnNames: readonly Label[],
  ): VNode {
    return jsx("figure", {
      class: `${hook("matrix")} ${hook(kind)}`,
      children: [
        jsx("figcaption", {
          children: [
            name,
            " ",
            jsx("span", {
              class: hook("shape"),
              children: [words.shape, ` ${values.length} × ${values[0]?.length}`],
            }),
          ],
        }),
        Matrix({
          label: name,
          values,
          rowHeaders: rowNames,
          columnHeaders: columnNames,
          cell: (r, c) => ({
            class: [
              kind === "left" && r === model.row ? hook("active-row") : "",
              kind === "right" && c === model.column ? hook("active-column") : "",
              kind === "result" && r === model.row && c === model.column
                ? hook("active-result")
                : "",
              activeTerm !== null &&
              ((kind === "left" && r === model.row && c === activeTerm) ||
                (kind === "right" && c === model.column && r === activeTerm))
                ? hook("active-factor")
                : "",
            ]
              .filter(Boolean)
              .join(" "),
          }),
          format: (value, r, c) =>
            pending !== undefined && kind === "result" && r === model.row && c === model.column
              ? pending
              : value,
        }),
      ],
    });
  }
  return jsx("div", {
    class: ["sb-matrix-product", className].filter(Boolean).join(" "),
    children: [
      jsx("div", {
        class: hook("equation"),
        children: [
          matrix(model.left, words.left, "left", rows, inner),
          jsx("span", { class: hook("operator"), "aria-hidden": "true", children: "×" }),
          matrix(model.right, words.right, "right", inner, columns),
          jsx("span", { class: hook("operator"), "aria-hidden": "true", children: "=" }),
          matrix(model.values, words.result, "result", rows, columns),
        ],
      }),
      jsx("p", {
        class: hook("selection"),
        children: [words.selected, ` [${model.row + 1}, ${model.column + 1}]`],
      }),
      jsx("ol", {
        class: hook("terms"),
        "aria-label": String(words.contributions),
        children: shown.map((term) =>
          jsx("li", {
            ...(activeTerm === term.index ? { "data-active-term": "" } : {}),
            children: [
              jsx("span", { children: `(${term.left} × ${term.right})` }),
              jsx("span", { "aria-hidden": "true", children: "=" }),
              jsx("strong", { "data-term-product": "", children: term.product }),
            ],
          }),
        ),
      }),
      jsx("p", {
        class: hook("total"),
        children: [
          jsx("span", {
            children: shown.map((term) => `(${term.left} × ${term.right})`).join(" + "),
          }),
          jsx("span", { "aria-hidden": "true", children: " = " }),
          jsx("output", {
            "data-trace-sum": "",
            "aria-live": "off",
            children: shown.length ? sum : words.pending,
          }),
        ],
      }),
    ],
  });
}
