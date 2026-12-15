import type { Deck } from "./deck.ts";
import {
  clampPosition,
  nextPosition,
  type Position,
  previousPosition,
  samePosition,
} from "./navigation.ts";
import { applySteps, collectSteps, type SlideSteps, stepElements } from "./steps.ts";

/** How a slide was entered: by "next", by "previous", or straight to a position. */
export type Direction = "forward" | "backward" | "jump";

/** A slide became the visible one. Its steps are already in their final state for `step`. */
export interface SlideEvent {
  readonly type: "slide";
  readonly slide: number;
  /** Revealed steps after the change: 0 going forward, the slide complete going backward. */
  readonly step: number;
  readonly direction: Direction;
  /** Where the presentation was before. */
  readonly from: Position;
  /** The slide's container (`data-slide`). */
  readonly container: HTMLElement;
}

/** One step of the visible slide was revealed or hidden. */
export interface StepEvent {
  readonly type: "step";
  readonly slide: number;
  /** Revealed steps after the change. */
  readonly step: number;
  /** The `step={n}` number of the elements that changed. */
  readonly number: number;
  readonly revealed: boolean;
  readonly direction: "forward" | "backward";
  readonly elements: readonly HTMLElement[];
}

/** What the runtime announces on every change, for the animations (spec §11.3). */
export type NavigationEvent = SlideEvent | StepEvent;
export type NavigationListener = (event: NavigationEvent) => void;

export interface Navigator {
  readonly position: Position;
  /** How many steps each slide has. */
  readonly steps: readonly number[];
  /** Reveals the next step or enters the next slide. Does nothing at the very end. */
  next(): void;
  /** Hides the last revealed step or goes back to the previous slide complete. */
  previous(): void;
  /** Goes straight to a position, shown in its final state. Invalid positions are clamped. */
  go(position: Position): void;
  /** Calls `listener` after every change; returns a function that stops it. */
  on(listener: NavigationListener): () => void;
  /** Reads the steps of a slide again after it was rendered again (hot updates in `dev`). */
  refresh(slide: number): void;
}

/**
 * Moves through the slides and steps of a deck (spec §10.1). Every call changes the DOM at once, so
 * fast presses never queue up; the animations follow the events and skip to their end.
 * The start position is shown in its final state without an event.
 */
export function createNavigator(
  deck: Deck,
  start: Position = { slide: 0, step: 0 },
  options: { sectionBreak?: "pause" | undefined } = {},
): Navigator {
  const slideSteps: SlideSteps[] = deck.slides.map((container) => collectSteps(container));
  const counts = (): number[] => slideSteps.map((steps) => steps.levels.length);
  const listeners = new Set<NavigationListener>();
  const emit = (event: NavigationEvent): void => {
    for (const listener of [...listeners]) listener(event);
  };

  let position = clampPosition(start, counts());
  slideSteps.forEach((steps, index) => {
    applySteps(steps, index === position.slide ? position.step : 0);
  });
  deck.show(position.slide);

  let pending: string | undefined;
  const sectionAt = (slide: number) =>
    deck.sections.find((section) => section.slides.includes(slide));
  const enter = (target: Position, direction: Direction): void => {
    pending = undefined;
    const from = position;
    position = target;
    applySteps(slideSteps[target.slide] as SlideSteps, target.step);
    deck.show(target.slide);
    emit({
      type: "slide",
      slide: target.slide,
      step: target.step,
      direction,
      from,
      container: deck.slides[target.slide] as HTMLElement,
    });
  };

  const move = (target: Position, direction: "forward" | "backward"): void => {
    if (samePosition(target, position)) {
      pending = undefined;
      return;
    }
    if (target.slide !== position.slide) {
      if (
        options.sectionBreak === "pause" &&
        sectionAt(target.slide) !== sectionAt(position.slide)
      ) {
        const boundary = `${position.slide}:${target.slide}`;
        if (pending !== boundary) {
          pending = boundary;
          return;
        }
      }
      enter(target, direction);
      return;
    }
    pending = undefined;
    const steps = slideSteps[target.slide] as SlideSteps;
    const level = direction === "forward" ? position.step : target.step;
    position = target;
    applySteps(steps, target.step);
    emit({
      type: "step",
      slide: target.slide,
      step: target.step,
      number: steps.levels[level] as number,
      revealed: direction === "forward",
      direction,
      elements: stepElements(steps, level),
    });
  };

  return {
    get position() {
      return position;
    },
    get steps() {
      return counts();
    },
    next: () => move(nextPosition(position, counts()), "forward"),
    previous: () => move(previousPosition(position, counts()), "backward"),
    go(target) {
      pending = undefined;
      const clamped = clampPosition(target, counts());
      if (!samePosition(clamped, position)) enter(clamped, "jump");
    },
    on(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refresh(slide) {
      const steps = collectSteps(deck.slides[slide] as HTMLElement);
      slideSteps[slide] = steps;
      if (slide === position.slide) position = clampPosition(position, counts());
      applySteps(steps, slide === position.slide ? position.step : 0);
    },
  };
}
