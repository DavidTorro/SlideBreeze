/**
 * Narrative helpers: they compute ordinary custom animations (spec §11.1, level 3) for the
 * runtime's own navigator to play. No timers, no new animation keys, nothing global.
 */
import { type CustomAnimation, checkCustomAnimation } from "../custom.ts";
import { DURATION } from "../motion.ts";
import { type Box, centerOf, checkBox, checkNumber, VisualError } from "./geometry.ts";

export interface SequenceOptions {
  /** Delay in ms of the first animation (0 by default). */
  readonly start?: number;
  /** Fixed ms between consecutive starts, like `stagger`. */
  readonly every?: number;
  /** Ms between the end of one animation and the start of the next; negative overlaps them. */
  readonly after?: number;
}

/**
 * Gives each animation of a group that appears together (the slide's entrance or one step) its
 * `delay`, so they play one after another. Use exactly one of `every` or `after`. An animation's
 * own `delay` shifts it inside its slot, and with `after` the next one follows its real end.
 * Returns new animations; the inputs are never changed.
 */
export function sequence<const T extends readonly CustomAnimation[]>(
  animations: T,
  options: SequenceOptions,
): { readonly [K in keyof T]: CustomAnimation } {
  for (const key of Object.keys(options)) {
    if (!["start", "every", "after"].includes(key)) {
      throw new VisualError(`sequence: unknown option \`${key}\`.`);
    }
  }
  const { start = 0, every, after } = options;
  if ((every === undefined) === (after === undefined)) {
    throw new VisualError("sequence needs exactly one of `every` or `after`.");
  }
  checkNumber(start, "start", 0);
  if (every !== undefined) checkNumber(every, "every", 0);
  if (after !== undefined) checkNumber(after, "after");
  for (const [index, item] of animations.entries()) {
    checkCustomAnimation(item, `sequence item ${index + 1}`);
  }

  const result: CustomAnimation[] = [];
  let slot = start;
  animations.forEach((item, index) => {
    if (index > 0) {
      const previous = result[index - 1] as CustomAnimation;
      slot =
        every !== undefined
          ? start + index * every
          : (previous.delay ?? 0) + (previous.duration ?? DURATION) + (after ?? 0);
    }
    const delay = slot + (item.delay ?? 0);
    if (delay < 0) {
      throw new VisualError(
        `sequence: animation ${index + 1} would start ${-delay} ms before its trigger; overlap less or raise \`start\`.`,
      );
    }
    result.push({ ...item, delay });
  });
  // One output per input, preserving a literal tuple for safe JSX destructuring.
  return result as { readonly [K in keyof T]: CustomAnimation };
}

export interface ZoomOptions {
  readonly duration?: number;
  readonly delay?: number;
  readonly easing?: string;
}

export interface Zoom {
  /** `animate={zoom.animate}` on the layer that holds the enlarged content. */
  readonly animate: CustomAnimation;
  /** `style={zoom.style}` on the same layer: the pivot is the centre of `target`. */
  readonly style: { readonly transformOrigin: string };
}

const ZOOM_OPTIONS: readonly string[] = ["duration", "delay", "easing"];
/** How far the two proportions may differ (1 %) and still count as one uniform scale. */
const PROPORTION_TOLERANCE = 0.01;

/**
 * A context-preserving zoom: the layer enters drawn so that `target` (where the content is now)
 * sits exactly over `frame` (where the audience last saw it), then grows into place. Both boxes are
 * in the layer's own pixels, with its top-left corner at 0,0. Only `scale`, `x` and `y` move.
 * The boxes need a size above 0 and the same proportions, because the scale is uniform.
 */
export function zoomFrom(frame: Box, target: Box, options: ZoomOptions = {}): Zoom {
  for (const key of Object.keys(options)) {
    if (!ZOOM_OPTIONS.includes(key)) {
      throw new VisualError(`zoomFrom: unknown option \`${key}\`. Use ${ZOOM_OPTIONS.join(", ")}.`);
    }
  }
  checkBox(frame, "frame");
  checkBox(target, "target");
  if (frame.w === 0 || frame.h === 0 || target.w === 0 || target.h === 0) {
    throw new VisualError("zoomFrom needs boxes with a width and height above 0.");
  }
  const scale = frame.w / target.w;
  if (Math.abs(frame.h / target.h - scale) > scale * PROPORTION_TOLERANCE) {
    throw new VisualError(
      `zoomFrom: the frame (${frame.w}×${frame.h}) and the target (${target.w}×${target.h}) need the same proportions to scale uniformly.`,
    );
  }
  const from = centerOf(frame);
  const to = centerOf(target);
  const animate = checkCustomAnimation(
    { from: { scale, x: from.x - to.x, y: from.y - to.y }, ...options },
    "zoomFrom",
  );
  return { animate, style: { transformOrigin: `${to.x}px ${to.y}px` } };
}
