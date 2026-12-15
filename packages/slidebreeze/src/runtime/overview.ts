/**
 * The overview (spec §10.2, §18): every slide as a thumbnail, complete and still, in a grid inside
 * the canvas, grouped by section. A click or Enter opens a slide at step 0; H or Escape close it
 * where the presentation was.
 */
import { finalState } from "./animations.ts";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "./canvas.ts";
import type { Deck } from "./deck.ts";
import type { Navigator } from "./navigator.ts";
import type { Section } from "./sections.ts";

/** A group of the overview: a section with its name, or a run of slides without one. */
export interface OverviewGroup {
  readonly name?: string;
  readonly slides: readonly number[];
}

export type SelectionMove = "left" | "right" | "up" | "down";

export interface Overview {
  readonly isOpen: boolean;
  open(): void;
  /** Closes without moving the presentation. */
  close(): void;
  /** Moves the selection; returns false when closed. */
  move(direction: SelectionMove): boolean;
  /** Opens the selected slide; returns false when closed. */
  choose(): boolean;
}

/** Thumbnails per row and the grid's measures, in canvas pixels. */
export const OVERVIEW_COLUMNS = 4;
const PADDING_X = 96;
const PADDING_Y = 72;
const GAP = 32;
const THUMBNAIL_WIDTH =
  (CANVAS_WIDTH - 2 * PADDING_X - (OVERVIEW_COLUMNS - 1) * GAP) / OVERVIEW_COLUMNS;
const THUMBNAIL_SCALE = THUMBNAIL_WIDTH / CANVAS_WIDTH;
const THUMBNAIL_HEIGHT = CANVAS_HEIGHT * THUMBNAIL_SCALE;

/**
 * Splits the slides into the groups of the overview: the sections, in order, and between them the
 * runs of slides without a section, which get no title.
 */
export function overviewGroups(count: number, sections: readonly Section[]): OverviewGroup[] {
  const sectionOf = new Map<number, Section>();
  for (const section of sections) for (const slide of section.slides) sectionOf.set(slide, section);
  const groups: { name?: string; slides: number[]; section?: Section }[] = [];
  for (let slide = 0; slide < count; slide++) {
    const section = sectionOf.get(slide);
    const last = groups.at(-1);
    if (last && last.section === section) last.slides.push(slide);
    else
      groups.push(section ? { name: section.name, slides: [slide], section } : { slides: [slide] });
  }
  return groups.map(({ name, slides }) => (name === undefined ? { slides } : { name, slides }));
}

/**
 * Where the selection goes from `slide`: left and right walk every slide in order; up and down go
 * to the row above or below (crossing into the next or previous group), keeping the column when
 * that row is long enough. At an edge it stays put.
 */
export function moveSelection(
  groups: readonly OverviewGroup[],
  slide: number,
  direction: SelectionMove,
  columns: number = OVERVIEW_COLUMNS,
): number {
  const rows = groups.flatMap((group) => {
    const chunks: number[][] = [];
    for (let i = 0; i < group.slides.length; i += columns) {
      chunks.push(group.slides.slice(i, i + columns));
    }
    return chunks;
  });
  const order = rows.flat();
  const index = order.indexOf(slide);
  if (index < 0) return slide;
  if (direction === "left") return order[Math.max(0, index - 1)] as number;
  if (direction === "right") return order[Math.min(order.length - 1, index + 1)] as number;
  const row = rows.findIndex((cells) => cells.includes(slide));
  const column = (rows[row] as number[]).indexOf(slide);
  const target = rows[direction === "up" ? row - 1 : row + 1];
  if (!target) return slide;
  return target[Math.min(column, target.length - 1)] as number;
}

const style = (element: HTMLElement, styles: Record<string, string>): void => {
  for (const [property, value] of Object.entries(styles))
    element.style.setProperty(property, value);
};

/** A still copy of a slide in its final state, that cannot be focused or clicked. */
function thumbnailOf(container: HTMLElement): HTMLElement {
  const clone = finalState(container);
  clone.removeAttribute("data-slide-index");
  clone.setAttribute("data-slidebreeze-thumbnail", "");
  clone.setAttribute("inert", "");
  return clone;
}

/** The accessible name of a thumbnail: its number and the slide's first heading. */
function labelOf(container: HTMLElement, slide: number): string {
  const heading = container.querySelector("h1, h2, h3, h4, h5, h6")?.textContent?.trim();
  return `${slide + 1}: ${heading || container.dataset.slide || ""}`;
}

/**
 * @param settle Brings every animation to its end before the thumbnails are copied, so none is
 * caught half-way.
 */
