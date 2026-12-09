import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { render } from "../src/runtime/render.ts";
import { RichText } from "../src/runtime/rich-text.ts";
import { VisualError } from "../src/runtime/visuals/geometry.ts";
import {
  MatrixProduct,
  type MatrixProductProps,
  matrixProduct,
} from "../src/runtime/visuals/matrix-product.ts";

const labels = {
  left: "Orders <script>",
  right: "Recipes",
  result: "Ingredients",
  selected: "Chosen",
  contributions: "Contributions",
  pending: "Not yet",
  shape: "Shape",
};
const cafe = () =>
  matrixProduct(
    [
      [2, 1],
      [1, 3],
    ],
    [
      [3, 1],
      [1, 2],
    ],
  );
function show(props: Partial<MatrixProductProps> = {}) {
  const root = document.createElement("div");
  root.append(render(MatrixProduct({ model: cafe(), labels, ...props })));
  return root;
}
const texts = (root: Element, selector: string) =>
  [...root.querySelectorAll(selector)].map((e) => e.textContent);
function required<T>(value: T | null | undefined): T {
  if (value === undefined || value === null) throw new Error("Expected test fixture value");
  return value;
}

describe("matrixProduct", () => {
  it("keeps multi-term arithmetic including cancellation, negatives, zeros and inner widths 1/3", () => {
    const model = matrixProduct(
      [
        [1, 1, 0],
        [-2, 0, 3],
      ],
      [
        [-1, 2],
        [1, 0],
        [0, -1],
      ],
    );
    expect(model.values).toEqual([
      [0, 2],
      [2, -7],
    ]);
    expect(model.terms).toEqual([
      { index: 0, left: 1, right: -1, product: -1 },
      { index: 1, left: 1, right: 1, product: 1 },
      { index: 2, left: 0, right: 0, product: 0 },
    ]);
    expect([model.inner, model.row, model.column, model.sum]).toEqual([3, 0, 0, 0]);
    expect(matrixProduct([[-2], [0]], [[3, -1]], 1, 1).values).toEqual([
      [-6, 2],
      [0, 0],
    ]);
    const selected = matrixProduct(model.left, model.right, 1, 1);
    expect(selected.sum).toBe(-7);
    expect(selected.terms.map((t) => t.product)).toEqual([-4, 0, -3]);
    expect(cafe().values).toEqual([
      [7, 4],
      [6, 7],
    ]);
  });

  it("returns detached deeply frozen input/output/trace snapshots without freezing caller data", () => {
    const left = [[2, 1]],
      right = [[3], [1]];
    const before = structuredClone({ left, right });
    const model = matrixProduct(left, right);
    expect({ left, right }).toEqual(before);
    for (const value of [
      model,
      model.left,
      ...model.left,
      model.right,
      ...model.right,
      model.values,
      ...model.values,
      model.terms,
      ...model.terms,
    ])
      expect(Object.isFrozen(value)).toBe(true);
    required(left[0])[0] = 9;
    required(right[0])[0] = 9;
    expect(model.left).toEqual([[2, 1]]);
    expect(model.right).toEqual([[3], [1]]);
    expect(model.values).toEqual([[7]]);
    expect(() => Object.assign(required(model.terms[0]), { product: 99 })).toThrow(TypeError);
    expect(() => Object.assign(required(model.values[0]), { 0: 99 })).toThrow(TypeError);
    expect(model.sum).toBe(7);
  });

  it.each([
    [[], [[1]], 0, 0, "left must be a non-empty matrix"],
    [[[]], [[1]], 0, 0, "left must be a non-empty matrix"],
    [[[1], [2, 3]], [[1]], 0, 0, "left row 1 has an inconsistent width"],
    [[[1]], [[1], []], 0, 0, "right row 1 has an inconsistent width"],
    [[[NaN]], [[1]], 0, 0, "left[0][0] must be finite"],
    [[[1]], [[Infinity]], 0, 0, "right[0][0] must be finite"],
    [[[1, 2]], [[1]], 0, 0, "The left width must equal the right height"],
    [[[1]], [[1]], -1, 0, "Selected row/column must be integer coordinates inside the output"],
    [[[1]], [[1]], 0, 1, "Selected row/column must be integer coordinates inside the output"],
    [[[1]], [[1]], 0.5, 0, "Selected row/column must be integer coordinates inside the output"],
    [[[1]], [[1]], 0, NaN, "Selected row/column must be integer coordinates inside the output"],
    [[[Number.MAX_VALUE]], [[2]], 0, 0, "Matrix arithmetic must stay finite"],
    [
      [[Number.MAX_VALUE, Number.MAX_VALUE]],
      [[1], [1]],
      0,
      0,
      "Matrix arithmetic must stay finite",
    ],
  ] as const)(
    "rejects invalid input %# without mutating it",
    (left, right, row, column, message) => {
      const before = structuredClone({ left, right });
      expect(() => matrixProduct(left, right, row, column)).toThrow(new VisualError(message));
      expect({ left, right }).toEqual(before);
    },
  );
});

