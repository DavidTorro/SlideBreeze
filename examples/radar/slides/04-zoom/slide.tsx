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
// The same frame as the previous slide, in graph coordinates.
const FRAME = regionOf(FOCUS, 22);
// Twice the size, with the centre of the frame moved to the centre of the stage.
const SCALE = 2;
const FOCUS_CENTER = { x: FRAME.x + FRAME.w / 2, y: FRAME.y + FRAME.h / 2 };
const STAGE_CENTER = { x: GRAPH_WIDTH / 2, y: GRAPH_HEIGHT / 2 };
const ZOOM = {
  x: STAGE_CENTER.x - SCALE * FOCUS_CENTER.x,
  y: STAGE_CENTER.y - SCALE * FOCUS_CENTER.y,
};
// A locator map in the stage's empty top-right corner: the whole graph at a fifth of its size.
const MAP_SCALE = 0.2;
const MAP_FRAME = {
  x: FRAME.x * MAP_SCALE,
  y: FRAME.y * MAP_SCALE,
  w: FRAME.w * MAP_SCALE,
  h: FRAME.h * MAP_SCALE,
};
// Each callout sits under its node in the zoomed frame.
const CALLOUT_WIDTH = 440;
const CALLOUT_TOP = 500;
const calloutLeft = (i: number): number => {
  const node = regionOf([FOCUS[i] ?? "merge"], 0);
  return STAGE_CENTER.x + SCALE * (node.x + node.w / 2 - FOCUS_CENTER.x) - CALLOUT_WIDTH / 2;
};

// Contextual zoom: the previous slide framed three nodes (no transition between them). Entering
// forward, the zoomed copy starts at half size exactly over that frame and grows to fill the stage,
// so the camera seems to move in. Only transform animates; step 1 explains each node.
export default defineSlide<Text>(({ text }) => (
  <section class="relative h-full bg-bg px-[112px] pt-[96px] text-text">
    <p class="kicker text-accent">{text.kicker}</p>
    <h1 class="display mt-[28px] text-[80px]">{text.title}</h1>
    <div
      data-stage=""
      role="img"
      aria-label={text.graphAlt}
      class="absolute top-[300px] left-[112px] overflow-hidden"
      style={{ width: `${GRAPH_WIDTH}px`, height: `${GRAPH_HEIGHT}px` }}
    >
      <div
        animate={{
          from: {
            scale: 1 / SCALE,
            x: FOCUS_CENTER.x - STAGE_CENTER.x,
            y: FOCUS_CENTER.y - STAGE_CENTER.y,
          },
          duration: 900,
          easing: "cubic-bezier(0.65, 0, 0.35, 1)",
        }}
        data-zoom-layer=""
        class="absolute inset-0"
        style={{ transformOrigin: `${STAGE_CENTER.x}px ${STAGE_CENTER.y}px` }}
      >
        <WorkflowGraph
          nodes={text.nodes}
          only={FOCUS}
          hot={["model"]}
          scale={SCALE}
          offset={ZOOM}
        />
      </div>
      <div
        animate={{ from: { opacity: 0 }, duration: 400, delay: 700 }}
        data-locator=""
        aria-hidden="true"
        class="absolute top-0 right-0"
        style={{ width: `${GRAPH_WIDTH * MAP_SCALE}px`, height: `${GRAPH_HEIGHT * MAP_SCALE}px` }}
      >
        <WorkflowGraph nodes={text.nodes} bare scale={MAP_SCALE} />
        <div class="absolute border-2 border-accent" style={place(MAP_FRAME)} />
      </div>
      <ul step={1} animate="fade-up" stagger={140}>
        {text.callouts.map((callout, i) => (
          <li
            data-callout=""
            class="absolute border-t-4 border-accent pt-[14px]"
            style={{
              left: `${calloutLeft(i)}px`,
              top: `${CALLOUT_TOP}px`,
              width: `${CALLOUT_WIDTH}px`,
            }}
          >
            <span class="block font-mono text-[18px] tracking-[0.08em] text-accent uppercase">
              {callout.title}
            </span>
            <span class="mt-[8px] block text-[27px] leading-[1.3]">{callout.body}</span>
          </li>
        ))}
      </ul>
    </div>
    <Folio left={text.folio.left} right={text.folio.right} />
  </section>
));
