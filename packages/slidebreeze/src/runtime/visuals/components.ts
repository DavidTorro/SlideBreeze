/**
 * Accessible building blocks for diagrams and data (spec §17, §18). Every word comes from the
 * caller, normally from text.yaml. Graphics use `currentColor`, so the theme colours them; data
 * also lives in real text or a real table that screen readers can read. Input is checked before
 * anything is built, so a mistake shows as the slide's error, never as a half-drawn visual.
 */
import type { CustomAnimation } from "../custom.ts";
import { type Child, jsx, type VNode } from "../jsx-runtime.ts";
import type { PresetName } from "../presets.ts";
import type { RichText } from "../rich-text.ts";
import {
  type Box,
  checkBox,
  checkNumber,
  checkPositive,
  edgePath,
  place,
  VisualError,
} from "./geometry.ts";

/** A word or sentence of the deck: a YAML value or a string. */
export type Label = RichText | string;

/** What callers may put on a part of a visual to style or reveal it. */
export interface PartProps {
  readonly class?: string;
  readonly step?: number;
  readonly animate?: PresetName | CustomAnimation;
}

/** Hidden on screen, still read by screen readers (and skipped by `check`, spec §14.2). */
const SCREEN_READER_ONLY = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  "clip-path": "inset(50%)",
  "white-space": "nowrap",
} as const;

function checkLabel(label: Label | undefined, where: string): Label {
  if (label === undefined || String(label).trim() === "") {
    throw new VisualError(`${where} needs a \`label\` that names it for screen readers.`);
  }
  return label;
}

/** Copies only the parts props that were given, so absent ones leave no attribute. */
function part(input: PartProps = {}): Record<string, unknown> {
  // YAML objects reject reads of missing keys. Copy present keys before reading optional props.
  const { class: className, step, animate } = { ...input };
  return { class: className, step, animate };
}

export interface DiagramNode extends PartProps {
  /** Unique within the diagram; edges refer to it. */
  readonly id: string;
  readonly box: Box;
  /** What the node shows: its words, from the caller. */
  readonly content: Child;
}

export interface DiagramEdge {
  readonly from: string;
  readonly to: string;
  readonly class?: string;
  readonly step?: number;
}

export interface DiagramProps extends PartProps {
  /** Size of the diagram in canvas pixels; node boxes are measured from its top-left corner. */
  readonly width: number;
  readonly height: number;
  /** Accessible name of the whole diagram. */
  readonly label: Label;
  /** What the connections mean, for screen readers (the lines themselves are hidden). */
  readonly description?: Label;
  /** Nodes in reading order. */
  readonly nodes: readonly DiagramNode[];
  readonly edges?: readonly DiagramEdge[];
  /** Draw the connectors when the diagram appears (`animate="draw"`). */
  readonly drawEdges?: boolean;
  /** Delay in ms between connectors when they are drawn. */
  readonly edgeStagger?: number;
}

/**
 * Nodes as positioned HTML boxes, in an ordered list, over connectors in one SVG hidden from screen
 * readers. Each edge joins the right edge of `from` to the left edge of `to` (see `edgePath`).
 */
