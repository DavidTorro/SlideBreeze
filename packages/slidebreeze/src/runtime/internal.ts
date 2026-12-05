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
  type TextModule,
} from "./deck.ts";
export { groupSections, type Section } from "./sections.ts";
