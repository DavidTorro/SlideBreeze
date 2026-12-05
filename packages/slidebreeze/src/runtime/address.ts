/**
 * The position in the address (spec §10.2): `#/3/2` is slide 3 with 2 steps revealed, and `#/3` is
 * the same as `#/3/0`. It survives a reload and works when the file is opened offline.
 */
import { clampPosition, type Position, samePosition } from "./navigation.ts";
import type { Navigator } from "./navigator.ts";

const ADDRESS = /^#\/(\d+)(?:\/(\d+))?\/?$/;

/** Reads `#/<slide from 1>/<revealed steps>`; anything else is not a position (null). */
export function parseAddress(hash: string): Position | null {
  const match = ADDRESS.exec(hash);
  if (!match) return null;
  return { slide: Number(match[1]) - 1, step: Number(match[2] ?? 0) };
}

/** Writes a position as an address; step 0 is left out (`#/3`). */
export const formatAddress = ({ slide, step }: Position): string =>
  step === 0 ? `#/${slide + 1}` : `#/${slide + 1}/${step}`;

/** Changes the address without adding a history entry, so "back" leaves the presentation. */
function replaceAddress(win: Window, hash: string): void {
  if (win.location.hash === hash) return;
  try {
    win.history.replaceState(win.history.state, "", hash);
  } catch {
    // Some sandboxed pages refuse replaceState; replacing the location adds no entry either.
    win.location.replace(hash);
  }
}

/** The position to open at: the address's, clamped, or the start if it is not understood. */
export const startPosition = (win: Window, steps: readonly number[]): Position => {
  const position = parseAddress(win.location.hash);
  return position ? clampPosition(position, steps) : { slide: 0, step: 0 };
};

/**
 * Keeps the address and the position in step: every move rewrites the address, and an address
 * edited by hand moves the presentation. An address that is not a position (an anchor link) is left
 * alone. Returns a function that stops both.
 */
export function bindAddress(win: Window, navigator: Navigator): () => void {
  const write = (): void => replaceAddress(win, formatAddress(navigator.position));
  if (parseAddress(win.location.hash)) write();

  const off = navigator.on(write);
  const onHashChange = (): void => {
    const position = parseAddress(win.location.hash);
    if (!position) return;
    const target = clampPosition(position, navigator.steps);
    if (samePosition(target, navigator.position)) write();
    else navigator.go(target);
  };
  win.addEventListener("hashchange", onHashChange);
  return () => {
    off();
    win.removeEventListener("hashchange", onHashChange);
  };
}
