/**
 * Pure navigation state (spec §10.1): where the presentation is and where "next" and "previous"
 * lead. No DOM here, so every rule can be tested on its own.
 */

/** A place in the presentation: a slide (from 0) and how many of its steps are revealed. */
export interface Position {
  readonly slide: number;
  /** Revealed steps: 0 = none, the slide's step count = the slide complete. */
  readonly step: number;
}

/** A valid `step={n}` value: a whole number above 0. */
export const isStepNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value > 0;

/**
 * The steps of a slide: its distinct step numbers, in order. `step={1}`, `step={3}` and `step={3}`
 * make two steps, 1 and 3; gaps between numbers do not count.
 */
export function stepLevels(values: Iterable<number>): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}

/**
 * Moves a position that does not exist to the nearest one that does: past the last slide → the last
 * slide, more steps than the slide has → the slide complete. Anything that is not a number → 0.
 */
export function clampPosition(position: Position, steps: readonly number[]): Position {
  const slide = clampInt(position.slide, steps.length - 1);
  return { slide, step: clampInt(position.step, steps[slide] ?? 0) };
}

/** Reveals the next step; with none left, enters the next slide with no step revealed. */
export function nextPosition(position: Position, steps: readonly number[]): Position {
  const { slide, step } = clampPosition(position, steps);
  if (step < (steps[slide] ?? 0)) return { slide, step: step + 1 };
  if (slide < steps.length - 1) return { slide: slide + 1, step: 0 };
  return { slide, step };
}

/** Hides the last revealed step; with none revealed, goes back to the previous slide complete. */
export function previousPosition(position: Position, steps: readonly number[]): Position {
  const { slide, step } = clampPosition(position, steps);
  if (step > 0) return { slide, step: step - 1 };
  if (slide > 0) return { slide: slide - 1, step: steps[slide - 1] ?? 0 };
  return { slide, step };
}

export const samePosition = (a: Position, b: Position): boolean =>
  a.slide === b.slide && a.step === b.step;

function clampInt(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(Math.trunc(value), Math.max(0, max)));
}
