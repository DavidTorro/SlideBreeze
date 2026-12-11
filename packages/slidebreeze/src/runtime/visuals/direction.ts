/**
 * Directed scenes: a camera, layers and annotations that move with the slide's own steps.
 * Optional, like the rest of `slidebreeze/visuals`, and import-safe without a DOM.
 *
 * A direction is an opening pose and a list of moves. Each move is tied to a cue, an element of the
 * slide found by a CSS selector (usually one with `step`), and goes from the pose before it to its
 * own as that cue is revealed: `frame.reveal(cue)` gives 0 while the step hides it, the reveal's
 * progress while it animates, then 1. A move without a cue follows the host's entrance. There is no
 * clock and no navigator here: the scene lifecycle (`createScene`) asks for frames only while a
 * reveal or an entrance runs, and the same steps give the same pose (forwards, back, jumps).
 *
 * Selectors, not element references, so a direction also works in still copies of the slide
 * (overview, print, continuity): `still(root)` reads the copy's own steps, never half-way.
 *
 * Styles touch only `transform`, `opacity` and `filter`.
 */

import type { Point } from "./geometry.ts";
import { revealProgress, type SceneContext, type SceneRenderer } from "./scene.ts";

/** Where a camera or a layer is, in canvas pixels and degrees. */
export interface Pose {
  readonly x: number;
  readonly y: number;
  /** Above 0. For a camera, its zoom. */
  readonly scale: number;
  /** Degrees, clockwise. */
  readonly rotate: number;
  /** 0 to 1. */
  readonly opacity: number;
  /** Blur radius in pixels, 0 or more. */
  readonly blur: number;
}

/** Any part of a pose; what is missing keeps its value. */
export type PoseInput = Partial<Pose>;

export type Ease = "linear" | "in-out" | "out";

/** One move of a direction: to `to`, while `cue` is revealed (or the entrance runs, without one). */
export interface Move {
  /** CSS selector of the element whose reveal drives the move, found inside the stage's root. */
  readonly cue?: string;
  readonly to: PoseInput;
  /** `in-out` by default. */
  readonly ease?: Ease;
}

export interface DirectionOptions {
  /** The opening pose; the neutral pose (`pose()`) fills what is missing. */
  readonly from?: PoseInput;
  readonly moves: readonly Move[];
}

/** What a direction reads progress from. A `SceneFrame` is one. */
export interface Cues {
  reveal(element: Element | null | undefined): number;
  /** The host's entrance, 0 to 1; 1 when missing. */
  readonly entrance?: number | undefined;
}

export interface Direction {
  /** The opening pose. */
  readonly start: Pose;
  /** The pose once every move is done: what reduced motion, the overview and the PDF show. */
  readonly final: Pose;
  /** A copy of the moves, checked. */
  readonly moves: readonly Move[];
  /** The pose for the cues' progress; cues are found inside `root`. */
  at(root: ParentNode, cues: Cues): Pose;
  /** The pose for the steps as they are now, without animation: each cue counts 0 or 1. */
  still(root: ParentNode): Pose;
}

/** The size of the stage's view, in canvas pixels. */
export interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** The three properties a directed element is allowed to change. */
export interface PoseStyle {
  readonly transform: string;
  readonly opacity: string;
  readonly filter: string;
}

/** A 2D matrix `[a, b, c, d, e, f]`, as `CanvasRenderingContext2D.setTransform` takes it. */
export type Matrix = readonly [number, number, number, number, number, number];

const KEYS = ["x", "y", "scale", "rotate", "opacity", "blur"] as const;
const KEY_LIST = "x, y, scale, rotate, opacity or blur";
const NEUTRAL: Pose = Object.freeze({ x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, blur: 0 });
const EASES: Record<Ease, (t: number) => number> = {
  linear: (t) => t,
  "in-out": (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t) => 1 - (1 - t) ** 3,
};
const directions = new WeakSet<object>();

function finite(value: unknown, name: string, rule?: "positive" | "unit" | "non-negative"): number {
  const ok =
    typeof value === "number" &&
    Number.isFinite(value) &&
    (rule !== "positive" || value > 0) &&
    (rule !== "unit" || (value >= 0 && value <= 1)) &&
    (rule !== "non-negative" || value >= 0);
  if (!ok) {
    const text =
      rule === "positive"
        ? "a finite number above 0"
        : rule === "unit"
          ? "a finite number from 0 to 1"
          : rule === "non-negative"
            ? "a finite number of 0 or more"
            : "a finite number";
    throw new RangeError(`${name} must be ${text}; got ${String(value)}.`);
  }
  return value as number;
}

