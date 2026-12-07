/**
 * The Radar workflow as an original schematic, shared by the slides that show it. Positions live
 * here; every word arrives from the slide's text.yaml as `nodes`, in the order of NODES.
 */

import type { RichText } from "slidebreeze";

export const GRAPH_WIDTH = 1696;
export const GRAPH_HEIGHT = 640;
const NODE_WIDTH = 236;
const NODE_HEIGHT = 150;
const COLUMNS = [0, 292, 584, 876, 1168, 1460];

export type NodeId = "schedule" | "sourceA" | "sourceB" | "merge" | "changes" | "model" | "email";

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const box = (column: number, y: number): Box => ({
  x: COLUMNS[column] ?? 0,
  y,
  w: NODE_WIDTH,
  h: NODE_HEIGHT,
});

/** The seven steps of the workflow, left to right. */
export const NODES: readonly { id: NodeId; box: Box }[] = [
  { id: "schedule", box: box(0, 245) },
  { id: "sourceA", box: box(1, 60) },
  { id: "sourceB", box: box(1, 430) },
  { id: "merge", box: box(2, 245) },
  { id: "changes", box: box(3, 245) },
  { id: "model", box: box(4, 245) },
  { id: "email", box: box(5, 245) },
];

export const EDGES: readonly [NodeId, NodeId][] = [
  ["schedule", "sourceA"],
  ["schedule", "sourceB"],
  ["sourceA", "merge"],
  ["sourceB", "merge"],
  ["merge", "changes"],
  ["changes", "model"],
  ["model", "email"],
];

const boxOf = (id: NodeId): Box => NODES.find((node) => node.id === id)?.box ?? box(0, 0);

/** A point or offset in the graph frame. */
export interface Point {
  readonly x: number;
  readonly y: number;
}
const ORIGIN: Point = { x: 0, y: 0 };

/** A box of the graph frame, scaled and moved: how the zoomed copy is laid out without transforms. */
export const scaleBox = (b: Box, scale: number, offset: Point): Box => ({
  x: b.x * scale + offset.x,
  y: b.y * scale + offset.y,
  w: b.w * scale,
  h: b.h * scale,
});

/** A connector from the right edge of one node to the left edge of the next. */
export function edgePath(from: NodeId, to: NodeId, scale = 1, offset: Point = ORIGIN): string {
  const a = scaleBox(boxOf(from), scale, offset);
  const b = scaleBox(boxOf(to), scale, offset);
  const x1 = a.x + a.w;
  const y1 = a.y + a.h / 2;
  const x2 = b.x;
  const y2 = b.y + b.h / 2;
  const mid = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`;
}

/** The bounding box of several nodes, with a margin. */
export function regionOf(ids: readonly NodeId[], margin: number): Box {
  const boxes = ids.map(boxOf);
  const x = Math.min(...boxes.map((b) => b.x)) - margin;
  const y = Math.min(...boxes.map((b) => b.y)) - margin;
  const right = Math.max(...boxes.map((b) => b.x + b.w)) + margin;
  const bottom = Math.max(...boxes.map((b) => b.y + b.h)) + margin;
  return { x, y, w: right - x, h: bottom - y };
}

export const place = ({ x, y, w, h }: Box) => ({
  left: `${x}px`,
  top: `${y}px`,
  width: `${w}px`,
  height: `${h}px`,
});

export interface NodeText {
  readonly label: RichText | string;
  readonly detail: RichText | string;
}

export interface GraphProps {
  /** Labels in the order of NODES. */
  nodes: readonly NodeText[];
  /** Nodes drawn in the accent color. */
  hot?: readonly NodeId[];
  /** Only these nodes are drawn (the zoomed crop); all of them by default. */
  only?: readonly NodeId[];
  /** Draw the connectors (default), and with `draw` when the graph enters. */
  edges?: boolean;
  drawEdges?: boolean;
  /** Boxes without words, for a small locator map. */
  bare?: boolean;
  /**
   * Draws the graph at another size and place inside its parent: the zoomed copy and the locator
   * map. Boxes, fonts and strokes are laid out at that size, so nothing overflows as a transform would.
   */
  scale?: number;
  offset?: Point;
}

/** The graph frame: connectors in one SVG, nodes as measurable HTML boxes above it. */
export function WorkflowGraph({
  nodes,
  hot = [],
  only,
  edges = true,
  drawEdges = false,
  bare = false,
  scale = 1,
  offset = ORIGIN,
}: GraphProps) {
  const shown = NODES.map((node, index) => ({ ...node, index })).filter(
    (node) => only === undefined || only.includes(node.id),
  );
  return (
    <div data-graph="" class="wf-graph" style={{ "--wf-scale": String(scale) }}>
      {edges && (
        <svg
          class="wf-edges"
          viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
          aria-hidden="true"
          {...(drawEdges ? { animate: "draw" as const, stagger: 90 } : {})}
        >
          {EDGES.map(([from, to]) => (
            <path class="wf-edge" d={edgePath(from, to, scale, offset)} />
          ))}
        </svg>
      )}
      {shown.map(({ id, box: frame, index }) => {
        const text = nodes[index] ?? { label: "", detail: "" };
        return (
          <div
            data-node={id}
            class={hot.includes(id) ? "wf-node is-hot" : "wf-node"}
            style={place(scaleBox(frame, scale, offset))}
          >
            {!bare && (
              <>
                <span class="wf-index">{String(index + 1).padStart(2, "0")}</span>
                <span class="wf-label">{text.label}</span>
                <span class="wf-detail">{text.detail}</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
