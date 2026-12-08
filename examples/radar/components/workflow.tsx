/**
 * The Radar workflow as an original schematic, shared by the slides that show it. Positions live
 * here; every word arrives from the slide's text.yaml as `nodes`, in the order of NODES.
 */

import type { RichText } from "slidebreeze";
import {
  type Box,
  regionOf as boundingRegion,
  edgePath as connectBoxes,
  type Point,
  place,
  scaleBox,
} from "slidebreeze/visuals";

export { type Box, type Point, place, scaleBox } from "slidebreeze/visuals";

export const GRAPH_WIDTH = 1696;
export const GRAPH_HEIGHT = 640;
const NODE_WIDTH = 236;
const NODE_HEIGHT = 150;
const COLUMNS = [0, 292, 584, 876, 1168, 1460];

export type NodeId = "schedule" | "sourceA" | "sourceB" | "merge" | "changes" | "model" | "email";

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

const ORIGIN: Point = { x: 0, y: 0 };

/** A connector from the right edge of one node to the left edge of the next. */
export function edgePath(from: NodeId, to: NodeId, scale = 1, offset: Point = ORIGIN): string {
  const a = scaleBox(boxOf(from), scale, offset);
  const b = scaleBox(boxOf(to), scale, offset);
  return connectBoxes(a, b);
}

/** The bounding box of several nodes, with a margin. */
export function regionOf(ids: readonly NodeId[], margin: number): Box {
  return boundingRegion(ids.map(boxOf), margin);
}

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
