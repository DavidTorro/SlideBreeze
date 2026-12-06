/**
 * Code that `check` runs inside the presentation page. Playwright sends each function to the
 * browser as its source text, so every function here is self-contained: it may only use its
 * arguments and the browser's globals, never something imported or defined elsewhere in this file.
 */

/** What the page holds once it has started. */
export interface PageDeck {
  /** The slide ids in presentation order, and how many steps each has. */
  readonly slides: readonly { readonly id: string; readonly steps: number }[];
  /** The message of the whole-presentation error screen of `dev`, if the page shows it. */
  readonly error: string | null;
}

/** Waits until the deck is mounted (or the error screen is up), and the fonts are loaded. */
export async function readDeck(): Promise<PageDeck> {
  const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()));
  for (;;) {
    const error = document.getElementById("slidebreeze-error");
    if (error) return { slides: [], error: JSON.parse(error.textContent ?? '""') as string };
    if (document.querySelector("[data-slide]")) break;
    await frame();
  }
  await document.fonts.ready;
  const containers = [...document.querySelectorAll<HTMLElement>("[data-slide-index]")];
  const slides = containers.map((container) => {
    // The distinct step numbers of the slide, as the runtime counts them (spec §10.1).
    const numbers = new Set(
      [...container.querySelectorAll<HTMLElement>("[data-step]")].map((element) =>
        Number(element.dataset.step),
      ),
    );
    return { id: container.dataset.slide ?? "", steps: numbers.size };
  });
  return { slides, error: null };
}

/**
 * Moves the presentation to an address (`#/3/2`) as someone editing it by hand would, then brings
 * every animation to its end so the position can be measured in its final state: finite animations
 * jump to their end and endless ones are dropped, as Playwright does for its own screenshots.
 *
 * @returns Whether the slide at `index` is the one on screen afterwards.
 */
export async function goToPosition({
  hash,
  index,
}: {
  hash: string;
  index: number;
}): Promise<boolean> {
  const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()));
  if (location.hash !== hash) {
    const moved = new Promise((done) => addEventListener("hashchange", done, { once: true }));
    location.hash = hash;
    await moved;
  }
  await frame();
  for (const animation of document.getAnimations()) {
    const end = animation.effect?.getComputedTiming().endTime;
    if (typeof end === "number" && Number.isFinite(end)) animation.finish();
    else animation.cancel();
  }
  await document.fonts.ready;
  await frame();
  await frame();
  const shown = document.querySelector<HTMLElement>(`[data-slide-index="${index}"]`);
  return shown !== null && !shown.hidden;
}
