/** Turns a planned animation into frames and plays it through the engine (spec §11). */
import { playCount } from "./count.ts";
import { customFrames } from "./custom.ts";
import { playDraw } from "./draw.ts";
import { type Motion, REDUCED_DURATION, REDUCED_FRAMES } from "./motion.ts";
import { readStagger, type Target } from "./plan.ts";
import { GROW_FRAMES, PRESET_FRAMES } from "./presets.ts";
import { playCode, playTypewriter, playWords } from "./text-effects.ts";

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
  const { element, animation } = target;
  const attribute = (name: string): string | null =>
    element.getAttribute(name) ?? target.source?.getAttribute(name) ?? null;
  const explicitDelay = attribute("data-animate-delay");
  const durationAttribute = attribute("data-animate-duration");
  const timing = durationAttribute === null ? {} : { duration: Number(durationAttribute) };
  const delay = target.delay + Number(explicitDelay ?? 0);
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
    const timed =
      durationAttribute === null
        ? motion
        : {
            ...motion,
            play: (el: Element, frames: Keyframe[], options: Parameters<Motion["play"]>[2]) =>
              motion.play(el, frames, { ...options, ...timing }),
          };
    playDraw(timed, element, { group, delay, stagger: readStagger(element) ?? 0 });
    return;
  }
  if (animation.preset === "count") {
    playCount(motion, element, { group, delay, ...context, ...timing });
    return;
  }
  if (animation.preset === "grow" || animation.preset === "grow-x") {
    motion.play(element, GROW_FRAMES[animation.preset], { group, delay, ...timing });
    return;
  }
  if (animation.preset === "split-words") {
    playWords(motion, element, { group, delay, ...timing });
    return;
  }
  if (animation.preset === "typewriter") {
    playTypewriter(motion, element, {
      group,
      delay: target.delay + Number(explicitDelay ?? 900),
      ...timing,
    });
    return;
  }
  if (animation.preset === "code-reveal") {
    playCode(motion, element, {
      group,
      delay: target.delay + Number(explicitDelay ?? 400),
      ...timing,
    });
    return;
  }
  if (animation.preset === "ken-burns") {
    const direction = element.getAttribute("data-animate-direction") ?? "zoom-in";
    const frames: Record<string, string[]> = {
      "zoom-in": ["scale(1.06)", "scale(1)"],
      "zoom-out": ["scale(1)", "scale(1.06)"],
      "pan-left": ["translateX(3%)", "translateX(0)"],
      "pan-right": ["translateX(-3%)", "translateX(0)"],
    };
    motion.play(
      element,
      (frames[direction] ?? frames["zoom-in"] ?? []).map((transform) => ({ transform })),
      {
        group,
        delay: target.delay + Number(explicitDelay ?? 200),
        duration: 2200,
        easing: "ease-out",
        ...timing,
      },
    );
    return;
  }
  motion.play(element, PRESET_FRAMES[animation.preset], {
    group,
    delay,
    ...(animation.preset === "pop"
      ? { duration: 600, easing: "cubic-bezier(.3, 1.6, .5, 1)" }
      : {}),
    ...timing,
  });
}
