import { bindAddress, parseAddress, startPosition } from "./address.ts";
import { type Animations, startAnimations } from "./animations.ts";
import type { Deck, SlideSource } from "./deck.ts";
import { bindKeyboard, type KeyAction, toggleFullscreen } from "./keyboard.ts";
import { createNavigator, type Navigator } from "./navigator.ts";
import { createOverview } from "./overview.ts";
import { bindPointer } from "./pointer.ts";
import { bindPrint, createPrintMode, type PrintMode } from "./print.ts";
import { createProgressBar, createSectionProgress } from "./progress.ts";
import { collectSteps } from "./steps.ts";
import { createThemeToggle } from "./theme-toggle.ts";
import type { Transition } from "./transitions.ts";

export interface PlayerOptions {
  readonly index?: boolean;
  readonly toggle?: boolean;
  readonly themeKey?: string;
  readonly showSectionProgress?: boolean;
  readonly sectionBreak?: "pause";
  /** Shows the thin progress bar (`"progress": true` in presentation.json, spec §10.2). */
  readonly progress?: boolean;
  /** Running in `dev`: warns about values that cannot be animated. */
  readonly dev?: boolean;
  /** The transition into each slide (spec §11.1), in presentation order. */
  readonly transitions?: readonly Transition[];
}

export interface Player {
  readonly navigator: Navigator;
  readonly animations: Animations;
  /** Print mode (spec §15): followed on Ctrl+P and offered to `slidebreeze pdf`. */
  readonly print: PrintMode;
  /** Renders one slide again with new code, text or a load error and reads its steps again. */
  update(index: number, source: Partial<Pick<SlideSource, "module" | "text" | "error">>): void;
  /** Removes every listener the player added. */
  destroy(): void;
}

/**
 * Plays a mounted deck: steps, keyboard, clicks and swipes, the position in the address, the
 * overview, the optional progress bar (spec §10) and printing (§15). Adds no visible control over
 * the slides.
 */
export function startPlayer(deck: Deck, options: PlayerOptions = {}): Player {
  const canvas = deck.slides[0]?.parentElement;
  const doc = canvas?.ownerDocument ?? document;
  const win = doc.defaultView ?? window;
  const steps = deck.slides.map((container) => collectSteps(container).levels.length);
  const navigator = createNavigator(deck, startPosition(win, steps), {
    sectionBreak: options.sectionBreak,
  });

  const animations = startAnimations(deck, navigator, {
    dev: options.dev ?? false,
    animateStart: parseAddress(win.location.hash) === null,
    ...(options.transitions ? { transitions: options.transitions } : {}),
  });
  const overview = createOverview(deck, navigator, animations.finish);
  const print = createPrintMode(deck, animations.finish);
  const theme = options.toggle && canvas ? createThemeToggle(canvas, options.themeKey) : undefined;

  const onKey = (action: KeyAction): boolean => {
    switch (action) {
      case "next":
        if (!overview.move("right")) navigator.next();
        return true;
      case "previous":
        if (!overview.move("left")) navigator.previous();
        return true;
      case "up":
        return overview.move("up");
      case "down":
        return overview.move("down");
      case "enter":
        return overview.choose();
      case "theme":
        if (!theme) return false;
        theme.toggle();
        return true;
      case "overview":
        if (options.index === false) return false;
        if (overview.isOpen) overview.close();
        else overview.open();
        return true;
      case "close":
        if (!overview.isOpen) return false;
        overview.close();
        return true;
      case "fullscreen":
        toggleFullscreen(doc);
        return true;
    }
  };
  const cleanups = [
    bindAddress(win, navigator),
    bindKeyboard(win, onKey),
    bindPointer(
      win,
      (action) => navigator[action](),
      () => overview.isOpen,
    ),
    bindPrint(win, print),
    () => overview.close(),
    () => theme?.destroy(),
    () => animations.destroy(),
  ];
  if (options.showSectionProgress && canvas)
    cleanups.push(createSectionProgress(canvas, navigator, deck.sections));
  if (options.progress && canvas) {
    cleanups.push(createProgressBar(canvas, navigator, deck.slides.length));
  }

  return {
    navigator,
    animations,
    print,
    update(index, source) {
      deck.update(index, source);
      navigator.refresh(index);
      animations.refresh(index);
    },
    destroy() {
      for (const cleanup of cleanups.splice(0)) cleanup();
    },
  };
}
