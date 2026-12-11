import { defineSlide } from "slidebreeze";
import { Folio } from "../../components/folio.tsx";
import { edgePath, GRAPH_HEIGHT, GRAPH_WIDTH, WorkflowGraph } from "../../components/workflow.tsx";
import type { Text } from "./text.yaml";

// The path one item follows through the graph, highlighted on step 1.
const PATH = [
  edgePath("schedule", "sourceA"),
  edgePath("sourceA", "merge"),
  edgePath("merge", "changes"),
  edgePath("changes", "model"),
  edgePath("model", "email"),
];
// Zones under the graph on step 2: collect (columns 1–2), reduce (3–4), write (5–6).
const ZONES = [
  { left: 0, width: 528 },
  { left: 584, width: 528 },
  { left: 1168, width: 528 },
];

// The whole workflow as a full-width figure under a one-line title.
export default defineSlide<Text>(({ text }) => (
  <section class="relative h-full bg-bg px-[112px] pt-[96px] text-text">
    <p animate="fade" class="kicker text-accent">
      {text.kicker}
    </p>
    <h1 animate="fade-up" class="display mt-[28px] text-[80px]">
      {text.title}
    </h1>
    <figure class="absolute top-[300px] left-[112px]" style={{ width: `${GRAPH_WIDTH}px` }}>
      <figcaption
        data-illustrative=""
        class="absolute top-[-176px] right-0 font-mono text-[19px] tracking-[0.04em] text-muted"
      >
        {text.illustrative}
      </figcaption>
      <div
        role="img"
        aria-label={text.graphAlt}
        class="relative"
        style={{ height: `${GRAPH_HEIGHT}px` }}
      >
        <div animate="fade" stagger={70}>
          <WorkflowGraph nodes={text.nodes} drawEdges />
        </div>
        <svg
          data-path=""
          step={1}
          animate="draw"
          stagger={160}
          viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
          aria-hidden="true"
          class="absolute inset-0 size-full overflow-visible"
        >
          {PATH.map((d) => (
            <path class="wf-path" d={d} />
          ))}
        </svg>
      </div>
      <ol step={2} animate="fade-up" stagger={120} class="absolute top-[600px] left-0 w-full">
        {text.zones.map((zone, i) => (
          <li
            data-zone=""
            class="absolute border-t-4 border-accent pt-[10px] text-[22px] font-bold tracking-[0.18em] text-accent uppercase"
            style={{ left: `${ZONES[i]?.left ?? 0}px`, width: `${ZONES[i]?.width ?? 0}px` }}
          >
            {zone}
          </li>
        ))}
      </ol>
    </figure>
    <Folio left={text.folio.left} right={text.folio.right} />
  </section>
));
