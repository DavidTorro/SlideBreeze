/**
 * Clicks and swipes (spec §10.2): a click on the right half of the window goes forward and on the
 * left half goes back; swiping left goes forward and swiping right goes back.
 */

export type PointerAction = "next" | "previous";

/** Elements that do something on their own when clicked: clicks on them (or inside) never navigate. */
const INTERACTIVE = [
  "a[href]",
  "area[href]",
  "button",
  "input",
  "select",
  "textarea",
  "label",
  "video",
  "audio",
  "summary",
  "iframe",
  "object",
  "embed",
  '[contenteditable]:not([contenteditable="false"])',
  '[role="button"]',
  '[role="link"]',
].join(", ");

/** The smallest swipe that navigates, in CSS pixels of the window (not of the scaled canvas). */
export const SWIPE_DISTANCE = 50;

const isInteractive = (target: EventTarget | null): boolean =>
  target !== null && "closest" in target && (target as Element).closest(INTERACTIVE) !== null;

/** True right after a text selection ends: the click that finishes it must not navigate. */
const isSelecting = (win: Window): boolean => {
  const selection = win.getSelection();
  return selection !== null && !selection.isCollapsed && selection.toString().trim() !== "";
};

interface Point {
  readonly clientX: number;
  readonly clientY: number;
}

/**
 * Calls `handle` for each navigating click or swipe in the window, except while `blocked()` says
 * so (the overview is open). Returns a function that stops listening.
 */
export function bindPointer(
  win: Window,
  handle: (action: PointerAction) => void,
  blocked: () => boolean,
): () => void {
  const onClick = (event: MouseEvent): void => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (blocked() || isInteractive(event.target) || isSelecting(win)) return;
    handle(event.clientX < win.innerWidth / 2 ? "previous" : "next");
  };

  let start: Point | undefined;
  const onTouchStart = (event: TouchEvent): void => {
    const touch = event.touches.length === 1 ? event.touches[0] : undefined;
    start =
      touch && !isInteractive(event.target)
        ? { clientX: touch.clientX, clientY: touch.clientY }
        : undefined;
  };
  const onTouchEnd = (event: TouchEvent): void => {
    const from = start;
    start = undefined;
    const to = event.changedTouches[0];
    if (!from || !to || event.touches.length > 0 || blocked()) return;
    const dx = to.clientX - from.clientX;
    const dy = to.clientY - from.clientY;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) <= Math.abs(dy)) return;
    handle(dx < 0 ? "next" : "previous");
  };
  const onTouchCancel = (): void => {
    start = undefined;
  };

  const options = { passive: true } as const;
  win.addEventListener("click", onClick);
  win.addEventListener("touchstart", onTouchStart, options);
  win.addEventListener("touchend", onTouchEnd, options);
  win.addEventListener("touchcancel", onTouchCancel, options);
  return () => {
    win.removeEventListener("click", onClick);
    win.removeEventListener("touchstart", onTouchStart);
    win.removeEventListener("touchend", onTouchEnd);
    win.removeEventListener("touchcancel", onTouchCancel);
  };
}
