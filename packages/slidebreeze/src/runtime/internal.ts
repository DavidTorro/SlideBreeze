/**
 * Runtime pieces used by code that SlideBreeze generates (the dev entry, later the build).
 * Not meant to be imported from slides.
 */
export { createStage, type Stage, type StageOptions } from "./canvas.ts";
export {
  createDeck,
  type Deck,
  type DeckOptions,
  type DeckSlide,
  mountSlide,
  type SlideSource,
  showError,
  type TextModule,
} from "./deck.ts";
export type { Position } from "./navigation.ts";
export {
  createNavigator,
  type Direction,
  type NavigationEvent,
  type NavigationListener,
  type Navigator,
  type SlideEvent,
  type StepEvent,
} from "./navigator.ts";
export { type Player, type PlayerOptions, startPlayer } from "./player.ts";
export {
  PRINT_BRIDGE,
  type PrintBridge,
  type PrintMode,
  type PrintOptions,
  type PrintPage,
} from "./print.ts";
export { groupSections, type Section } from "./sections.ts";
