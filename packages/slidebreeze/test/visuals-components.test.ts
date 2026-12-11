import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeck } from "../src/runtime/deck.ts";
import { type Child, jsx } from "../src/runtime/jsx-runtime.ts";
import { render } from "../src/runtime/render.ts";
import { RichText } from "../src/runtime/rich-text.ts";
import { defineSlide, type SlideDefinition } from "../src/runtime/slide.ts";
import {
  BarChart,
  type BarChartProps,
  Diagram,
  type DiagramProps,
  Matrix,
  type MatrixProps,
} from "../src/runtime/visuals/components.ts";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const show = (child: Child): HTMLElement => {
  const container = document.createElement("div");
  container.append(render(child));
  return container;
};
const all = (root: Element, selector: string) => [...root.querySelectorAll(selector)];
const texts = (root: Element, selector: string) => all(root, selector).map((e) => e.textContent);

/** Throws `message` and leaves a container that already shows something untouched. */
function expectRejected(child: Child, message: string): void {
  const container = document.createElement("div");
  container.innerHTML = "<p>before</p>";
  expect(() => container.replaceChildren(render(child))).toThrow(message);
  expect(container.innerHTML).toBe("<p>before</p>");
}

const DIAGRAM: DiagramProps = {
  width: 900,
  height: 300,
  label: new RichText("How a **request** flows"),
  description: "The client calls the API, which reads the store.",
  nodes: [
    { id: "client", box: { x: 0, y: 100, w: 200, h: 100 }, content: "Client" },
    { id: "api", box: { x: 350, y: 100, w: 200, h: 100 }, content: "API", step: 1 },
    { id: "store", box: { x: 700, y: 100, w: 200, h: 100 }, content: "Store", class: "hot" },
  ],
  edges: [
    { from: "client", to: "api" },
    { from: "api", to: "store", step: 2 },
  ],
  drawEdges: true,
  edgeStagger: 90,
};

describe("Diagram", () => {
  it("draws connectors in a hidden SVG and every node as real, positioned text", () => {
    const root = show(jsx(Diagram, { ...DIAGRAM }));
    const figure = root.querySelector("figure") as HTMLElement;
    expect(figure.getAttribute("data-visual")).toBe("diagram");
    expect(figure.getAttribute("aria-label")).toBe("How a request flows");
    expect(figure.style.width).toBe("900px");
    expect(figure.style.position).toBe("relative");
    expect(texts(figure, "figcaption")).toEqual([
      "The client calls the API, which reads the store.",
    ]);
    const svg = figure.querySelector("svg") as SVGElement;
    expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("viewBox")).toBe("0 0 900 300");
    expect(svg.getAttribute("stroke")).toBe("currentColor");
    expect(svg.getAttribute("data-animate")).toBe("draw");
    expect(svg.getAttribute("data-stagger")).toBe("90");
    expect(all(svg, "path").map((p) => [p.getAttribute("d"), p.getAttribute("data-step")])).toEqual(
      [
        ["M200 150 C275 150 275 150 350 150", null],
        ["M550 150 C625 150 625 150 700 150", "2"],
      ],
    );
    const nodes = all(figure, "ol > li") as HTMLElement[];
    expect(nodes.map((n) => [n.dataset.node, n.textContent, n.getAttribute("class")])).toEqual([
      ["client", "Client", null],
      ["api", "API", null],
      ["store", "Store", "hot"],
    ]);
    expect(nodes[1]?.getAttribute("data-step")).toBe("1");
    expect([nodes[1]?.style.left, nodes[1]?.style.top, nodes[1]?.style.width]).toEqual([
      "350px",
      "100px",
      "200px",
    ]);
  });

  it("works without edges or a description", () => {
    const root = show(jsx(Diagram, { ...DIAGRAM, edges: undefined, description: undefined }));
    expect(root.querySelector("svg")).toBeNull();
    expect(root.querySelector("figcaption")).toBeNull();
    expect(all(root, "li")).toHaveLength(3);
  });

  it("rejects a broken graph before rendering anything", () => {
    const [a, b] = DIAGRAM.nodes;
    expectRejected(
      jsx(Diagram, { ...DIAGRAM, nodes: [a, { ...b, id: "client" }] }),
      "Diagram: duplicate node id `client`.",
    );
    expectRejected(
      jsx(Diagram, { ...DIAGRAM, edges: [{ from: "client", to: "db" }] }),
      "Diagram: edge 1 goes to `db`, which is not a node.",
    );
    expectRejected(
      jsx(Diagram, { ...DIAGRAM, edges: [{ from: "x", to: "api" }] }),
      "Diagram: edge 1 comes from `x`, which is not a node.",
    );
    expectRejected(
      jsx(Diagram, { ...DIAGRAM, nodes: [{ ...a, box: { x: 0, y: 0, w: -1, h: 1 } }], edges: [] }),
      "`nodes[0].box.w` must be a finite number of 0 or more, got -1.",
    );
    expectRejected(jsx(Diagram, { ...DIAGRAM, label: " " }), "Diagram needs a `label`");
    expectRejected(
      jsx(Diagram, { ...DIAGRAM, width: 0 }),
      "`width` must be a finite number above 0",
    );
  });
});