const RULES: Record<keyof Pose, "positive" | "unit" | "non-negative" | undefined> = {
  x: undefined,
  y: undefined,
  scale: "positive",
  rotate: undefined,
  opacity: "unit",
  blur: "non-negative",
};

/** Checks a partial pose and returns a copy with only the fields it sets. */
function checkInput(input: unknown, label: string): PoseInput {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new TypeError(`${label} must be an object of ${KEY_LIST}; got ${String(input)}.`);
  }
  const out: Partial<Record<keyof Pose, number>> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!(KEYS as readonly string[]).includes(key)) {
      throw new TypeError(`${label} has no "${key}": use ${KEY_LIST}.`);
    }
    if (value === undefined) continue;
    const name = key as keyof Pose;
    out[name] = finite(value, `${label}.${name}`, RULES[name]);
  }
  return out;
}

/** A complete, frozen pose: the neutral one (`x 0, y 0, scale 1, rotate 0, opacity 1, blur 0`) plus `input`. */
export function pose(input: PoseInput = {}, label = "pose"): Pose {
  return Object.freeze({ ...NEUTRAL, ...checkInput(input, label) });
}

/** The pose `t` of the way from `from` to `to` (t is clamped to 0..1). */
export function mixPose(from: Pose, to: Pose, t: number): Pose {
  const p = Math.min(1, Math.max(0, finite(t, "progress")));
  if (p === 0) return from;
  if (p === 1) return to;
  const mixed = {} as Record<keyof Pose, number>;
  for (const key of KEYS) mixed[key] = from[key] + (to[key] - from[key]) * p;
  return Object.freeze(mixed);
}

/** Whether `selector` parses, when a DOM is around to say so. */
function checkSelector(selector: unknown, name: string): string {
  if (typeof selector !== "string" || selector.trim() === "") {
    throw new TypeError(`${name} must be a CSS selector; got an empty or non-string value.`);
  }
  const doc = (globalThis as { document?: Document }).document;
  if (doc) {
    try {
      doc.createDocumentFragment().querySelector(selector);
    } catch {
      throw new TypeError(`${name} "${selector}" is not a valid CSS selector.`);
    }
  }
  return selector;
}

function find(root: ParentNode, selector: string, name: string): Element {
  const element = root.querySelector(selector);
  if (!element) throw new RangeError(`${name} "${selector}" matches nothing inside the stage.`);
  return element;
}

/** Makes a direction from an opening pose and its moves. Everything is checked here, once. */
export function direct(options: DirectionOptions): Direction {
  if (!Array.isArray(options?.moves)) {
    throw new TypeError("direct needs { moves: [...] }, an array of { cue?, to, ease? }.");
  }
  const start = pose(options.from ?? {}, "from");
  const moves: Move[] = [];
  const targets: Pose[] = [];
  const eases: ((t: number) => number)[] = [];
  let previous = start;
  options.moves.forEach((move, index) => {
    const label = `moves[${index}]`;
    const to = checkInput(move?.to, `${label}.to`);
    if (Object.keys(to).length === 0) {
      throw new TypeError(`${label}.to must set at least one of ${KEY_LIST}.`);
    }
    const cue = move.cue === undefined ? undefined : checkSelector(move.cue, `${label}.cue`);
    const ease: Ease = move.ease ?? "in-out";
    if (!Object.keys(EASES).includes(ease)) {
      throw new TypeError(
        `${label}.ease must be "linear", "in-out" or "out"; got ${String(ease)}.`,
      );
    }
    previous = Object.freeze({ ...previous, ...to });
    targets.push(previous);
    eases.push(EASES[ease]);
    moves.push(
      Object.freeze({ ...(cue === undefined ? {} : { cue }), to: Object.freeze(to), ease }),
    );
  });

  const at = (root: ParentNode, cues: Cues): Pose => {
    const entrance = cues.entrance ?? 1;
    let current = start;
    moves.forEach((move, index) => {
      const progress =
        move.cue === undefined
          ? entrance
          : cues.reveal(find(root, move.cue, `moves[${index}].cue`));
      const ease = eases[index] as (t: number) => number;
      const t = Math.min(1, Math.max(0, finite(progress, "progress")));
      current = mixPose(current, targets[index] as Pose, ease(t));
    });
    return current;
  };

  const direction: Direction = Object.freeze({
    start,
    final: previous,
    moves: Object.freeze(moves),
    at,
    still: (root: ParentNode) =>
      at(root, { reveal: (element) => revealProgress(element, true), entrance: 1 }),
  });
  directions.add(direction);
  return direction;
}

