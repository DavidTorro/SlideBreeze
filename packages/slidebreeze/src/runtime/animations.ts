/**
 * Animations of a playing deck (spec §11): follows the navigation events and plays, finishes or
 * drops animations through the engine.
 */
import type { Deck } from "./deck.ts";
import { playTarget } from "./effects.ts";
import { createMotion, type Motion } from "./motion.ts";
import type { NavigationEvent, Navigator } from "./navigator.ts";
import { planSlide, type Target } from "./plan.ts";
import { setRevealed } from "./steps.ts";

export interface Animations {
  readonly motion: Motion;
  /** Brings every slide to its final state at once (overview, and later `check` and the PDF). */
  finish(): void;
  /** Drops the animations of a slide that was rendered again (hot updates in `dev`). */
  refresh(slide: number): void;
  /** Stops following the navigation and drops every animation. */
  destroy(): void;
}

export function startAnimations(deck: Deck, navigator: Navigator): Animations {
  const win = deck.slides[0]?.ownerDocument.defaultView ?? window;
  const motion = createMotion(win);

  // Read lazily, and again after a slide is rendered again.
  const plans: (Target[] | undefined)[] = [];
  const planOf = (slide: number): Target[] => {
    plans[slide] ??= planSlide(deck.slides[slide] as HTMLElement);
    return plans[slide];
  };
  /** Plays what starts with `trigger` (0 = entering the slide, n = revealing step n). */
  const play = (slide: number, trigger: number): void => {
    const container = deck.slides[slide] as HTMLElement;
    for (const target of planOf(slide)) {
      if (target.trigger === trigger) playTarget(motion, target, container);
    }
  };

  const onEvent = (event: NavigationEvent): void => {
    // Fast navigation: whatever is still moving jumps to its end before anything new starts, so
    // animations never pile up. A slide that is left keeps nothing running.
    motion.finish();
    if (event.type === "step") {
      // Hiding a step is instant.
      if (event.revealed) play(event.slide, event.number);
    } else if (event.direction === "forward") {
      play(event.slide, 0);
    }
  };
  const off = navigator.on(onEvent);

  return {
    motion,
    finish: () => motion.finish(),
    refresh(slide) {
      const container = deck.slides[slide];
      if (container) motion.cancel(container);
      plans[slide] = undefined;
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