const CHART: BarChartProps = {
  width: 400,
  height: 300,
  label: "Visits per day",
  headers: ["Day", "Visits"],
  data: [
    { label: "Mon", value: 0 },
    { label: new RichText("*Tue*"), value: 50 },
    { label: "Wed", value: 100 },
    { label: "Thu", value: 25 },
  ],
  labelSize: 40,
  valueSize: 30,
  gap: 0.5,
  fontSize: 20,
  grow: true,
  stagger: 80,
  format: (value) => `${value} k`,
};

describe("BarChart", () => {
  it("draws proportional vertical bars, with a data table for screen readers", () => {
    const root = show(jsx(BarChart, { ...CHART }));
    const figure = root.querySelector("figure") as HTMLElement;
    expect(figure.getAttribute("data-visual")).toBe("bar-chart");
    expect(figure.getAttribute("aria-label")).toBe("Visits per day");
    const svg = figure.querySelector("svg") as SVGElement;
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("fill")).toBe("currentColor");
    expect(svg.querySelector("[data-bars]")?.getAttribute("data-stagger")).toBe("80");
    // Slots of 100 px, bars of 50 px; the plot runs from y=30 to the baseline at y=260 (230 px).
    const bars = all(svg, "rect").map((r) =>
      ["x", "y", "width", "height", "data-animate"].map((a) => r.getAttribute(a)),
    );
    expect(bars).toEqual([
      ["25", "260", "50", "0", "grow"],
      ["125", "145", "50", "115", "grow"],
      ["225", "30", "50", "230", "grow"],
      ["325", "202.5", "50", "57.5", "grow"],
    ]);
    expect((svg.querySelector("rect") as SVGElement).style.transformBox).toBe("fill-box");
    expect(texts(svg, "[data-label]")).toEqual(["Mon", "Tue", "Wed", "Thu"]);
    expect(texts(svg, "[data-value]")).toEqual(["0 k", "50 k", "100 k", "25 k"]);
    const table = figure.querySelector("table") as HTMLElement;
    expect(table.style.clipPath).toBe("inset(50%)");
    expect(texts(table, "caption")).toEqual(["Visits per day"]);
    expect(all(table, "thead th").map((th) => [th.textContent, th.getAttribute("scope")])).toEqual([
      ["Day", "col"],
      ["Visits", "col"],
    ]);
    expect(texts(table, "tbody th[scope=row]")).toEqual(["Mon", "Tue", "Wed", "Thu"]);
    expect(texts(table, "tbody td")).toEqual(["0 k", "50 k", "100 k", "25 k"]);
  });

  it("lays horizontal bars from a label column, and scales to a given maximum", () => {
    const svg = show(
      jsx(BarChart, {
        ...CHART,
        orientation: "horizontal",
        max: 200,
        labelSize: 100,
        valueSize: 100,
      }),
    ).querySelector("svg") as SVGElement;
    // Rows of 75 px, bars of 37.5 px; the plot runs from x=100 to x=300 (200 px for 200).
    expect(
      all(svg, "rect").map((r) =>
        ["x", "y", "width", "height", "data-animate"].map((a) => r.getAttribute(a)),
      ),
    ).toEqual([
      ["100", "18.75", "0", "37.5", "grow-x"],
      ["100", "93.75", "50", "37.5", "grow-x"],
      ["100", "168.75", "100", "37.5", "grow-x"],
      ["100", "243.75", "25", "37.5", "grow-x"],
    ]);
  });

  it("draws all-zero data as empty bars, never NaN", () => {
    const zeros = CHART.data.map((d) => ({ ...d, value: 0 }));
    const svg = show(jsx(BarChart, { ...CHART, data: zeros })).querySelector("svg") as SVGElement;
    expect(all(svg, "rect").map((r) => r.getAttribute("height"))).toEqual(["0", "0", "0", "0"]);
    expect(svg.outerHTML).not.toContain("NaN");
  });

  it("rejects data it cannot draw truthfully before rendering anything", () => {
    const [first] = CHART.data;
    const bad = (props: Partial<BarChartProps>) => jsx(BarChart, { ...CHART, ...props });
    expectRejected(bad({ data: [] }), "BarChart needs at least one bar.");
    expectRejected(
      bad({ data: [{ label: "x", value: -1 }] }),
      "`data[0].value` must be a finite number of 0 or more, got -1.",
    );
    expectRejected(
      bad({ data: [first, { label: "y", value: Number.NaN }] as never }),
      "`data[1].value` must be a finite number of 0 or more, got NaN.",
    );
    expectRejected(bad({ max: 50 }), "BarChart: `max` (50) is below the largest value (100).");
    expectRejected(
      bad({ gap: 1 }),
      "`gap` must be a number from 0 up to (not including) 1, got 1.",
    );
    expectRejected(bad({ labelSize: 290 }), "BarChart: `labelSize` and `valueSize` leave no room");
    expectRejected(bad({ headers: ["Day", ""] }), "BarChart needs two `headers`");
  });
});

