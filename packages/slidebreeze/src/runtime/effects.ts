/** Turns a planned animation into frames and plays it through the engine (spec §11). */
import { playCount } from "./count.ts";
import { customFrames } from "./custom.ts";
import { playDraw } from "./draw.ts";
import { type Motion, REDUCED_DURATION, REDUCED_FRAMES } from "./motion.ts";
import { readStagger, type Target } from "./plan.ts";
import { GROW_FRAMES, PRESET_FRAMES } from "./presets.ts";

export interface EffectContext {
  /** The presentation's language, for `count`. */
  readonly lang: string;
  /** Warn in the console about values that cannot be animated (in `dev`). */
  readonly warn: boolean;
}

export function playTarget(
  motion: Motion,
  target: Target,
  group: Element,
  context: EffectContext,
): void {
  const { element, animation, delay } = target;
  if (motion.reduced) {
    // Reduced motion (spec §18): every animation becomes a short fade, and draw, count and grow
    // show their final state straight away.
    motion.play(element, REDUCED_FRAMES, {
      group,
      delay: delay + (animation.custom?.delay ?? 0),
      duration: REDUCED_DURATION,
    });
    return;
  }
  if (animation.custom) {
    const { duration, easing } = animation.custom;
    motion.play(element, customFrames(animation.custom), {
      group,
      delay: delay + (animation.custom.delay ?? 0),
      ...(duration === undefined ? {} : { duration }),
      ...(easing === undefined ? {} : { easing }),
    });
    return;
  }
  if (animation.preset === "draw") {
    playDraw(motion, element, { group, delay, stagger: readStagger(element) ?? 0 });
    return;
  }
  if (animation.preset === "count") {
    playCount(motion, element, { group, delay, ...context });
    return;
  }
  if (animation.preset === "grow" || animation.preset === "grow-x") {
    motion.play(element, GROW_FRAMES[animation.preset], { group, delay });
    return;
  }
  motion.play(element, PRESET_FRAMES[animation.preset], { group, delay });
}