export function Diagram(input: DiagramProps): VNode {
  const props = { ...input };
  const {
    width,
    height,
    label,
    description,
    nodes: rawNodes,
    edges: rawEdges = [],
    drawEdges,
    edgeStagger,
  } = props;
  const nodes = rawNodes.map((node, index) => {
    // Required words must go through the YAML proxy; optional keys are copied below.
    const content = node.content;
    if (content === undefined) {
      throw new VisualError(`Diagram: nodes[${index}].content is required.`);
    }
    return { ...node, id: String(node.id), content };
  });
  const edges = rawEdges.map((edge) => ({ ...edge, from: String(edge.from), to: String(edge.to) }));
  checkLabel(label, "Diagram");
  checkPositive(width, "width");
  checkPositive(height, "height");
  const boxes = new Map<string, Box>();
  nodes.forEach((node, index) => {
    if (boxes.has(node.id)) throw new VisualError(`Diagram: duplicate node id \`${node.id}\`.`);
    boxes.set(node.id, checkBox(node.box, `nodes[${index}].box`));
  });
  const paths = edges.map((edge, index) => {
    const from = boxes.get(edge.from);
    const to = boxes.get(edge.to);
    if (from === undefined) {
      throw new VisualError(
        `Diagram: edge ${index + 1} comes from \`${edge.from}\`, which is not a node.`,
      );
    }
    if (to === undefined) {
      throw new VisualError(
        `Diagram: edge ${index + 1} goes to \`${edge.to}\`, which is not a node.`,
      );
    }
    return jsx("path", {
      "data-edge": `${edge.from} ${edge.to}`,
      d: edgePath(from, to),
      class: edge.class,
      step: edge.step,
    });
  });
  return jsx("figure", {
    ...part(props),
    "data-visual": "diagram",
    "aria-label": label,
    style: { position: "relative", margin: "0", width: `${width}px`, height: `${height}px` },
    children: [
      description !== undefined &&
        jsx("figcaption", { style: SCREEN_READER_ONLY, children: description }),
      paths.length > 0 &&
        jsx("svg", {
          "data-edges": "",
          viewBox: `0 0 ${width} ${height}`,
          width,
          height,
          "aria-hidden": "true",
          fill: "none",
          stroke: "currentColor",
          style: { position: "absolute", left: "0", top: "0", overflow: "visible" },
          animate: drawEdges ? "draw" : undefined,
          stagger: drawEdges ? edgeStagger : undefined,
          children: paths,
        }),
      jsx("ol", {
        style: { margin: "0", padding: "0", "list-style": "none" },
        children: nodes.map((node) =>
          jsx("li", {
            ...part(node),
            "data-node": node.id,
            style: { position: "absolute", ...place(node.box) },
            children: node.content,
          }),
        ),
      }),
    ],
  });
}

export interface BarDatum {
  readonly label: Label;
  /** 0 or more: bars grow from a zero baseline, so negative values are not supported. */
  readonly value: number;
  readonly class?: string;
}

export interface BarChartProps extends PartProps {
  readonly width: number;
  readonly height: number;
  /** Accessible name of the chart, also the caption of its data table. */
  readonly label: Label;
  /** Column headers of the data table: what the labels are, what the values are. */
  readonly headers: readonly [Label, Label];
  readonly data: readonly BarDatum[];
  /** The value of a full-length bar; the largest value by default. */
  readonly max?: number;
  /** `vertical` (default) grows up from the bottom, `horizontal` right from the label column. */
  readonly orientation?: "vertical" | "horizontal";
  /** Px for category labels: under the bars (default 2 × fontSize), or to their left (default 30 % of width). */
  readonly labelSize?: number;
  /** Px for value labels: above the bars (default 1.5 × fontSize), or after them (default 4 × fontSize). */
  readonly valueSize?: number;
  /** Share of each slot left empty between bars, from 0 up to (not including) 1; 0.3 by default. */
  readonly gap?: number;
  /** Font size of labels and values in px (24 by default). */
  readonly fontSize?: number;
  /** How a value is written, in the chart and its table (`String` by default). */
  readonly format?: (value: number) => string;
  /** Bars grow from their base when they appear (`grow` / `grow-x`). */
  readonly grow?: boolean;
  /** Delay in ms between growing bars. */
  readonly stagger?: number;
}

/**
 * A bar chart in SVG, hidden from screen readers, plus its data as a visually hidden table.
 * Bars are filled with `currentColor`; give a bar its own colour with `class` (e.g. `text-accent`).
 */