/** A number for CSS: at most 4 decimals, never `-0` or an exponent. */
function css(value: number): string {
  const rounded = Math.round(value * 1e4) / 1e4;
  return String(rounded === 0 ? 0 : rounded);
}

function checkViewport(viewport: Viewport): Viewport {
  return {
    width: finite(viewport?.width, "viewport.width", "positive"),
    height: finite(viewport?.height, "viewport.height", "positive"),
  };
}

/** The style of a layer at `pose`: moved, turned and scaled around its own centre. */
export function poseStyle(at: Pose): PoseStyle {
  return {
    transform: `translate(${css(at.x)}px, ${css(at.y)}px) rotate(${css(at.rotate)}deg) scale(${css(at.scale)})`,
    opacity: css(at.opacity),
    filter: at.blur > 0 ? `blur(${css(at.blur)}px)` : "none",
  };
}

/**
 * The style of a stage seen by a camera at `camera`: the stage point (x, y) lands at the centre of
 * the viewport, zoomed by `scale` and turned by `-rotate`. The stage element has the viewport's size
 * and the default `transform-origin` (its centre).
 */
export function cameraStyle(camera: Pose, viewport: Viewport): PoseStyle {
  const { width, height } = checkViewport(viewport);
  return {
    transform: `rotate(${css(-camera.rotate)}deg) scale(${css(camera.scale)}) translate(${css(width / 2 - camera.x)}px, ${css(height / 2 - camera.y)}px)`,
    opacity: css(camera.opacity),
    filter: camera.blur > 0 ? `blur(${css(camera.blur)}px)` : "none",
  };
}

/** The same camera as a matrix from stage to viewport pixels, for a canvas or WebGL renderer. */
export function cameraMatrix(camera: Pose, viewport: Viewport): Matrix {
  const { width, height } = checkViewport(viewport);
  const angle = (-camera.rotate * Math.PI) / 180;
  const a = camera.scale * Math.cos(angle);
  const b = camera.scale * Math.sin(angle);
  const c = -b;
  const d = a;
  return [
    a,
    b,
    c,
    d,
    width / 2 - (a * camera.x + c * camera.y),
    height / 2 - (b * camera.x + d * camera.y),
  ];
}

/** Where a stage point appears in the viewport through the camera: for annotations that stay unscaled. */
export function project(point: Point, camera: Pose, viewport: Viewport): Point {
  const [a, b, c, d, e, f] = cameraMatrix(camera, viewport);
  const x = finite(point?.x, "point.x");
  const y = finite(point?.y, "point.y");
  return { x: Number(css(a * x + c * y + e)), y: Number(css(b * x + d * y + f)) };
}

function setStyle(element: Element, style: Partial<PoseStyle>): void {
  const target = (element as HTMLElement | SVGElement).style;
  for (const name of ["transform", "opacity", "filter"] as const) {
    const value = style[name];
    // Scene observes style changes: identical writes would request another idle frame forever.
    if (value !== undefined && target.getPropertyValue(name) !== value)
      target.setProperty(name, value);
  }
}

export interface StageTrack {
  /** CSS selector of the element, inside the stage's root. */
  readonly target: string;
  readonly direction: Direction;
}

export interface StageAnnotation {
  /** CSS selector of the label, placed at the top-left of the viewport and outside the camera target. */
  readonly target: string;
  /** The stage point it points at; it follows the camera without being scaled. */
  readonly at: Point;
  /** Its opacity follows this cue's reveal; 1 without one. */
  readonly cue?: string;
}

export interface StageOptions {
  readonly viewport: Viewport;
  /** The element that holds the whole stage; it gets `cameraStyle`. */
  readonly camera?: StageTrack;
  /** Elements that move on their own, inside or outside the camera target; they get `poseStyle`. */
  readonly layers?: readonly StageTrack[];
  readonly annotations?: readonly StageAnnotation[];
}

