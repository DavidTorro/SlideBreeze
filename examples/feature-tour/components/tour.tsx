import type { Child } from "slidebreeze/jsx-runtime";
import {
  BarChart,
  continuityElement,
  Diagram,
  direct,
  directedStage,
  Interactive,
  type Label,
  sceneElement,
} from "slidebreeze/visuals";

type Text = Readonly<Record<string, unknown>>;
const word = (text: Text, key: string): Child => text[key] as Child;
const label = (text: Text, key: string): Label => text[key] as Label;
const list = (text: Text, key: string): readonly Child[] => text[key] as readonly Child[];
const has = (text: Text, key: string): boolean => Object.hasOwn(text, key);

const direction = directedStage({
  viewport: { width: 1696, height: 500 },
  camera: {
    target: "[data-camera]",
    direction: direct({
      from: { x: 848, y: 250 },
      moves: [
        { cue: '[data-cue="zoom"]', to: { x: 300, y: 250, scale: 1.6 } },
        { cue: '[data-cue="wide"]', to: { x: 848, y: 250, scale: 1 } },
      ],
    }),
  },
  layers: [
    {
      target: "[data-layer]",
      direction: direct({
        from: { opacity: 0, blur: 6 },
        moves: [
          { cue: '[data-cue="zoom"]', to: { opacity: 1, blur: 0 } },
          { cue: '[data-cue="wide"]', to: { opacity: 0, blur: 6 } },
        ],
      }),
    },
    {
      target: "[data-distant-labels]",
      direction: direct({
        from: { opacity: 1 },
        moves: [
          { cue: '[data-cue="zoom"]', to: { opacity: 0 } },
          { cue: '[data-cue="wide"]', to: { opacity: 1 } },
        ],
      }),
    },
  ],
  annotations: [{ target: "[data-note]", at: { x: 300, y: 160 }, cue: '[data-cue="zoom"]' }],
});

/** Per-instance counters make allocation/disposal observable in the product fixture. */
class TourStage extends sceneElement({
  create(context) {
    const host = context.host as TourStage;
    host.created += 1;
    const renderer = direction.create(context);
    return {
      ...renderer,
      dispose() {
        renderer.dispose();
        host.disposed += 1;
      },
    };
  },
  still: direction.still,
}) {
  created = 0;
  disposed = 0;
}
if (!customElements.get("tour-stage")) customElements.define("tour-stage", TourStage);
if (!customElements.get("tour-continuity")) {
  customElements.define("tour-continuity", continuityElement({ duration: 720 }));
}

