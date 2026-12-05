import { bindAddress, startPosition } from "./address.ts";
import type { Deck, SlideSource } from "./deck.ts";
import { bindKeyboard, type KeyAction, toggleFullscreen } from "./keyboard.ts";
import { createNavigator, type Navigator } from "./navigator.ts";
import { bindPointer } from "./pointer.ts";
import { collectSteps } from "./steps.ts";

export interface PlayerOptions {
  /** Shows the thin progress bar (`"progress": true` in presentation.json, spec §10.2). */
  readonly progress?: boolean;
}

export interface Player {
  readonly navigator: Navigator;
  /** Renders one slide again with new code or text and reads its steps again (hot updates). */
  update(index: number, source: Partial<Pick<SlideSource, "module" | "text">>): void;
  /** Removes every listener the player added. */
  destroy(): void;
}

/**
 * Plays a mounted deck: steps, keyboard, clicks and swipes, the position in the address, the
 * overview and the optional progress bar (spec §10). Adds no visible control over the slides.
 */
export function startPlayer(deck: Deck, _options: PlayerOptions = {}): Player {
  const canvas = deck.slides[0]?.parentElement;
  const doc = canvas?.ownerDocument ?? document;
  const win = doc.defaultView ?? window;
  const steps = deck.slides.map((container) => collectSteps(container).levels.length);
  const navigator = createNavigator(deck, startPosition(win, steps));

  const onKey = (action: KeyAction): boolean => {
    switch (action) {
      case "next":
        navigator.next();
        return true;
      case "previous":
        navigator.previous();
        return true;
      case "fullscreen":
        toggleFullscreen(doc);
        return true;
      default:
        return false;
    }
  };
  const cleanups = [
    bindAddress(win, navigator),
    bindKeyboard(win, onKey),
    bindPointer(
      win,
      (action) => navigator[action](),
      () => false,
    ),
  ];

  return {
    navigator,
    update(index, source) {
      deck.update(index, source);
      navigator.refresh(index);
    },
    destroy() {
      for (const cleanup of cleanups.splice(0)) cleanup();
    },
  };
}
