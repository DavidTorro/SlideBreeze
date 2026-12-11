/**
 * What screen readers and the keyboard get from a deck (spec §18). Each slide is a group named by
 * its number ("3 / 5"), and entering a slide announces that number and its first heading. Numbers,
 * not words, so nothing depends on the language of the presentation. The canvas can take the focus
 * from code (never with Tab), for when the slide that had it is left.
 *
 * Kept small on purpose: it ships in every final HTML (a11y-performance S9).
 *
 * @returns Announces the slide at an index.
 */
export function makeAccessible(
  canvas: HTMLElement,
  slides: readonly HTMLElement[],
  doc: Document,
): (index: number) => void {
  const name = (index: number): string => `${index + 1} / ${slides.length}`;
  slides.forEach((slide, index) => {
    slide.setAttribute("role", "group");
    slide.setAttribute("aria-label", name(index));
  });
  // A polite status message next to the canvas, so slide transitions (`inert`), the overview and
  // print never cover it. Clipped to nothing and out of the flow: hidden from sight, still read.
  const announcer = doc.createElement("div");
  announcer.setAttribute("role", "status");
  announcer.style.cssText = "position:absolute;clip-path:inset(50%)";
  canvas.after(announcer);
  canvas.tabIndex = -1;
  // No ring around the whole slide: the focus only waits there for the next Tab.
  canvas.style.outline = "none";
  return (index) => {
    const title = (slides[index] as HTMLElement).querySelector("h1,h2,h3,h4,h5,h6")?.textContent;
    announcer.textContent = title ? `${name(index)}: ${title}` : name(index);
  };
}
