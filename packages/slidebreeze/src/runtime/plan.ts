/**
 * What animates in a slide, and when (spec §11.1). Read once from the rendered DOM: `data-animate`,
 * `data-step` and `data-stagger`.
 */
import type { CustomAnimation } from "./custom.ts";
import { isPresetName, type PresetName } from "./presets.ts";

/** How an element appears: a named preset or a custom animation. */
export type AnimationSpec =
  | { readonly preset: PresetName; readonly custom?: undefined }
  | { readonly preset?: undefined; readonly custom: CustomAnimation };

export interface Target {
  readonly element: Element;
  /** Element that authored an inherited preset and its timing. */
  readonly source?: Element;
  readonly animation: AnimationSpec;
  /** The step number that starts it, or 0 when the slide is entered. */
  readonly trigger: number;
  /** Delay in ms after its trigger. */
  readonly delay: number;
}

/** A step without `animate` appears with this soft fade. */
export const STEP_ANIMATION: AnimationSpec = { preset: "fade" };

/** Reads an `animate` value written in the DOM; undefined when there is none or it is unknown. */
export function readAnimation(element: Element): AnimationSpec | undefined {
  const value = element.getAttribute("data-animate");
  if (value === null) return undefined;
  // Custom animations are checked when rendered and kept as JSON.
  if (value.startsWith("{")) return { custom: JSON.parse(value) as CustomAnimation };
  return isPresetName(value) ? { preset: value } : undefined;
}

/**
 * When an element starts: when its own step is revealed, or else the step that contains it (it can
 * only be seen from then on), or else when the slide is entered.
 */
export function triggerOf(element: Element, container: Element): number {
  const step = element.closest("[data-step]");
  return step && container.contains(step) ? Number(step.getAttribute("data-step")) : 0;
}

/** The `stagger={ms}` of an element, if it has one. */
export function readStagger(element: Element): number | undefined {
  const value = element.getAttribute("data-stagger");
  if (value === null) return undefined;
  const ms = Number(value);
  return Number.isFinite(ms) && ms >= 0 ? ms : undefined;
}

/**
 * Every animation of a slide, in document order (spec §11.1).
 *
 * `stagger={ms}` delays the direct children that appear together (when the slide is entered, or in
 * the same step): the first starts at once, the next `ms` later, and so on. When the staggered
 * element also has `animate`, that animation plays on each child instead of on the element, which
 * stays visible; a child with its own `animate` keeps it. A delay carries on to what is inside.
 */
export function planSlide(container: Element): Target[] {
  const targets: Target[] = [];
  const visit = (parent: Element, base: number): void => {
    const stagger = readStagger(parent);
    const parentAnimation = parent === container ? undefined : readAnimation(parent);
    // Group effects handle their own strokes, words or lines, preserving rich-text structure.
    const inherited =
      stagger !== undefined && !ownsChildren(parentAnimation) ? parentAnimation : undefined;
    // Position of each child among the staggered ones that start with the same trigger.
    const counters = new Map<number, number>();
    for (const child of parent.children) {
      const own = readAnimation(child);
      const forChildren = own !== undefined && !ownsChildren(own) && passesAnimation(child);
      const animation =
        own ?? inherited ?? (child.hasAttribute("data-step") ? STEP_ANIMATION : undefined);
      const trigger = triggerOf(child, container);
      let delay = base;
      if (stagger !== undefined && animation) {
        const index = counters.get(trigger) ?? 0;
        counters.set(trigger, index + 1);
        delay += index * stagger;
      }
      if (animation && !forChildren)
        targets.push({
          element: child,
          animation,
          trigger,
          delay,
          ...(own === undefined && inherited ? { source: parent } : {}),
        });
      visit(child, delay);
    }
  };
  visit(container, 0);
  return targets;
}

/** These presets animate the contents themselves instead of handing the preset to children. */
const ownsChildren = (animation: AnimationSpec | undefined): boolean =>
  ["draw", "split-words", "code-reveal", "typewriter"].includes(animation?.preset ?? "");

/** Other presets with `stagger` hand their animation to direct children. */
const passesAnimation = (element: Element): boolean =>
  readStagger(element) !== undefined && element.children.length > 0;
