/** A run of consecutive slides that share a `section` name (spec §7.2). */
export interface Section {
  readonly name: string;
  /** Positions of its slides in the presentation, in order. */
  readonly slides: readonly number[];
}

/**
 * Groups slides into sections: consecutive slides with the same `section` form one group, and a
 * slide without `section` belongs to none. Each slide names its own section, so reordering slides
 * never moves another slide into a different section (spec §7.3).
 */
export function groupSections(
  slides: readonly { readonly section?: string | undefined }[],
): Section[] {
  const sections: { name: string; slides: number[] }[] = [];
  let previous: string | undefined;
  slides.forEach((slide, index) => {
    const name = slide.section;
    if (name === undefined) {
      previous = undefined;
      return;
    }
    const last = sections.at(-1);
    if (last && previous === name) last.slides.push(index);
    else sections.push({ name, slides: [index] });
    previous = name;
  });
  return sections;
}
