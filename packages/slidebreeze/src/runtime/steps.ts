import { stepLevels } from "./navigation.ts";

/** The steps of one mounted slide (spec §10.1). */
export interface SlideSteps {
  /** Its distinct step numbers, in order: `levels.length` is how many steps the slide has. */
  readonly levels: readonly number[];
  /** The elements of each step number, in document order. */
  readonly elements: ReadonlyMap<number, readonly HTMLElement[]>;
}

/** Finds the elements with `step={n}` (rendered as `data-step="n"`) inside a slide container. */
export function collectSteps(container: Element): SlideSteps {
  const elements = new Map<number, HTMLElement[]>();
  for (const element of container.querySelectorAll<HTMLElement>("[data-step]")) {
    const number = Number(element.dataset.step);
    const group = elements.get(number);
    if (group) group.push(element);
    else elements.set(number, [element]);
  }
  return { levels: stepLevels(elements.keys()), elements };
}

/** The elements of the step at `level` (0-based) of a slide. */
export const stepElements = (steps: SlideSteps, level: number): readonly HTMLElement[] =>
  steps.elements.get(steps.levels[level] ?? Number.NaN) ?? [];

/**
 * Shows the first `revealed` steps of a slide and hides the rest. A hidden step keeps its place
 * (`visibility: hidden`), so revealing it moves nothing else on the slide. A step inside a hidden
 * step stays hidden with it.
 */
export function applySteps(steps: SlideSteps, revealed: number): void {
  steps.levels.forEach((number, level) => {
    for (const element of steps.elements.get(number) ?? []) setRevealed(element, level < revealed);
  });
}

export function setRevealed(element: HTMLElement, revealed: boolean): void {
  if (revealed) element.style.removeProperty("visibility");
  else element.style.setProperty("visibility", "hidden");
}