/** The transferable entity deliberately uses standalone classes and global theme variables. */
function actor(text: Text, detail = false, compact = false): Child {
  return (
    <article
      class={`tour-actor${detail ? " detail" : ""}${compact ? " compact" : ""}`}
      data-continuity="artifact"
    >
      <svg viewBox="0 0 64 64" class="tour-actor-mark" aria-hidden="true">
        <rect
          x="8"
          y="8"
          width="48"
          height="48"
          rx="8"
          fill="none"
          stroke="currentColor"
          stroke-width="3"
        />
        <path d="M20 24h24M20 32h24M20 40h14" fill="none" stroke="currentColor" stroke-width="3" />
      </svg>
      <h3 class="tour-actor-name">{word(text, "actor")}</h3>
      <p class="tour-actor-sub">{word(text, "actorSub")}</p>
      {has(text, "actorDetails") ? (
        <ul class="tour-actor-parts">
          {list(text, "actorDetails").map((item) => (
            <li>{item}</li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

function bullets(items: readonly Child[], stepped = false): Child {
  return (
    <ol class="tour-list">
      {items.map((item, index) => (
        <li
          class="tour-list-row"
          {...(stepped ? { step: index + 1, animate: "fade-up" as const } : {})}
        >
          <span class="tour-list-index" aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ol>
  );
}

function diagram(text: Text): Child {
  const labels = list(text, "labels");
  const flow = has(text, "flow") ? String(text.flow) : "chain";
  // Authoring inputs and packaged assets converge; their order is not a dependency chain.
  const boxes =
    flow === "merge"
      ? [
          { x: 0, y: 0, w: 400, h: 200 },
          { x: 0, y: 250, w: 400, h: 200 },
          { x: 650, y: 125, w: 400, h: 200 },
          { x: 1250, y: 125, w: 400, h: 200 },
        ]
      : flow === "fan-in"
        ? [
            { x: 0, y: 0, w: 400, h: 160 },
            { x: 0, y: 180, w: 400, h: 160 },
            { x: 0, y: 360, w: 400, h: 160 },
            { x: 1180, y: 130, w: 500, h: 260 },
          ]
        : labels.map((_, index) => ({ x: index * 430, y: 100, w: 340, h: 260 }));
  const pairs =
    flow === "merge"
      ? ([
          [0, 2],
          [1, 2],
          [2, 3],
        ] as const)
      : flow === "fan-in"
        ? ([
            [0, 3],
            [1, 3],
            [2, 3],
          ] as const)
        : labels.slice(1).map((_, index) => [index, index + 1] as const);
  return (
    <Diagram
      width={1696}
      height={flow === "fan-in" ? 520 : 470}
      label={label(text, "heading")}
      description={label(text, "description")}
      nodes={labels.map((content, index) => {
        const box = boxes[index];
        if (!box) throw new Error("Tour diagram needs a box for every input");
        return {
          id: `node-${index}`,
          box,
          content:
            index === 3 && has(text, "actor") ? (
              actor(text, false, true)
            ) : (
              <div class="tour-node">
                <span class="tour-node-index">{String(index + 1).padStart(2, "0")}</span>
                <strong>{content}</strong>
              </div>
            ),
        };
      })}
      edges={pairs.map(([from, to]) => ({ from: `node-${from}`, to: `node-${to}` }))}
    />
  );
}

function interactive(text: Text): Child {
  const scenario = String(text.scenario);
  return Interactive({
    id: `tour-${String(text.number)}`,
    label: label(text, "group"),
    class: "tour-control",
    parameters: [
      {
        name: "amount",
        label: label(text, "control"),
        min: Number(text.minimum),
        max: Number(text.maximum),
        step: Number(text.increment),
        value: Number(text.initial),
      },
    ],
    resetLabel: label(text, "reset"),
    compute: ({ amount }) =>
      scenario === "rank"
        ? { first: 128 * 96, second: amount * (128 + 96), maximum: 128 * 96 }
        : scenario === "bytes"
          ? { first: (65536 * amount) / 8, second: (65536 * 32) / 8, maximum: (65536 * 32) / 8 }
          : { first: amount, second: amount * amount, maximum: 24 * 24 },
    view: (model) => (
      <div class="tour-result">
        <p class="tour-formula">{word(text, "formula")}</p>
        <BarChart
          width={1100}
          height={330}
          label={label(text, "chart")}
          headers={[label(text, "category"), label(text, "valueHeader")]}
          data={[
            { label: list(text, "labels")[0] as Label, value: model.first, class: "tour-bar-a" },
            { label: list(text, "labels")[1] as Label, value: model.second, class: "tour-bar-b" },
          ]}
          orientation="horizontal"
          max={model.maximum}
          labelSize={330}
          valueSize={150}
          fontSize={30}
        />
        <p class="tour-caution">{word(text, "caution")}</p>
      </div>
    ),
  });
}

function stage(text: Text): Child {
  const labels = list(text, "stageLabels");
  const cues = list(text, "cueLabels");
  return (
    <tour-stage class="tour-stage">
      <p class="tour-sr-only">{word(text, "stageDescription")}</p>
      <div data-camera="" class="tour-world">
        <svg viewBox="0 0 1696 500" width="1696" height="500" aria-hidden="true">
          <g class="tour-map-edges" fill="none" stroke="currentColor" stroke-width="3">
            <path d="M500 250H650M1050 250C1150 250 1130 180 1230 180M1050 250C1150 250 1130 375 1230 375" />
          </g>
          {[
            [100, 170, 400, 160],
            [650, 170, 400, 160],
            [1230, 100, 350, 160],
            [1230, 310, 350, 130],
          ].map(([x, y, w, h]) => (
            <g>
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx="18"
                fill="var(--color-surface)"
                stroke="currentColor"
                stroke-width="2"
              />
            </g>
          ))}
          <text x="300" y="264" text-anchor="middle" fill="var(--color-text)" font-size="40">
            {labels[0]}
          </text>
          <g data-distant-labels="">
            {[
              [850, 250],
              [1405, 180],
              [1405, 375],
            ].map(([x, y], index) => (
              <text
                x={x}
                y={(y ?? 0) + 14}
                text-anchor="middle"
                fill="var(--color-text)"
                font-size="40"
              >
                {labels[index + 1]}
              </text>
            ))}
          </g>
        </svg>
        <div data-layer="" class="tour-detail" hidden={String(text.stageMode) === "camera"}>
          {word(text, "detail")}
        </div>
      </div>
      <p data-note="" class="tour-note" hidden={String(text.stageMode) === "camera"}>
        {word(text, "note")}
      </p>
      <div class="tour-cues">
        <span data-cue="zoom" step={1} animate="fade">
          {cues[0]}
        </span>
        <span data-cue="wide" step={2} animate="fade">
          {cues[1]}
        </span>
      </div>
    </tour-stage>
  );
}

function body(text: Text, kind: string): Child {
  switch (kind) {
    case "cover":
      return <div class="tour-cover-actor">{actor(text)}</div>;
    case "chapter":
      return (
        <div class="tour-chapter-body">
          {has(text, "items") ? bullets(list(text, "items")) : null}
          {has(text, "actor") ? <div class="tour-chapter-actor">{actor(text)}</div> : null}
        </div>
      );
    case "statement":
      return <div class="tour-statement">{bullets(list(text, "items"), true)}</div>;
    case "big":
      return (
        <div class="tour-big">
          <div>
            <strong>{word(text, "figure")}</strong>
            <p>{word(text, "figureLabel")}</p>
          </div>
          {bullets(list(text, "items"))}
        </div>
      );
    case "diagram":
    case "process":
      return diagram(text);
    case "timeline":
      return (
        <ol class="tour-timeline">
          {list(text, "labels").map((item, index) => (
            <li>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong class="tour-timeline-label">{item}</strong>
            </li>
          ))}
        </ol>
      );
    case "shared":
      return <div class="tour-detail-actor">{actor(text, true)}</div>;
    case "interactive":
      return interactive(text);
    case "stage":
      return stage(text);
    case "comparison":
      return (
        <div class="tour-columns">
          <section>
            <h3>{word(text, "leftTitle")}</h3>
            {bullets(list(text, "left"))}
          </section>
          <section>
            <h3>{word(text, "rightTitle")}</h3>
            {bullets(list(text, "right"))}
          </section>
        </div>
      );
    case "split":
      return (
        <div class="tour-columns">
          <section>
            <h3>{word(text, "leftTitle")}</h3>
            {bullets(list(text, "left"))}
          </section>
          <section>
            <h3>{word(text, "rightTitle")}</h3>
            <pre>
              <code>{String(text.code)}</code>
            </pre>
          </section>
        </div>
      );
    case "code":
      return (
        <pre class="tour-code">
          <code>{String(text.code)}</code>
        </pre>
      );
    case "list":
      return bullets(list(text, "items"), true);
    case "summary":
      return bullets(list(text, "items"));
    case "closing":
      return <div class="tour-closing">{bullets(list(text, "items"))}</div>;
    default:
      throw new Error(`Unknown tour composition: ${kind}`);
  }
}

export function tourSlide(text: Text): Child {
  const kind = String(text.kind);
  return (
    <section class={`tour ${String(text.tone)} kind-${kind}`}>
      <tour-continuity />
      <header class="tour-header">
        <p class="tour-kicker">{word(text, "kicker")}</p>
        <h2>{word(text, "heading")}</h2>
        <p class="tour-lead">{word(text, "lead")}</p>
      </header>
      <div class="tour-content">{body(text, kind)}</div>
      <footer class="tour-footer">
        <span>{word(text, "footer")}</span>
        <span class="tour-source">{word(text, "source")}</span>
        <span>
          {String(text.number).padStart(2, "0")} / {word(text, "total")}
        </span>
      </footer>
    </section>
  );
}
