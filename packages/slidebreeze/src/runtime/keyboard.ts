/**
 * Keyboard controls (spec §10.2). Space chooses only in the overview; Home and End are left alone, and so is any key
 * pressed with Ctrl, Cmd or Alt, so the browser keeps its own shortcuts.
 */

export type KeyAction =
  | "next"
  | "previous"
  | "fullscreen"
  | "overview"
  | "close"
  | "up"
  | "down"
  | "enter"
  | "theme";

const KEYS: Readonly<Record<string, KeyAction>> = {
  ArrowRight: "next",
  PageDown: "next",
  ArrowLeft: "previous",
  PageUp: "previous",
  f: "fullscreen",
  F: "fullscreen",
  h: "overview",
  H: "overview",
  Escape: "close",
  ArrowUp: "up",
  ArrowDown: "down",
  Enter: "enter",
  " ": "enter",
  t: "theme",
  T: "theme",
};

/** Where typing happens: keys pressed there never navigate. */
const TEXT_FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

const isTextField = (target: EventTarget | null): boolean =>
  target !== null && "closest" in target && (target as Element).closest(TEXT_FIELD) !== null;

/**
 * Calls `handle` with the action of each key press. `handle` returns whether it did something; only
 * then is the browser's own handling of the key stopped. Returns a function that stops listening.
 */
export function bindKeyboard(win: Window, handle: (action: KeyAction) => boolean): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTextField(event.target)) return;
    const action = KEYS[event.key];
    if (action && handle(action)) event.preventDefault();
  };
  win.addEventListener("keydown", onKeyDown);
  return () => win.removeEventListener("keydown", onKeyDown);
}

/** Enters or leaves fullscreen. If the browser refuses or has no fullscreen, nothing happens. */
export function toggleFullscreen(doc: Document): void {
  try {
    const result = doc.fullscreenElement
      ? doc.exitFullscreen?.()
      : doc.documentElement.requestFullscreen?.();
    result?.catch(() => {});
  } catch {
    // Some browsers throw instead of rejecting; either way the presentation carries on.
  }
}
