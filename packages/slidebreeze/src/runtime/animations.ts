/**
 * Animations of a playing deck (spec §11): follows the navigation events and plays, finishes or
 * drops animations through the engine.
 */
import type { Deck } from "./deck.ts";
import { createMotion, type Motion } from "./motion.ts";
import type { NavigationEvent, Navigator } from "./navigator.ts";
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

  const onEvent = (_event: NavigationEvent): void => {
    // Fast navigation: whatever is still moving jumps to its end before anything new starts, so
    // animations never pile up. A slide that is left keeps nothing running.
    motion.finish();
  };
  const off = navigator.on(onEvent);

  return {
    motion,
    finish: () => motion.finish(),
    refresh(slide) {
      const container = deck.slides[slide];
      if (container) motion.cancel(container);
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
