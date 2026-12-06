/**
 * Custom animations (spec §11.1, level 3):
 * `animate={{ from: { opacity: 0, rotate: -8, scale: 1.2 }, duration: 800 }}`.
 * Every key becomes `transform`, `opacity` or `filter`, the only cheap properties to move (§11.3).
 */
import { AnimateError } from "./presets.ts";

/** Where a custom animation starts. It always ends on the element as the slide designed it. */
export interface AnimationFrom {
  readonly opacity?: number;
  /** Horizontal offset in canvas pixels. */
  readonly x?: number;
  /** Vertical offset in canvas pixels. */
  readonly y?: number;
  readonly scale?: number;
  /** Rotation in degrees. */
  readonly rotate?: number;
  /** Blur radius in canvas pixels. */
  readonly blur?: number;
}

export interface CustomAnimation {
  readonly from: AnimationFrom;
  /** Length in ms (500 by default). */
  readonly duration?: number;
  /** Extra wait in ms after the element's trigger and stagger. */
  readonly delay?: number;
  /** A CSS easing such as `"ease-in-out"`; the framework's curve by default. */
  readonly easing?: string;
}

const FROM_KEYS: readonly string[] = ["opacity", "x", "y", "scale", "rotate", "blur"];
const OPTION_KEYS: readonly string[] = ["from", "duration", "delay", "easing"];

/** Checks a custom animation written in a slide; throws a clear error for anything else. */
export function checkCustomAnimation(value: object, tag: string): CustomAnimation {
  const where = `\`animate\` on <${tag}>`;
  for (const key of Object.keys(value)) {
    if (!OPTION_KEYS.includes(key)) {
      throw new AnimateError(`${where}: unknown option \`${key}\`. Use ${OPTION_KEYS.join(", ")}.`);
    }
  }
  const { from, duration, delay, easing } = value as Record<string, unknown>;
  if (typeof from !== "object" || from === null || Array.isArray(from)) {
    throw new AnimateError(`${where} needs \`from\`, like animate={{ from: { opacity: 0 } }}.`);
  }
  for (const [key, number] of Object.entries(from)) {
    if (!FROM_KEYS.includes(key)) {
      throw new AnimateError(
        `${where}: \`${key}\` cannot be animated. Use ${FROM_KEYS.join(", ")}: only transform, opacity and filter move.`,
      );
    }
    if (typeof number !== "number" || !Number.isFinite(number)) {
      throw new AnimateError(`${where}: \`from.${key}\` must be a number.`);
    }
  }
  for (const [key, ms] of [
    ["duration", duration],
    ["delay", delay],
  ] as const) {
    if (ms !== undefined && !(typeof ms === "number" && Number.isFinite(ms) && ms >= 0)) {
      throw new AnimateError(`${where}: \`${key}\` must be a number of ms of 0 or more.`);
    }
  }
  if (easing !== undefined && !isEasing(easing)) {
    throw new AnimateError(`${where}: \`easing\` must be a CSS easing, like "ease-out".`);
  }
  return value as CustomAnimation;
}

function isEasing(value: unknown): boolean {
  if (typeof value !== "string" || value.trim() === "") return false;
  // Without CSS.supports (outside a browser) the browser checks it when the animation plays.
  return typeof CSS === "undefined" || typeof CSS.supports !== "function"
    ? true
    : CSS.supports("animation-timing-function", value);
}

/** The first frame of a custom animation; the final frame is the element's own styles. */
export function customFrames({ from }: CustomAnimation): Keyframe[] {
  const frame: Keyframe = { offset: 0 };
  if (from.opacity !== undefined) frame.opacity = from.opacity;
  const transform = [
    from.x !== undefined || from.y !== undefined
      ? `translate(${from.x ?? 0}px, ${from.y ?? 0}px)`
      : "",
    from.scale !== undefined ? `scale(${from.scale})` : "",
    from.rotate !== undefined ? `rotate(${from.rotate}deg)` : "",
  ].filter(Boolean);
  if (transform.length > 0) frame.transform = transform.join(" ");
  if (from.blur !== undefined) frame.filter = `blur(${from.blur}px)`;
  return [frame];
}