export function BarChart(input: BarChartProps): VNode {
  const props = { ...input };
  const {
    width,
    height,
    label,
    headers,
    data: rawData,
    orientation = "vertical",
    gap = 0.3,
  } = props;
  const data = rawData.map((datum, index) => {
    // Reading the required label preserves MissingTextError for incomplete YAML.
    const label = datum.label;
    checkLabel(label, `BarChart data[${index}].label`);
    return { ...datum, label };
  });
  const { fontSize = 24, format = String, grow = false, stagger } = props;
  checkLabel(label, "BarChart");
  if (headers.length !== 2 || headers.some((h) => String(h).trim() === "")) {
    throw new VisualError("BarChart needs two `headers` for its data table: labels and values.");
  }
  checkPositive(width, "width");
  checkPositive(height, "height");
  checkPositive(fontSize, "fontSize");
  if (!(typeof gap === "number" && gap >= 0 && gap < 1)) {
    throw new VisualError(
      `\`gap\` must be a number from 0 up to (not including) 1, got ${String(gap)}.`,
    );
  }
  if (data.length === 0) throw new VisualError("BarChart needs at least one bar.");
  for (const [index, datum] of data.entries()) checkNumber(datum.value, `data[${index}].value`, 0);
  const largest = Math.max(...data.map((d) => d.value));
  const max = props.max === undefined ? largest : checkPositive(props.max, "max");
  if (max < largest) {
    throw new VisualError(`BarChart: \`max\` (${max}) is below the largest value (${largest}).`);
  }
  const direction = String(orientation);
  if (direction !== "vertical" && direction !== "horizontal") {
    throw new VisualError(
      `BarChart: orientation must be vertical or horizontal, got ${direction}.`,
    );
  }
  const vertical = direction === "vertical";
  const labelSize = checkNumber(
    props.labelSize ?? (vertical ? 2 * fontSize : 0.3 * width),
    "labelSize",
    0,
  );
  const valueSize = checkNumber(
    props.valueSize ?? (vertical ? 1.5 * fontSize : 4 * fontSize),
    "valueSize",
    0,
  );
  const length = (vertical ? height : width) - labelSize - valueSize;
  if (length <= 0) {
    throw new VisualError("BarChart: `labelSize` and `valueSize` leave no room for the bars.");
  }
  const slot = (vertical ? width : height) / data.length;
  const thickness = slot * (1 - gap);
  const bars: VNode[] = [];
  const texts: VNode[] = [];
  data.forEach((datum, index) => {
    // A max of 0 only happens with all-zero data: every bar is empty, never NaN.
    const size = max === 0 ? 0 : (datum.value / max) * length;
    const across = index * slot + (slot - thickness) / 2;
    const middle = across + thickness / 2;
    const baseline = vertical ? height - labelSize : labelSize;
    const box = vertical
      ? { x: across, y: baseline - size, width: thickness, height: size }
      : { x: baseline, y: across, width: size, height: thickness };
    bars.push(
      jsx("rect", {
        ...box,
        "data-bar": index,
        class: datum.class,
        style: { "transform-box": "fill-box" },
        animate: grow ? (vertical ? "grow" : "grow-x") : undefined,
      }),
    );
    const gapToText = fontSize / 2;
    texts.push(
      vertical
        ? jsx("text", {
            "data-label": "",
            x: middle,
            y: baseline + fontSize * 1.25,
            "text-anchor": "middle",
            children: datum.label,
          })
        : jsx("text", {
            "data-label": "",
            x: baseline - gapToText,
            y: middle,
            "text-anchor": "end",
            "dominant-baseline": "middle",
            children: datum.label,
          }),
      vertical
        ? jsx("text", {
            "data-value": "",
            x: middle,
            y: box.y - gapToText,
            "text-anchor": "middle",
            children: format(datum.value),
          })
        : jsx("text", {
            "data-value": "",
            x: baseline + size + gapToText,
            y: middle,
            "dominant-baseline": "middle",
            children: format(datum.value),
          }),
    );
  });
  return jsx("figure", {
    ...part(props),
    "data-visual": "bar-chart",
    "aria-label": label,
    style: { position: "relative", margin: "0", width: `${width}px`, height: `${height}px` },
    children: [
      jsx("svg", {
        viewBox: `0 0 ${width} ${height}`,
        width,
        height,
        "aria-hidden": "true",
        fill: "currentColor",
        "font-size": fontSize,
        style: { display: "block", overflow: "visible" },
        children: [
          jsx("g", { "data-bars": "", stagger, children: bars }),
          jsx("g", { children: texts }),
        ],
      }),
      jsx("table", {
        style: SCREEN_READER_ONLY,
        children: [
          jsx("caption", { children: label }),
          jsx("thead", {
            children: jsx("tr", {
              children: headers.map((h) => jsx("th", { scope: "col", children: h })),
            }),
          }),
          jsx("tbody", {
            children: data.map((datum) =>
              jsx("tr", {
                children: [
                  jsx("th", { scope: "row", children: datum.label }),
                  jsx("td", { children: format(datum.value) }),
                ],
              }),
            ),
          }),
        ],
      }),
    ],
  });
}

