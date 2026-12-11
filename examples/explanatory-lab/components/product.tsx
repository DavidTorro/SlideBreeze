import type { Child } from "slidebreeze/jsx-runtime";
import {
  type Label,
  Matrix,
  MatrixProduct,
  type MatrixProductLabels,
  type MatrixProductModel,
  matrixProduct,
} from "slidebreeze/visuals";

type Grid = readonly (readonly number[])[];
export type ProductModel = MatrixProductModel;
export const productModel = matrixProduct;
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

export function addValues(leftInput: Grid, rightInput: Grid): Grid {
  const left = grid(leftInput, "base"),
    right = grid(rightInput, "update");
  if (left.length !== right.length || left[0]?.length !== right[0]?.length)
    throw new Error("Added matrices must have the same shape");
  return left.map((row, r) => row.map((value, c) => finite(value + at(right, r, c))));
}
export type ProductWords = MatrixProductLabels;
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
  return (
    <MatrixProduct
      model={model}
      labels={words}
      activeTerm={activeTerm}
      visibleTerms={visibleTerms}
      {...(pending === undefined ? {} : { pending })}
      class="product-view"
    />
  );
}