export function createOverview(
  deck: Deck,
  navigator: Navigator,
  settle: () => void = () => {},
): Overview {
  const canvas = deck.slides[0]?.parentElement as HTMLElement;
  const doc = canvas.ownerDocument;
  let layer: HTMLElement | undefined;
  let buttons: HTMLButtonElement[] = [];
  let groups: OverviewGroup[] = [];
  let selected = 0;
  let restoreFocus: Element | null = null;

  const select = (slide: number): void => {
    selected = slide;
    buttons[slide]?.focus();
  };

  const showFocus = (button: HTMLButtonElement, focused: boolean): void => {
    if (focused) {
      style(button, {
        outline: "6px solid var(--color-text, currentColor)",
        "outline-offset": "8px",
      });
    } else {
      button.style.removeProperty("outline");
      button.style.removeProperty("outline-offset");
    }
  };

  const close = (): void => {
    if (!layer) return;
    layer.remove();
    layer = undefined;
    buttons = [];
    const focus = restoreFocus as HTMLElement | null;
    restoreFocus = null;
    if (focus?.isConnected && typeof focus.focus === "function") focus.focus();
  };

  const openSlide = (slide: number): void => {
    close();
    navigator.go({ slide, step: 0 });
  };

  const thumbnailButton = (slide: number): HTMLButtonElement => {
    const container = deck.slides[slide] as HTMLElement;
    const button = doc.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", labelOf(container, slide));
    if (slide === navigator.position.slide) button.setAttribute("aria-current", "true");
    // `all: unset` drops the button's own font, color and centering, so the thumbnail inherits
    // the canvas's text styles and looks like the slide.
    style(button, {
      all: "unset",
      position: "relative",
      display: "block",
      width: `${THUMBNAIL_WIDTH}px`,
      height: `${THUMBNAIL_HEIGHT + 48}px`,
      padding: "0",
      border: "0",
      "border-radius": "8px",
      overflow: "hidden",
      background: "var(--color-bg, #fff)",
      cursor: "pointer",
      "box-shadow":
        slide === navigator.position.slide
          ? "0 0 0 6px var(--color-accent, #2563eb)"
          : "0 0 0 2px color-mix(in srgb, var(--color-text, #000) 25%, transparent)",
    });
    const frame = doc.createElement("div");
    style(frame, {
      position: "absolute",
      left: "0",
      top: "0",
      width: `${CANVAS_WIDTH}px`,
      height: `${CANVAS_HEIGHT}px`,
      transform: `scale(${THUMBNAIL_SCALE})`,
      "transform-origin": "0 0",
      "pointer-events": "none",
    });
    frame.append(thumbnailOf(container));
    const caption = doc.createElement("span");
    caption.setAttribute("data-overview-caption", "");
    caption.textContent = `${slide < 9 ? "0" : ""}${labelOf(container, slide)}`;
    style(caption, {
      position: "absolute",
      bottom: "0",
      left: "0",
      right: "0",
      height: "48px",
      "box-sizing": "border-box",
      padding: "8px 12px",
      "font-size": "24px",
      "line-height": "32px",
      "white-space": "nowrap",
      overflow: "hidden",
      "text-overflow": "ellipsis",
      background: "var(--color-bg, #fff)",
    });
    button.append(frame, caption);
    button.addEventListener("click", () => openSlide(slide));
    button.addEventListener("focus", () => {
      selected = slide;
      showFocus(button, true);
    });
    button.addEventListener("blur", () => showFocus(button, false));
    return button;
  };

  const open = (): void => {
    if (layer) return;
    settle();
    restoreFocus = doc.activeElement;
    groups = overviewGroups(deck.slides.length, deck.sections);
    layer = doc.createElement("div");
    layer.setAttribute("data-slidebreeze-overview", "");
    style(layer, {
      position: "absolute",
      inset: "0",
      "z-index": "10",
      "overflow-y": "auto",
      "box-sizing": "border-box",
      padding: `${PADDING_Y}px ${PADDING_X}px`,
      background: "var(--color-bg, #fff)",
      color: "var(--color-text, #000)",
    });
    buttons = deck.slides.map((_, slide) => thumbnailButton(slide));
    for (const group of groups) {
      const block = doc.createElement("section");
      block.setAttribute("data-overview-group", "");
      style(block, { margin: `0 0 ${PADDING_Y - GAP}px` });
      if (group.name !== undefined) {
        const title = doc.createElement("h2");
        title.textContent = group.name;
        style(title, {
          margin: "0 0 24px",
          "font-size": "40px",
          "font-weight": "600",
          "line-height": "1.2",
        });
        block.append(title);
      }
      const grid = doc.createElement("div");
      style(grid, {
        display: "grid",
        "grid-template-columns": `repeat(${OVERVIEW_COLUMNS}, ${THUMBNAIL_WIDTH}px)`,
        gap: `${GAP}px`,
        "padding-bottom": `${GAP}px`,
      });
      grid.append(...group.slides.map((slide) => buttons[slide] as HTMLButtonElement));
      block.append(grid);
      layer.append(block);
    }
    canvas.append(layer);
    select(navigator.position.slide);
  };

  return {
    get isOpen() {
      return layer !== undefined;
    },
    open,
    close,
    move(direction) {
      if (!layer) return false;
      select(moveSelection(groups, selected, direction));
      return true;
    },
    choose() {
      if (!layer) return false;
      openSlide(selected);
      return true;
    },
  };
}
