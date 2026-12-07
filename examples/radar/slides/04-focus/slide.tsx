import { defineSlide } from "slidebreeze";
import { Folio } from "../../components/folio.tsx";
import {
  GRAPH_HEIGHT,
  GRAPH_WIDTH,
  type NodeId,
  place,
  regionOf,
  WorkflowGraph,
} from "../../components/workflow.tsx";
import type { Text } from "./text.yaml";

const FOCUS: readonly NodeId[] = ["merge", "changes", "model"];
// The highlight frame around the focused nodes, in graph coordinates.
const FRAME = regionOf(FOCUS, 22);
// The veil covers the stage around the frame, never the focused nodes: four bands.
const VEIL = [
  { x: 0, y: 0, w: GRAPH_WIDTH, h: FRAME.y },
  { x: 0, y: FRAME.y + FRAME.h, w: GRAPH_WIDTH, h: GRAPH_HEIGHT - FRAME.y - FRAME.h },
  { x: 0, y: FRAME.y, w: FRAME.x, h: FRAME.h },
  { x: FRAME.x + FRAME.w, y: FRAME.y, w: GRAPH_WIDTH - FRAME.x - FRAME.w, h: FRAME.h },
];

// Highlight in context: the slide opens with the same graph as the previous one (no transition).
// Step 1 veils everything around three nodes and frames them; the next slide zooms into the frame.
export default defineSlide<Text>(({ text }) => (
  <section class="relative h-full bg-bg px-[112px] pt-[96px] text-text">
    <p class="kicker text-accent">{text.kicker}</p>
    <h1 class="display mt-[28px] text-[80px]">{text.title}</h1>
    <div
      data-stage=""
      role="img"
      aria-label={text.graphAlt}
      class="absolute top-[300px] left-[112px]"
      style={{ width: `${GRAPH_WIDTH}px`, height: `${GRAPH_HEIGHT}px` }}
    >
      <WorkflowGraph nodes={text.nodes} />
      <div step={1} animate="fade" data-focus-veil="">
        {VEIL.map((band) => (
          <div class="absolute bg-bg/85" style={place(band)} />
        ))}
      </div>
      <div
        step={1}
        animate="pop"
        data-focus-frame=""
        class="absolute border-4 border-accent"
        style={place(FRAME)}
      >
        <span class="absolute top-[-46px] left-[-4px] bg-accent px-[14px] py-[6px] text-[18px] font-bold tracking-[0.18em] text-paper uppercase">
          {text.focus}
        </span>
      </div>
    </div>
    <Folio left={text.folio.left} right={text.folio.right} />
  </section>
));
