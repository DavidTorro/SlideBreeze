/** Turns a planned animation into frames and plays it through the engine (spec §11). */
import type { Motion } from "./motion.ts";
import type { Target } from "./plan.ts";
import { PRESET_FRAMES } from "./presets.ts";

export function playTarget(motion: Motion, target: Target, group: Element): void {
  const { element, animation, delay } = target;
  motion.play(element, PRESET_FRAMES[animation.preset], { group, delay });
}