const MATRIX: MatrixProps = {
  label: "Weights W",
  values: [
    [1, 0, -2],
    [0.5, 3, 0],
  ],
  rowHeaders: ["r1", "r2"],
  columnHeaders: ["a", "b", "c"],
  cell: (row, column) =>
    row === 0 ? { class: "hot", step: column + 1, animate: "pop" } : undefined,
};

describe("Matrix", () => {
  it("is a real table with a caption, headers and one cell per value", () => {
    const table = show(jsx(Matrix, { ...MATRIX })).querySelector("table") as HTMLElement;
    expect(table.getAttribute("data-visual")).toBe("matrix");
    const caption = table.querySelector("caption") as HTMLElement;
    expect([caption.textContent, caption.style.clipPath]).toEqual(["Weights W", "inset(50%)"]);
    expect(all(table, "thead th").map((th) => [th.textContent, th.getAttribute("scope")])).toEqual([
      ["a", "col"],
      ["b", "col"],
      ["c", "col"],
    ]);
    expect(texts(table, "tbody th[scope=row]")).toEqual(["r1", "r2"]);
    expect(texts(table, "tbody td")).toEqual(["1", "0", "-2", "0.5", "3", "0"]);
    expect(all(table, "thead td")).toHaveLength(1); // the empty corner above the row headers
    const first = all(table, "tbody td").slice(0, 4);
    expect(first.map((td) => [td.getAttribute("class"), td.getAttribute("data-step")])).toEqual([
      ["hot", "1"],
      ["hot", "2"],
      ["hot", "3"],
      [null, null],
    ]);
    expect(first[0]?.getAttribute("data-animate")).toBe("pop");
    expect([first[3]?.getAttribute("data-row"), first[3]?.getAttribute("data-column")]).toEqual([
      "1",
      "0",
    ]);
  });

  it("formats values with the caller's function and works without headers", () => {
    const table = show(
      jsx(Matrix, { label: "x", values: [[0, 2]], format: (v: number) => v.toFixed(1) }),
    ).querySelector("table") as HTMLElement;
    expect(table.querySelector("thead")).toBeNull();
    expect(table.querySelector("th")).toBeNull();
    expect(texts(table, "td")).toEqual(["0.0", "2.0"]);
  });

  it("rejects inconsistent shapes and values before rendering anything", () => {
    const bad = (props: Partial<MatrixProps>) => jsx(Matrix, { ...MATRIX, ...props });
    expectRejected(bad({ values: [] }), "Matrix needs at least one row with one value.");
    expectRejected(bad({ values: [[]] }), "Matrix needs at least one row with one value.");
    expectRejected(
      bad({
        values: [
          [1, 2, 3],
          [4, 5],
        ],
      }),
      "Matrix: row 2 has 2 values and row 1 has 3; every row needs the same number.",
    );
    expectRejected(
      bad({
        values: [
          [1, 2, 3],
          [4, Infinity, 6],
        ],
      }),
      "`values[1][1]` must be a finite number, got Infinity.",
    );
    expectRejected(bad({ rowHeaders: ["r1"] }), "Matrix: `rowHeaders` has 1 labels for 2 rows.");
    expectRejected(
      bad({ columnHeaders: ["a"] }),
      "Matrix: `columnHeaders` has 1 labels for 3 columns.",
    );
    expectRejected(bad({ label: "" }), "Matrix needs a `label`");
  });
});

