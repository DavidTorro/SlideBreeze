/**
 * Transitions between slides (spec §11.1, level 2): `none`, `fade` (the default), `slide` and
 * `zoom`, set for the whole presentation and per slide. The slide being entered decides; `slide`
 * runs the other way when going back. Both slides are visible while it runs, and only `transform`
 * and `opacity` move.
 */
import { type Motion, REDUCED_DURATION } from "./motion.ts";

export const TRANSITIONS = ["none", "fade", "slide", "zoom"] as const;
export type Transition = (typeof TRANSITIONS)[number];

export interface TransitionFrames {
  /** The slide being entered: from these frames to its own styles. */
  readonly entering: Keyframe[];
  /** The slide being left: from its own styles to these frames. */
  readonly leaving: Keyframe[];
}

/** The frames of a transition, or undefined for `none`. */
export function transitionFrames(
  transition: Transition,
  forward: boolean,
): TransitionFrames | undefined {
  switch (transition) {
    case "none":
      return undefined;
    case "fade":
      return { entering: [{ offset: 0, opacity: 0 }], leaving: [{ offset: 1, opacity: 0 }] };
    case "slide": {
      const side = forward ? 1 : -1;
      return {
        entering: [{ offset: 0, transform: `translateX(${side * 100}%)` }],
        leaving: [{ offset: 1, transform: `translateX(${-side * 100}%)` }],
      };
    }
    case "zoom":
      return {
        entering: [{ offset: 0, opacity: 0, transform: "scale(0.92)" }],
        leaving: [{ offset: 1, opacity: 0, transform: "scale(1.08)" }],
      };
  }
}

export interface TransitionOptions {
  readonly transition: Transition;
  readonly forward: boolean;
  /** Reduced motion: any transition but `none` becomes a short cross-fade. */
  readonly reduced?: boolean;
  /** Whether the slide being left should be hidden when the transition ends. */
  readonly stillLeft: () => boolean;
}

/**
 * Plays a transition from `leaving` to `entering`, which the deck has already shown. The slide being
 * left stays visible on top of nothing else until the transition ends, then it is hidden again.
 */
export function playTransition(
  motion: Motion,
  leaving: HTMLElement,
  entering: HTMLElement,
  options: TransitionOptions,
): void {
  const reduced = options.reduced === true && options.transition !== "none";
  const frames = transitionFrames(reduced ? "fade" : options.transition, options.forward);
  if (!frames || leaving === entering) return;
  const duration = reduced ? { duration: REDUCED_DURATION } : {};

  // The slide being entered is drawn above the one being left, whatever their order.
  entering.style.setProperty("z-index", "1");
  motion.play(entering, frames.entering, {
    group: entering,
    ...duration,
    onEnd: () => entering.style.removeProperty("z-index"),
  });

  leaving.hidden = false;
  leaving.setAttribute("inert", "");
  let animation: Animation | undefined;
  animation = motion.play(leaving, frames.leaving, {
    group: leaving,
    ...duration,
    // It keeps its last frame until it is hidden, so it never flashes back at the very end.
    fill: "forwards",
    onEnd: () => {
      leaving.removeAttribute("inert");
      if (options.stillLeft()) leaving.hidden = true;
      animation?.cancel();
    },
  });
}