/** The poses of a stage for one frame. */
export interface StageFrame {
  readonly camera: Pose;
  readonly layers: readonly Pose[];
  readonly annotations: readonly { readonly point: Point; readonly opacity: number }[];
}

export interface DirectedStage {
  readonly viewport: Viewport;
  /** The poses for the cues, without touching the DOM. */
  frame(root: ParentNode, cues: Cues): StageFrame;
  /** Poses the stage's elements for the cues and returns the poses. */
  apply(root: ParentNode, cues: Cues): StageFrame;
  /** `createScene`'s `create`: a renderer without a view that applies each frame. */
  readonly create: (context: SceneContext) => SceneRenderer;
  /** `createScene`'s `still`: poses a copy for its own steps, never half-way. */
  readonly still: (context: SceneContext) => void;
}

function checkTrack(track: StageTrack, label: string): StageTrack {
  const target = checkSelector(track?.target, `${label}.target`);
  if (!directions.has(track.direction as object)) {
    throw new TypeError(`${label}.direction must come from direct().`);
  }
  return { target, direction: track.direction };
}

/**
 * A DOM stage directed by steps: a camera over the stage, layers and annotations. Use it as a
 * scene: `sceneElement({ create: stage.create, still: stage.still })`.
 */
export function directedStage(options: StageOptions): DirectedStage {
  const viewport = checkViewport(options?.viewport);
  const camera = options.camera === undefined ? undefined : checkTrack(options.camera, "camera");
  const layers = (options.layers ?? []).map((layer, index) =>
    checkTrack(layer, `layers[${index}]`),
  );
  const annotations = (options.annotations ?? []).map((note, index) => {
    const label = `annotations[${index}]`;
    return {
      target: checkSelector(note?.target, `${label}.target`),
      at: { x: finite(note.at?.x, `${label}.at.x`), y: finite(note.at?.y, `${label}.at.y`) },
      cue: note.cue === undefined ? undefined : checkSelector(note.cue, `${label}.cue`),
    };
  });

  const frame = (root: ParentNode, cues: Cues): StageFrame => {
    const view = camera ? camera.direction.at(root, cues) : undefined;
    return {
      camera: view ?? pose({ x: viewport.width / 2, y: viewport.height / 2 }),
      layers: layers.map((layer) => layer.direction.at(root, cues)),
      annotations: annotations.map((note, index) => {
        const opacity = note.cue
          ? finite(cues.reveal(find(root, note.cue, `annotations[${index}].cue`)), "progress")
          : 1;
        return {
          point: view ? project(note.at, view, viewport) : note.at,
          opacity: Math.min(1, Math.max(0, opacity)),
        };
      }),
    };
  };

  const apply = (root: ParentNode, cues: Cues): StageFrame => {
    const poses = frame(root, cues);
    // Every target is found before anything changes, so a missing one changes nothing.
    const cameraElement = camera ? find(root, camera.target, "camera.target") : undefined;
    const layerElements = layers.map((layer, i) => find(root, layer.target, `layers[${i}].target`));
    const noteElements = annotations.map((note, i) =>
      find(root, note.target, `annotations[${i}].target`),
    );
    if (cameraElement) setStyle(cameraElement, cameraStyle(poses.camera, viewport));
    layerElements.forEach((element, i) => {
      setStyle(element, poseStyle(poses.layers[i] as Pose));
    });
    noteElements.forEach((element, i) => {
      const note = poses.annotations[i] as StageFrame["annotations"][number];
      setStyle(element, {
        transform: `translate(${css(note.point.x)}px, ${css(note.point.y)}px)`,
        opacity: css(note.opacity),
      });
    });
    return poses;
  };

  const still = ({ host }: SceneContext): void => {
    apply(host, { reveal: (element) => revealProgress(element, true), entrance: 1 });
  };

  return Object.freeze({
    viewport,
    frame,
    apply,
    create: ({ host }: SceneContext): SceneRenderer => ({
      draw(cues) {
        apply(host, cues);
      },
      // Nothing to free: the stage is left still on its current steps, never half-way.
      dispose() {
        apply(host, { reveal: (element) => revealProgress(element, true), entrance: 1 });
      },
    }),
    still: (context: SceneContext) => still(context),
  });
}