describe("visual components in a slide", () => {
  const deckWith = (data: unknown, slide: SlideDefinition) => {
    const canvas = document.createElement("div");
    document.body.append(canvas);
    createDeck(
      canvas,
      [
        {
          id: "s",
          dir: "slides/s",
          module: { default: slide },
          text: { file: "slides/s/text.yaml", data },
        },
      ],
      { lang: "en" },
    );
    return canvas.querySelector('[data-slide="s"]') as HTMLElement;
  };

  it("accepts YAML-backed rows and graph identifiers without optional style fields", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const data = {
      chart: {
        width: 500,
        height: 300,
        label: "Counts",
        headers: ["Name", "Count"],
        data: [{ label: "One", value: 1 }],
      },
      graph: {
        width: 500,
        height: 300,
        label: "Route",
        nodes: [
          { id: "a", box: { x: 0, y: 0, w: 100, h: 60 }, content: "First" },
          { id: "b", box: { x: 300, y: 0, w: 100, h: 60 }, content: "Second" },
        ],
        edges: [{ from: "a", to: "b" }],
      },
    };
    const before = JSON.stringify(data);
    const slide = defineSlide(({ text }) =>
      jsx("section", {
        children: [jsx(BarChart, { ...text.chart }), jsx(Diagram, { ...text.graph })],
      }),
    );
    const container = deckWith(data, slide);
    expect(container.querySelector("[data-slidebreeze-error]")).toBeNull();
    expect(container.querySelectorAll("[data-bar]")).toHaveLength(1);
    expect(container.querySelectorAll("[data-node]")).toHaveLength(2);
    expect(container.querySelector("[data-edge]")?.getAttribute("data-edge")).toBe("a b");
    expect(JSON.stringify(data)).toBe(before);
  });

  it("rejects missing required YAML words before any visual is rendered", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const chart = {
      width: 500,
      height: 300,
      label: "Counts",
      headers: ["Name", "Value"],
      data: [{ label: "One", value: 1 }, { value: 2 }],
    };
    const bars = deckWith(
      { chart },
      defineSlide(({ text }) => jsx("section", { children: jsx(BarChart, { ...text.chart }) })),
    );
    expect(bars.querySelector("[data-bar]")).toBeNull();
    expect(bars.querySelector("[data-slidebreeze-error]")?.textContent).toBe(
      "Missing text `chart.data.1.label` in slides/s/text.yaml. Add it to the YAML or remove it from slide.tsx.",
    );
    const graph = {
      width: 500,
      height: 300,
      label: "Route",
      nodes: [{ id: "a", box: { x: 0, y: 0, w: 100, h: 60 } }],
    };
    const nodes = deckWith(
      { graph },
      defineSlide(({ text }) => jsx("section", { children: jsx(Diagram, { ...text.graph }) })),
    );
    expect(nodes.querySelector("[data-node]")).toBeNull();
    expect(nodes.querySelector("[data-slidebreeze-error]")?.textContent).toBe(
      "Missing text `graph.nodes.0.content` in slides/s/text.yaml. Add it to the YAML or remove it from slide.tsx.",
    );
  });

  it("rejects unknown chart orientations instead of silently drawing horizontal bars", () => {
    expect(() =>
      BarChart({
        width: 500,
        height: 300,
        label: "Counts",
        headers: ["Name", "Value"],
        data: [{ label: "One", value: 1 }],
        orientation: "verticle" as never,
      }),
    ).toThrow(/orientation/);
  });

  it("keeps a valid YAML orientation vertical while rejecting unknown values", () => {
    const chart = {
      width: 500,
      height: 300,
      label: "Counts",
      headers: ["Name", "Value"],
      data: [
        { label: "One", value: 1 },
        { label: "Two", value: 2 },
      ],
      orientation: "vertical",
    };
    const container = deckWith(
      { chart },
      defineSlide(({ text }) => jsx("section", { children: jsx(BarChart, { ...text.chart }) })),
    );
    expect(container.querySelector("[data-slidebreeze-error]")).toBeNull();
    expect(container.querySelector('[data-bar="1"]')?.getAttribute("height")).toBe("216");
  });

  it("take every word from text.yaml through defineSlide", () => {
    const slide = defineSlide(({ text }) =>
      jsx("section", {
        children: jsx(Matrix, { label: text.label, values: [[1]], rowHeaders: [text.row] }),
      }),
    );
    const container = deckWith({ label: "Tiny **matrix**", row: "only" }, slide);
    expect(container.querySelector("caption")?.innerHTML).toBe("Tiny <strong>matrix</strong>");
    expect(texts(container, "th")).toEqual(["only"]);
  });

  it("show a rejected visual as the slide's error, with no half-drawn visual", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const slide = defineSlide(() =>
      jsx("section", { children: jsx(Matrix, { label: "m", values: [[1], [1, 2]] }) }),
    );
    const container = deckWith({}, slide);
    expect(container.querySelector("table")).toBeNull();
    expect(container.querySelector("[data-slidebreeze-error]")?.textContent).toBe(
      "Matrix: row 2 has 2 values and row 1 has 1; every row needs the same number.",
    );
  });
});
