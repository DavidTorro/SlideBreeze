export interface SectionEntry {
  readonly title: string;
  readonly slides: readonly string[];
}

/** One canonical playback expansion, shared by runtime, PDF and build-time position consumers. */
export function expandSections<
  T extends { readonly id: string; readonly section?: string | undefined },
>(
  slides: readonly T[],
  sections: readonly SectionEntry[] | undefined,
  cover: (title: string, id: string) => T,
): T[] {
  if (!sections) return [...slides];
  const byId = new Map(slides.map((slide) => [slide.id, slide]));
  const ids = new Set(byId.keys());
  return sections.flatMap((section, index) => {
    let id = `section-${index + 1}`;
    while (ids.has(id)) id += "-cover";
    ids.add(id);
    return [
      { ...cover(section.title, id), section: section.title },
      ...section.slides.map((member) => {
        const slide = byId.get(member);
        if (!slide) throw new Error(`Unknown section slide: ${member}`);
        return { ...slide, section: section.title };
      }),
    ];
  });
}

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
  slides: readonly { readonly section?: string | undefined; readonly cover?: unknown }[],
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
    if (last && previous === name && slide.cover === undefined) last.slides.push(index);
    else sections.push({ name, slides: [index] });
    previous = name;
  });
  return sections;
}
