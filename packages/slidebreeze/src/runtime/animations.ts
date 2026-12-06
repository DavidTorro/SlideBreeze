/**
 * Animations of a playing deck (spec §11): follows the navigation events and plays, finishes or
 * drops animations through the engine.
 */

import { prepareCount } from "./count.ts";
import type { Deck } from "./deck.ts";
import { type EffectContext, playTarget } from "./effects.ts";
import { createMotion, type Motion } from "./motion.ts";
import type { NavigationEvent, Navigator } from "./navigator.ts";
import { planSlide, type Target } from "./plan.ts";
import { setRevealed } from "./steps.ts";
import { playTransition, type Transition } from "./transitions.ts";

export interface Animations {
  readonly motion: Motion;
  /** Brings every slide to its final state at once (overview, and later `check` and the PDF). */
  finish(): void;
  /** Drops the animations of a slide and reads it again after it was rendered again (`dev`). */
  refresh(slide: number): void;
  /** Stops following the navigation and drops every animation. */
  destroy(): void;
}

export interface AnimationOptions {
  /** Warn in the console about values that cannot be animated, such as a `count` (in `dev`). */
  readonly dev?: boolean;
  /** The transition into each slide (its own, or the presentation's). `fade` when missing. */
  readonly transitions?: readonly Transition[];
  /**
   * Plays the entrance of the slide the presentation opens on. True when it opens without a
   * position in the address; with one, that position appears in its final state (spec §10.2).
   */
  readonly animateStart?: boolean;
}

export function startAnimations(
  deck: Deck,
  navigator: Navigator,
  options: AnimationOptions = {},
): Animations {
  const win = deck.slides[0]?.ownerDocument.defaultView ?? window;
  const motion = createMotion(win);
  const context: EffectContext = { lang: deck.lang, warn: options.dev ?? false };

  /** Reads what animates in a slide and prepares it, so its final state already looks right. */
  const planFor = (slide: number): Target[] => {
    const plan = planSlide(deck.slides[slide] as HTMLElement);
    for (const target of plan)
      if (target.animation.preset === "count") prepareCount(target.element);
    return plan;
  };
  const plans = deck.slides.map((_, slide) => planFor(slide));
  const planOf = (slide: number): Target[] => plans[slide] ?? [];
  /** Plays what starts with `trigger` (0 = entering the slide, n = revealing step n). */
  const play = (slide: number, trigger: number): void => {
    const container = deck.slides[slide] as HTMLElement;
    for (const target of planOf(slide)) {
      if (target.trigger === trigger) playTarget(motion, target, container, context);
    }
  };

  const onEvent = (event: NavigationEvent): void => {
    // Fast navigation: whatever is still moving jumps to its end before anything new starts, so
    // animations never pile up. A slide that is left keeps nothing running.
    motion.finish();
    if (event.type === "step") {
      // Hiding a step is instant.
      if (event.revealed) play(event.slide, event.number);
      return;
    }
    const left = event.from.slide;
    playTransition(motion, deck.slides[left] as HTMLElement, event.container, {
      transition: options.transitions?.[event.slide] ?? "fade",
      forward: event.direction === "backward" ? false : event.slide > left,
      reduced: motion.reduced,
      stillLeft: () => deck.current !== left,
    });
    // Going back, or jumping to a step past 0, shows the slide in its final state; entering it from
    // the start (forward, or a jump such as a click in the overview) plays its entrance.
    if (event.step === 0 && event.direction !== "backward") play(event.slide, 0);
  };
  const off = navigator.on(onEvent);
  if (options.animateStart && navigator.position.step === 0) play(navigator.position.slide, 0);

  return {
    motion,
    finish: () => motion.finish(),
    refresh(slide) {
      const container = deck.slides[slide];
      if (container) motion.cancel(container);
      plans[slide] = planFor(slide);
    },
    destroy() {
      off();
      motion.cancel();
    },
  };
}

/**
 * The final state of a slide, still: a copy with every step revealed and nothing animated or
 * playing. Used for the overview's thumbnails; call `finish()` first so nothing is caught mid-way.
 */
export function finalState(container: HTMLElement): HTMLElement {
  const clone = container.cloneNode(true) as HTMLElement;
  clone.hidden = false;
  for (const element of clone.querySelectorAll<HTMLElement>("[data-step]")) {
    setRevealed(element, true);
  }
  for (const media of clone.querySelectorAll("video, audio")) media.removeAttribute("autoplay");
  return clone;
}
