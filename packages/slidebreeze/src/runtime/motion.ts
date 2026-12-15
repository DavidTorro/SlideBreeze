/**
 * The animation engine (spec §11.3), on top of the Web Animations API. Every animation of the
 * presentation goes through here, so one call can make all of them jump to their end when someone
 * navigates fast, or drop the ones of a slide that is left.
 *
 * Animations never leave styles behind: they run with `fill: "backwards"` (an element waiting for
 * its delay already shows its first frame, so nothing flashes in its final state) and, once they end,
 * the element is exactly as the slide designed it.
 */

/** Default length of an animation, in ms: short and sober. */
export const DURATION = 500;
/** The one easing curve of the framework: a soft ease-out (cubic). */
export const EASING = "cubic-bezier(0.33, 1, 0.68, 1)";
/** Length of the short fade that replaces every animation with reduced motion (spec §18). */
export const REDUCED_DURATION = 200;
/** That fade: opacity only, from 0 to the element's own. */
export const REDUCED_FRAMES: Keyframe[] = [{ offset: 0, opacity: 0 }];

export interface PlayOptions {
  /** The slide container the animation belongs to, so a slide's animations can be dropped. */
  readonly group: Element;
  readonly duration?: number;
  readonly delay?: number;
  readonly easing?: string;
  /** Finite repeats for managed effects such as the typewriter cursor. */
  readonly iterations?: number;
  /** `"backwards"` by default; `"forwards"` keeps the last frame until the animation is cancelled. */
  readonly fill?: "backwards" | "forwards";
  /** Runs once when the animation ends: on its own, finished early or cancelled. */
  readonly onEnd?: () => void;
}

export interface Motion {
  /** Starts an animation. Without Web Animations support the element just stays in its final state. */
  play(element: Element, keyframes: Keyframe[], options: PlayOptions): Animation | undefined;
  /** Makes every running animation (or those of one slide) jump to its end at once. */
  finish(group?: Element): void;
  /** Stops every running animation (or those of one slide); the elements keep their final state. */
  cancel(group?: Element): void;
  /** How many animations are running. */
  readonly running: number;
  /** Whether the person asked for reduced motion (`prefers-reduced-motion: reduce`). */
  readonly reduced: boolean;
}

interface Entry {
  readonly animation: Animation;
  readonly group: Element;
  readonly onEnd: (() => void) | undefined;
}

export function createMotion(win: Window): Motion {
  const entries = new Set<Entry>();
  const query = win.matchMedia?.("(prefers-reduced-motion: reduce)");

  const end = (entry: Entry): void => {
    if (!entries.delete(entry)) return;
    entry.onEnd?.();
  };
  const each = (group: Element | undefined, action: (entry: Entry) => void): void => {
    for (const entry of [...entries]) if (!group || entry.group === group) action(entry);
  };

  return {
    play(element, keyframes, options) {
      if (typeof element.animate !== "function") {
        options.onEnd?.();
        return undefined;
      }
      const animation = element.animate(keyframes, {
        duration: options.duration ?? DURATION,
        delay: options.delay ?? 0,
        easing: options.easing ?? EASING,
        ...(options.iterations === undefined ? {} : { iterations: options.iterations }),
        fill: options.fill === "forwards" ? "both" : "backwards",
      });
      const entry: Entry = { animation, group: options.group, onEnd: options.onEnd };
      entries.add(entry);
      animation.addEventListener("finish", () => end(entry));
      animation.addEventListener("cancel", () => end(entry));
      // Cancelling rejects `finished`; nobody waits on it, so keep that from surfacing as an error.
      animation.finished?.catch(() => {});
      return animation;
    },
    finish(group) {
      each(group, (entry) => {
        try {
          entry.animation.finish();
        } catch {
          // Only infinite or paused-at-zero-rate animations refuse to finish; drop them instead.
          entry.animation.cancel();
        }
        end(entry);
      });
    },
    cancel(group) {
      each(group, (entry) => {
        entry.animation.cancel();
        end(entry);
      });
    },
    get running() {
      return entries.size;
    },
    get reduced() {
      return query?.matches ?? false;
    },
  };
}