describe("MatrixProduct", () => {
  it("renders literal caller labels, semantic axes, shape and selected coordinates with Matrix tables", () => {
    const root = show({
      labels: { ...labels, result: new RichText("**Ingredients**") },
      rowHeaders: ["Café A", "Café B"],
      innerHeaders: ["Coffee", "Cake"],
      columnHeaders: ["Beans", "Milk"],
      class: "deck-product",
    });
    expect(root.querySelector(".sb-matrix-product.deck-product")).not.toBeNull();
    expect(root.querySelectorAll('table[data-visual="matrix"]')).toHaveLength(3);
    expect(texts(root, "caption")).toEqual([labels.left, labels.right, labels.result]);
    const tables = root.querySelectorAll("table");
    expect(texts(required(tables[0]), 'th[scope="row"]')).toEqual(["Café A", "Café B"]);
    expect(texts(required(tables[0]), 'th[scope="col"]')).toEqual(["Coffee", "Cake"]);
    expect(texts(required(tables[1]), 'th[scope="row"]')).toEqual(["Coffee", "Cake"]);
    expect(texts(required(tables[2]), 'th[scope="col"]')).toEqual(["Beans", "Milk"]);
    expect(texts(root, ".sb-matrix-product__selection")).toEqual(["Chosen [1, 1]"]);
    expect(texts(root, ".sb-matrix-product__shape")).toEqual([
      "Shape 2 × 2",
      "Shape 2 × 2",
      "Shape 2 × 2",
    ]);
    expect(root.querySelector("ol")?.getAttribute("aria-label")).toBe(labels.contributions);
    expect(root.querySelector("script")).toBeNull();
    expect(root.querySelector("figcaption strong")?.textContent).toBe("Ingredients");
  });

  it("distinguishes pending, partial and final outputs and replaces active focus without accumulating", () => {
    const model = cafe();
    const first = show({ model, activeTerm: 0, visibleTerms: 1, pending: "…" });
    expect(texts(first, "[data-term-product]")).toEqual(["6"]);
    expect(texts(first, "[data-trace-sum]")).toEqual(["6"]);
    expect(texts(first, ".sb-matrix-product__active-result")).toEqual(["…"]);
    expect(texts(first, "[data-active-term]")).toEqual(["(2 × 3)=6"]);
    const empty = show({ model, visibleTerms: 0, pending: "…" });
    expect(texts(empty, "[data-trace-sum]")).toEqual([labels.pending]);
    const final = show({ model, activeTerm: 1 });
    expect(texts(final, "[data-trace-sum]")).toEqual(["7"]);
    expect(texts(final, ".sb-matrix-product__active-result")).toEqual(["7"]);
    expect(texts(final, "[data-active-term]")).toEqual(["(1 × 1)=1"]);
    expect(texts(final, ".sb-matrix-product__active-factor")).toEqual(["1", "1"]);
    expect(texts(final, ".sb-matrix-product__active-row")).toEqual(["2", "1"]);
    expect(texts(final, ".sb-matrix-product__active-column")).toEqual(["3", "1"]);
    expect(show().querySelectorAll("[data-active-term]")).toHaveLength(0);
    expect(model.values).toEqual([
      [7, 4],
      [6, 7],
    ]);
  });

  it("renders cancellation as zero rather than pending and projects a different selection", () => {
    const model = matrixProduct(
      [
        [1, 1, 0],
        [0, -2, 1],
      ],
      [
        [-1, 1],
        [1, 2],
        [0, -1],
      ],
      1,
      1,
    );
    const selected = show({ model, activeTerm: 2 });
    expect(texts(selected, ".sb-matrix-product__selection")).toEqual(["Chosen [2, 2]"]);
    expect(texts(selected, ".sb-matrix-product__active-result")).toEqual(["-5"]);
    expect(texts(selected, ".sb-matrix-product__active-factor")).toEqual(["1", "-1"]);
    const cancellation = matrixProduct(model.left, model.right);
    expect(texts(show({ model: cancellation }), "[data-trace-sum]")).toEqual(["0"]);
    expect(texts(show({ model: cancellation, visibleTerms: 1 }), "[data-trace-sum]")).toEqual([
      "-1",
    ]);
  });

  it("keeps benchmark numerical headers and final rendering when options are absent", () => {
    const root = show();
    expect(texts(required(root.querySelector("table")), 'th[scope="row"]')).toEqual(["1", "2"]);
    expect(texts(root, "[data-term-product]")).toEqual(["6", "1"]);
    expect(root.querySelector("output")?.getAttribute("aria-live")).toBe("off");
  });

  it.each([
    { activeTerm: -1 },
    { activeTerm: 2 },
    { activeTerm: 0.5 },
    { visibleTerms: -1 },
    { visibleTerms: 3 },
    { visibleTerms: NaN },
    { rowHeaders: ["Only one"] },
    { innerHeaders: ["", "Cake"] },
    { columnHeaders: ["Beans"] },
    { pending: " " },
    { labels: { ...labels, selected: " " } },
    { labels: { ...labels, pending: undefined } },
  ])("rejects invalid selection/headers/labels before replacing output: %j", (options) => {
    const model = cafe(),
      before = structuredClone(model),
      optionsBefore = structuredClone(options);
    const root = document.createElement("div");
    root.textContent = "before";
    expect(() =>
      root.replaceChildren(
        render(MatrixProduct({ model, labels, ...options } as MatrixProductProps)),
      ),
    ).toThrow(VisualError);
    expect(root.innerHTML).toBe("before");
    expect(model).toEqual(before);
    expect(options).toEqual(optionsBefore);
  });

  it("imports and builds the public module API in Node without browser globals", () => {
    // The browser-like Vitest environment rewrites import.meta.url to http; use its Node directory.
    const moduleUrl = pathToFileURL(
      `${import.meta.dirname}/../src/runtime/visuals/matrix-product.ts`,
    ).href;
    const result = spawnSync(
      process.execPath,
      [
        "--experimental-strip-types",
        "--no-warnings",
        "--input-type=module",
        "-e",
        `const api = await import(${JSON.stringify(moduleUrl)});
       const model = api.matrixProduct([[2]], [[3]]);
       const view = api.MatrixProduct({ model, labels: ${JSON.stringify(labels)} });
       console.log(typeof globalThis.document, typeof globalThis.window, model.sum, view.type);`,
      ],
      { encoding: "utf8", timeout: 10_000 },
    );
    expect(result.error).toBeUndefined();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toBe("undefined undefined 6 div\n");
  });
});
