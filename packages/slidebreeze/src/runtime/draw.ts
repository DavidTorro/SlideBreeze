/**
 * `draw` (spec §11.2): SVG strokes drawn from start to end. The one exception to "only transform,
 * opacity and filter" (§11.3): it moves `stroke-dashoffset`. When it ends the stroke is exactly the
 * original again, dashes included.
 */
import type { Motion } from "./motion.ts";

/** The SVG shapes that have a stroke to draw. */
export const STROKE_TAGS: readonly string[] = [
  "path",
  "line",
  "polyline",
  "polygon",
  "circle",
  "ellipse",
  "rect",
];

const SVG_NS = "http://www.w3.org/2000/svg";

const isStroke = (element: Element): boolean =>
  element.namespaceURI === SVG_NS && STROKE_TAGS.includes(element.localName);

/** The strokes `draw` animates: the element itself, or every stroke inside it in document order. */
export function strokesOf(element: Element): Element[] {
  if (isStroke(element)) return [element];
  return [...element.querySelectorAll(STROKE_TAGS.join(","))].filter(isStroke);
}

/** The length of a stroke in the units of its dashes, or undefined if the browser cannot tell. */
export function strokeLength(element: Element): number | undefined {
  const declared = Number(element.getAttribute("pathLength"));
  if (element.hasAttribute("pathLength") && declared > 0) return declared;
  const shape = element as SVGGeometryElement;
  if (typeof shape.getTotalLength !== "function") return undefined;
  try {
    const length = shape.getTotalLength();
    return length > 0 ? length : undefined;
  } catch {
    return undefined;
  }
}

/** Frames that draw a stroke of `length`: hidden behind one long dash, then fully shown. */
export function drawFrames(length: number): Keyframe[] {
  const dashes = `${length} ${length}`;
  return [
    { offset: 0, strokeDasharray: dashes, strokeDashoffset: `${length}` },
    { offset: 1, strokeDasharray: dashes, strokeDashoffset: "0" },
  ];
}

/** Draws every stroke of `element`, one after another when `stagger` is set. */
export function playDraw(
  motion: Motion,
  element: Element,
  options: { group: Element; delay: number; stagger: number },
): void {
  let index = 0;
  for (const stroke of strokesOf(element)) {
    const length = strokeLength(stroke);
    if (length === undefined) continue;
    motion.play(stroke, drawFrames(length), {
      group: options.group,
      delay: options.delay + index * options.stagger,
    });
    index++;
  }
}