export interface MatrixProps extends PartProps {
  /** Accessible name of the matrix: the caption of its table, hidden on screen. */
  readonly label: Label;
  /** Rows of finite numbers, all of the same length. */
  readonly values: readonly (readonly number[])[];
  readonly rowHeaders?: readonly Label[];
  readonly columnHeaders?: readonly Label[];
  /** How a value is written (`String` by default). */
  readonly format?: (value: number, row: number, column: number) => Child;
  /** Class, step or animation of one cell, e.g. to reveal a row on a step. */
  readonly cell?: (row: number, column: number) => PartProps | undefined;
}

/**
 * A matrix as a real `<table>`: screen readers can move cell by cell, and every cell has
 * `data-row` and `data-column` for styling. Layout and brackets are left to the caller's classes.
 */
export function Matrix(input: MatrixProps): VNode {
  const props = { ...input };
  const { label, values, rowHeaders, columnHeaders, format = String, cell } = props;
  checkLabel(label, "Matrix");
  const columns = values[0]?.length ?? 0;
  if (columns === 0) throw new VisualError("Matrix needs at least one row with one value.");
  values.forEach((row, r) => {
    if (row.length !== columns) {
      throw new VisualError(
        `Matrix: row ${r + 1} has ${row.length} values and row 1 has ${columns}; every row needs the same number.`,
      );
    }
    for (const [c, value] of row.entries()) checkNumber(value, `values[${r}][${c}]`);
  });
  for (const [name, headers, count, unit] of [
    ["rowHeaders", rowHeaders, values.length, "rows"],
    ["columnHeaders", columnHeaders, columns, "columns"],
  ] as const) {
    if (headers !== undefined && headers.length !== count) {
      throw new VisualError(
        `Matrix: \`${name}\` has ${headers.length} labels for ${count} ${unit}.`,
      );
    }
  }
  return jsx("table", {
    ...part(props),
    "data-visual": "matrix",
    children: [
      jsx("caption", { style: SCREEN_READER_ONLY, children: label }),
      columnHeaders !== undefined &&
        jsx("thead", {
          children: jsx("tr", {
            children: [
              rowHeaders !== undefined && jsx("td", {}),
              columnHeaders.map((h) => jsx("th", { scope: "col", children: h })),
            ],
          }),
        }),
      jsx("tbody", {
        children: values.map((row, r) =>
          jsx("tr", {
            children: [
              rowHeaders !== undefined && jsx("th", { scope: "row", children: rowHeaders[r] }),
              row.map((value, c) =>
                jsx("td", {
                  ...part(cell?.(r, c)),
                  "data-row": r,
                  "data-column": c,
                  children: format(value, r, c),
                }),
              ),
            ],
          }),
        ),
      }),
    ],
  });
}
