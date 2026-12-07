/**
 * The still of the 3D scene: the same assembly as `adapter-scene.ts` (three frozen layers of
 * weights and the cobalt adapter B, A and ΔW), drawn once in isometric SVG. It stays inside
 * `<lab-scene>` and shows wherever WebGL cannot: no WebGL2, the overview thumbnails and every
 * print or PDF page. It holds no text: the slide describes the scene next to it.
 */
import type { Child } from "slidebreeze";

const SLAB = 3.2;
const SLAB_HEIGHT = 0.14;
const LAYER_GAP = 0.62;
const CELLS = 6;
const SCALE = 95;
const CENTER_X = 430;
const CENTER_Y = 470;
const COS = Math.cos(Math.PI / 6);
const SIN = Math.sin(Math.PI / 6);

/** Screen point of a scene point (x right, y up, z towards the viewer), as `"x,y"`. */
const at = (x: number, y: number, z: number): string =>
  `${(CENTER_X + (x - z) * COS * SCALE).toFixed(1)},${(CENTER_Y + (x + z) * SIN * SCALE - y * SCALE).toFixed(1)}`;

interface Box {
  readonly x: readonly [number, number];
  readonly y: readonly [number, number];
  readonly z: readonly [number, number];
}

/** The three faces of a box the viewer sees: top, the +x side and the +z side. */
function box({ x, y, z }: Box, colors: readonly [string, string, string], extra = {}): Child {
  const [x0, x1] = x;
  const [y0, y1] = y;
  const [z0, z1] = z;
  return (
    <g stroke="#8E9CBB" stroke-width="1.5" stroke-linejoin="round" {...extra}>
      <polygon
        points={`${at(x1, y0, z0)} ${at(x1, y0, z1)} ${at(x1, y1, z1)} ${at(x1, y1, z0)}`}
        fill={colors[1]}
      />
      <polygon
        points={`${at(x0, y0, z1)} ${at(x1, y0, z1)} ${at(x1, y1, z1)} ${at(x0, y1, z1)}`}
        fill={colors[2]}
      />
      <polygon
        points={`${at(x0, y1, z0)} ${at(x1, y1, z0)} ${at(x1, y1, z1)} ${at(x0, y1, z1)}`}
        fill={colors[0]}
      />
    </g>
  );
}

/** The same deterministic tints as the 3D scene's weights. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function layer(index: number, random: () => number): Child {
  const base = index * LAYER_GAP;
  const half = SLAB / 2;
  const cells: Child[] = [];
  for (let cell = 0; cell < CELLS * CELLS; cell++) {
    const row = Math.floor(cell / CELLS);
    const column = cell % CELLS;
    const cx = (column - 2.5) * 0.5;
    const cz = (row - 2.5) * 0.5;
    const shade = 0.55 + random() * 0.3;
    const color = `rgb(${Math.round(shade * 0.78 * 255)} ${Math.round(shade * 0.83 * 255)} ${Math.round(shade * 0.95 * 255)})`;
    const y = base + SLAB_HEIGHT / 2;
    cells.push(
      <polygon
        points={`${at(cx - 0.2, y, cz - 0.2)} ${at(cx + 0.2, y, cz - 0.2)} ${at(cx + 0.2, y, cz + 0.2)} ${at(cx - 0.2, y, cz + 0.2)}`}
        fill={color}
      />,
    );
  }
  return (
    <g>
      {box(
        {
          x: [-half, half],
          y: [base - SLAB_HEIGHT / 2, base + SLAB_HEIGHT / 2],
          z: [-half, half],
        },
        ["#E3E9F5", "#C9D3E6", "#B5C2DC"],
      )}
      <g stroke="none">{cells}</g>
    </g>
  );
}

/**
 * @param adapterStep The step that reveals the adapter; without it the adapter is always there.
 */
export function SceneStill({ adapterStep }: { adapterStep?: number }): Child {
  const random = seeded(7);
  const half = SLAB / 2;
  const top = 2 * LAYER_GAP + 0.9;
  const part = adapterStep === undefined ? {} : { step: adapterStep };
  return (
    <div data-scene-fallback="">
      <svg viewBox="0 0 860 700" width="860" height="700" aria-hidden="true">
        <ellipse cx={CENTER_X} cy={CENTER_Y + 30} rx="340" ry="150" fill="#203261" opacity="0.1" />
        {[0, 1, 2].map((index) => layer(index, random))}
        <g data-scene-part="adapter" {...part}>
          {box(
            { x: [-half - 0.76, -half - 0.34], y: [top - 0.21, top + 0.21], z: [-half, half] },
            ["#4C70E8", "#234ED1", "#1B3FAE"],
            { stroke: "#16318A" },
          )}
          {box(
            { x: [-half, half], y: [top - 0.21, top + 0.21], z: [-half - 0.76, -half - 0.34] },
            ["#7D9BF6", "#5C80F2", "#4A6DDB"],
            { stroke: "#2D50C8" },
          )}
          <polygon
            points={`${at(-half, top, -half)} ${at(half, top, -half)} ${at(half, top, half)} ${at(-half, top, half)}`}
            fill="#234ED1"
            fill-opacity="0.32"
            stroke="#234ED1"
            stroke-width="2"
          />
        </g>
      </svg>
    </div>
  );
}
