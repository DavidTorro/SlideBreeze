/** Turns a planned animation into frames and plays it through the engine (spec §11). */
import { customFrames } from "./custom.ts";
import { playDraw } from "./draw.ts";
import type { Motion } from "./motion.ts";
import { readStagger, type Target } from "./plan.ts";
import { PRESET_FRAMES } from "./presets.ts";

export function playTarget(motion: Motion, target: Target, group: Element): void {
  const { element, animation, delay } = target;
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
  motion.play(element, PRESET_FRAMES[animation.preset], { group, delay });
}
