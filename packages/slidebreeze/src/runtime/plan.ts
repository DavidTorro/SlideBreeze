/**
 * What animates in a slide, and when (spec §11.1). Read once from the rendered DOM: `data-animate`,
 * `data-step` and `data-stagger`.
 */
import { isPresetName, type PresetName } from "./presets.ts";

/** How an element appears. */
export interface AnimationSpec {
  readonly preset: PresetName;
}

export interface Target {
  readonly element: Element;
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

/** Every animation of a slide, in document order. */
export function planSlide(container: Element): Target[] {
  const targets: Target[] = [];
  for (const element of container.querySelectorAll("[data-animate], [data-step]")) {
    const animation =
      readAnimation(element) ?? (element.hasAttribute("data-step") ? STEP_ANIMATION : undefined);
    if (!animation) continue;
    targets.push({ element, animation, trigger: triggerOf(element, container), delay: 0 });
  }
  return targets;
}
